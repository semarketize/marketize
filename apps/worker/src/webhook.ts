import {
  assinaturaConfere,
  avisosDe,
  baixarMidia,
  bloquearNoWhatsApp,
  enviarTexto,
  formatoDoAudio,
  marcarComoLida,
  mensagensDe,
  MidiaGrandeDemais,
  responderVerificacao,
  type AvisoDeEntrega,
  type ConfiguracaoDeEnvio,
  type MensagemRecebida,
} from '@marketize/whatsapp';
import {
  agenteDisseDesde,
  anotarBloqueioNaMeta,
  anotarEntrega,
  atendimentoAbertoDoContato,
  concluirPlano,
  criarLink,
  falharPlano,
  gravarBriefing,
  historicoDaConversa,
  iniciarPlano,
  marcarContatoAtivo,
  negociosDoCliente,
  propostaPendente,
  quemE,
  registrarContato,
  registrarFala,
  silenciarContato,
  sinaisDaConversa,
  tentativaDeNumeroBloqueado,
  type Banco,
  type ConsumoDaChamada,
  type NegocioDoCliente,
  type QuemFalou,
} from '@marketize/db';
import {
  escreverPlano,
  ouvirAudio,
  responderNaConversa,
  type CampanhaNaConversa,
  type EstadoDoPlano,
  type Modelo,
  type QuemFala,
} from '@marketize/agents';
import { BRIEFING_VAZIO, estaCompleto, mesclar, type Briefing } from '@marketize/core/briefing';
import { comandoDeCampanha, pareceSim } from '@marketize/core/campanha';
import {
  campanhaNaConversa,
  executarSim,
  montarContexto,
  reenviarPixAberto,
  tratarComando,
  tratarPedido,
  type ConfiguracaoDaMeta,
  type PagamentoNaConversa,
} from './campanha';
import { decidirResposta, type EstadoDeQuemFala } from './conversa';
import * as excecao from './excecoes';
import { filaPorChave } from './fila';
import {
  FRASE_FIXA_UMA_VEZ_A_CADA_MINUTOS,
  MENSAGENS_POR_HORA,
  SILENCIO_POR_SUSPEITA_EM_HORAS,
  descreverSinais,
  pareceRobo,
  sinaisDeRobo,
} from './robos';

export type Configuracao = {
  appSecret: string;
  verifyToken: string;
  envio: ConfiguracaoDeEnvio;
  /** Base do portal, sem barra no fim. O link de cadastro pendura aqui. */
  urlDoPortal: string;
};

export type Dependencias = {
  banco: Banco;
  configuracao: Configuracao;
  /**
   * Marca a mensagem como processada e diz se ela é nova.
   *
   * Separado do resto porque é o ponto de idempotência, e idempotência que
   * mora espalhada é a que some. A Cloud API reentrega quando não recebe 200
   * a tempo — sem isto, uma lentidão nossa viraria duas respostas, e um dia
   * duas campanhas.
   */
  registrarMensagem: (mensagemId: string) => Promise<{ nova: boolean }>;
  /**
   * O modelo de linguagem. **Ausente, o WhatsApp responde com as frases fixas
   * de `decidirResposta`** — é o andaime de quando falta a chave, e também o
   * que vale quando o modelo falha no meio de uma conversa.
   */
  modelo?: Modelo | undefined;
  /**
   * Para onde vai o trabalho que não cabe na resposta HTTP.
   *
   * Em produção, `servidor.ts` passa uma função que só dispara: a Meta recebe
   * 200 antes de o modelo ser chamado, porque uma chamada leva segundos e a
   * Meta reentrega o que demora. Ausente — como nos testes —, o webhook
   * espera tudo terminar antes de responder, e o teste lê o resultado em
   * seguida.
   */
  agendar?: ((trabalho: Promise<void>) => void) | undefined;
  /**
   * A Meta — conexão do cliente, proposta e criação de campanha (ADR-0020).
   * Ausente, o agente não propõe campanha e o SIM não faz nada: é o que vale
   * enquanto `CHAVE_DOS_TOKENS_META` não estiver no ambiente.
   */
  meta?: ConfiguracaoDaMeta | undefined;
  /**
   * A cobrança da taxa (B11). Ausente sem `ASAAS_CHAVE`: só a conta isenta
   * sobe campanha, e o SIM de quem paga ouve que a cobrança não está ligada.
   */
  pagamento?: PagamentoNaConversa | undefined;
};

/** As últimas falas que o modelo lê. Mais que isso pesa no custo sem mudar a resposta. */
const FALAS_NO_HISTORICO = 20;

const UMA_HORA_EM_MS = 60 * 60 * 1000;

/**
 * O endpoint do WhatsApp.
 *
 * Devolve um manipulador de `Request` para `Response` — sem framework, sem
 * servidor. É o que permite montá-lo num Worker da Cloudflare, num Node, ou
 * num teste, sem reescrever nada: a decisão de onde isso roda é da Fase 3
 * (ADR-0011), e adiá-la custa uma função.
 */
export function criarWebhook(deps: Dependencias) {
  const enfileirar = filaPorChave();

  return async function manipular(requisicao: Request): Promise<Response> {
    const url = new URL(requisicao.url);

    if (requisicao.method === 'GET') {
      const desafio = responderVerificacao({
        parametros: url.searchParams,
        verifyToken: deps.configuracao.verifyToken,
      });
      return desafio === undefined
        ? new Response('verificação recusada', { status: 403 })
        : new Response(desafio, { status: 200, headers: { 'content-type': 'text/plain' } });
    }

    if (requisicao.method !== 'POST') {
      return new Response('método não suportado', { status: 405 });
    }

    // Texto bruto, e só depois `JSON.parse`. A assinatura é sobre os bytes
    // que chegaram; reserializar o objeto produz outros.
    const corpoBruto = await requisicao.text();

    if (
      !assinaturaConfere({
        corpoBruto,
        cabecalho: requisicao.headers.get('x-hub-signature-256'),
        appSecret: deps.configuracao.appSecret,
      })
    ) {
      // 403 e nada mais. Dizer *por que* a assinatura falhou ajudaria quem
      // está tentando forjá-la.
      return new Response('assinatura inválida', { status: 403 });
    }

    let payload: unknown;
    try {
      payload = JSON.parse(corpoBruto);
    } catch {
      // 200 de propósito: payload que não é JSON não melhora na reentrega.
      return new Response('ok', { status: 200 });
    }

    for (const mensagem of mensagensDe(payload)) {
      const atendimento = enfileirar(mensagem.telefone, () => atender(deps, mensagem));
      if (deps.agendar === undefined) await atendimento;
      else deps.agendar(atendimento);
    }

    /*
      Os avisos de entrega. A mesma entrega pode trazer mensagens e avisos, e
      por isso as duas listas são lidas do mesmo corpo.

      Na fila por número, junto do atendimento, de propósito: um `failed`
      chegando ao mesmo tempo que a resposta a uma mensagem nova disputaria a
      mesma linha do histórico.
    */
    for (const aviso of avisosDe(payload)) {
      const anotacao = enfileirar(aviso.telefone, () => anotar(deps, aviso));
      if (deps.agendar === undefined) await anotacao;
      else deps.agendar(anotacao);
    }

    // Sempre 200 depois da assinatura conferida. Erro nosso no meio do
    // atendimento não deve virar reentrega infinita — ele vira log.
    return new Response('ok', { status: 200 });
  };
}

/**
 * O aviso de entrega, anotado no histórico — e, se foi falha, na fila.
 *
 * **Só `falhou` acorda alguém.** `enviada`, `entregue` e `lida` são o caminho
 * normal: três avisos por mensagem, e virar exceção cada um seria encher a
 * fila do operador com boas notícias até ninguém mais olhar para ela. Eles
 * ficam gravados na linha, onde respondem "chegou?" quando alguém pergunta.
 *
 * Aviso que não encontra linha nenhuma é silêncio, não erro: o recibo de
 * leitura que **a gente** manda, as imagens e tudo o que foi enviado antes de
 * 20/10/2026 não têm id gravado.
 */
async function anotar(deps: Dependencias, aviso: AvisoDeEntrega): Promise<void> {
  const linha = await anotarEntrega(deps.banco, aviso);
  if (linha === undefined || aviso.estado !== 'falhou') return;

  const motivo = [aviso.erro?.titulo, aviso.erro?.detalhe]
    .filter((t) => t !== undefined)
    .join(' — ');
  console.error(
    `[whatsapp:nao-entregue] erro ${String(aviso.erro?.codigo ?? 0)} para o contato ${linha.contatoId}: ${motivo}`,
  );

  /*
    **O aviso de que falhou nunca gera outro aviso.** Sem esta linha, a
    tentativa de contar ao cliente que uma mensagem se perdeu também pode se
    perder — e aí o `failed` dela entraria aqui, mandaria outra, e a conversa
    viraria um laço de desculpas. O marcador é o que corta o laço, e é
    deliberadamente explícito: a dedução pelo texto quebraria no dia em que
    alguém mudasse a frase.
  */
  if (linha.texto.startsWith(`[sistema: ${MARCADOR_DE_REENVIO}`)) return;

  const quem = await quemE(deps.banco, aviso.telefone);
  await excecao.mensagemNaoChegou(deps.banco, {
    ...donoDaExcecao(quem, linha.contatoId),
    texto: linha.texto,
    codigo: aviso.erro?.codigo ?? 0,
    motivo,
  });

  await recuperar(deps, aviso.telefone, linha);
}

const MARCADOR_DE_REENVIO = 'avisei que uma mensagem não chegou';

/**
 * O que o **cliente** recebe quando uma mensagem nossa não chegou nele.
 *
 * O código do erro e a frase da Meta ficam no painel do gestor, onde alguém
 * sabe lê-los. Para cá vem o que ele pode fazer, e nada mais: ninguém precisa
 * saber que existe um erro 131036 para entender que uma mensagem se perdeu.
 *
 * **Texto de verdade é reenviado na íntegra.** O histórico guarda o texto, e
 * reenviá-lo é melhor que descrevê-lo. O que não dá para reenviar é o que foi
 * gravado como marcador — o link de conectar, o código do PIX: o link é
 * credencial e não fica no banco (ADR-0014 §4), e um código de PIX velho pode
 * já ter expirado. Nesses, o convite é a pessoa pedir de novo, que é o caminho
 * que regenera o que ela precisa.
 *
 * Melhor-esforço: se nem isso chegar, o `failed` dele cai no corte do laço
 * acima e a exceção na fila continua sendo o caminho de volta.
 */
async function recuperar(
  deps: Dependencias,
  telefone: string,
  linha: { texto: string; contatoId: string },
): Promise<void> {
  const marcador = linha.texto.startsWith('[sistema:');
  const texto = marcador
    ? 'Acho que uma mensagem minha não chegou até você — o WhatsApp recusou a entrega. Me diga o que você estava esperando e eu mando de novo agora.'
    : `Acho que esta mensagem não chegou até você. Mando de novo:\n\n${linha.texto}`;

  try {
    // O id vai gravado: vale saber se até a desculpa se perdeu. O laço quem
    // corta é o marcador, não a ausência de id.
    const id = await enviarTexto(deps.configuracao.envio, { para: telefone, texto });
    await registrarMarcador(deps, linha.contatoId, MARCADOR_DE_REENVIO, id);
  } catch (erro) {
    // A fila do operador já tem a exceção; o aviso ao cliente era o segundo
    // dever. Falhar aqui não pode derrubar o que já foi registrado.
    console.error('[whatsapp:nao-entregue] não consegui avisar o cliente', erro);
  }
}

async function atender(deps: Dependencias, mensagem: MensagemRecebida): Promise<void> {
  const { nova } = await deps.registrarMensagem(mensagem.id);
  if (!nova) return;

  /*
    **Número bloqueado não recebe nada — nem os dois tiques azuis.** Vem antes
    do recibo de leitura de propósito: para um robô de atendimento, qualquer
    sinal de vida é convite para a próxima mensagem. E também antes de virar
    contato: número bloqueado não tem conversa para guardar.

    O bloqueio é pedido à Meta **agora**, enquanto ela ainda não aceitou. A
    Block Users API só bloqueia quem escreveu nas últimas 24 horas — e este
    acabou de escrever. Aceito, o número não consegue mais nos escrever.
  */
  const bloqueio = await tentativaDeNumeroBloqueado(deps.banco, mensagem.telefone);
  if (bloqueio !== undefined) {
    if (bloqueio.naMetaEm === null) await bloquearNaMeta(deps, mensagem.telefone);
    return;
  }

  // **Os dois tiques azuis e o "digitando…", antes de qualquer trabalho.**
  //
  // Vem aqui, e não depois de resolver quem é, porque tudo o que vem a seguir
  // custa tempo: uma consulta ao banco, às vezes cinco segundos de modelo. A
  // pessoa não tem como saber se a mensagem chegou, e tela parada no WhatsApp
  // é indistinguível de mensagem perdida — ela reenvia, e o reenvio é outra
  // chamada paga.
  //
  // Depois da idempotência de propósito: reentrega da Meta não deve repintar
  // o indicador de uma conversa que já foi atendida.
  //
  // E o `catch` não é zelo: recibo que falha é incômodo, resposta que não vai
  // é o produto. O aviso fica no log, o atendimento segue.
  await marcarComoLida(deps.configuracao.envio, { mensagemId: mensagem.id }).catch(
    (erro: unknown) => {
      console.warn('[worker] não consegui marcar a mensagem como lida', erro);
    },
  );

  /*
    **A voz vira texto aqui, antes de tudo** — ADR-0022.

    Este é o ponto que faz o áudio atravessar o produto inteiro em vez de só a
    conversa. Metade do que importa é decidida pelo código, **antes** de
    qualquer IA: o SIM que sobe a campanha, o PAUSAR, o "como estão meus
    anúncios". Transcrevendo antes, dizer "sim" num áudio sobe a campanha pelo
    mesmo caminho que digitar SIM; ouvindo lá dentro da conversa, nada disso
    funcionaria por voz.

    Falha em ouvir devolve a mensagem como ela veio, e o andaime responde o que
    já responderia — pedir que a pessoa escreva. O pior caso é o de hoje.
  */
  const ouvida = await comVozEmTexto(deps, mensagem);

  // Camada 1 do ADR-0014 §6: a conta vem do número, nunca da conversa.
  const quem = await quemE(deps.banco, ouvida.telefone);

  if (quem.situacao === 'desconhecido') {
    // O contato nasce aqui, e o id dele vai junto: quem chega já pedindo para
    // anunciar recebe o link de cadastro na mesma resposta, e o link precisa
    // saber de quem é.
    const contatoId = await registrarContato(deps.banco, {
      telefone: ouvida.telefone,
      nomeDoPerfil: ouvida.nome,
    });

    await responder(deps, ouvida, quem, contatoId);
    return;
  }

  // Quem já existe falou de novo — e é esta marca que a régua de reativação
  // lê para saber quem sumiu.
  await marcarContatoAtivo(deps.banco, quem.contatoId);

  await responder(deps, ouvida, quem, quem.contatoId);
}

/**
 * Pede à Meta o bloqueio de um número da nossa lista, e anota o que ela disse.
 *
 * **Nunca estoura.** A lista já silencia o número do nosso lado, a custo zero;
 * o bloqueio na Meta é o segundo dever, o que faz o número parar de escrever.
 * Recusa fica gravada e a próxima mensagem dele tenta de novo.
 */
async function bloquearNaMeta(deps: Dependencias, telefone: string): Promise<void> {
  try {
    const resultado = await bloquearNoWhatsApp(deps.configuracao.envio, telefone);
    await anotarBloqueioNaMeta(deps.banco, telefone, resultado);
    if (resultado.tipo === 'recusado') {
      console.warn(`[bloqueio] a Meta recusou bloquear ${telefone}: ${resultado.motivo}`);
    }
  } catch (erro) {
    console.error(`[bloqueio] não consegui pedir o bloqueio de ${telefone} à Meta`, erro);
  }
}

/**
 * A mensagem de voz, devolvida como mensagem de texto.
 *
 * **O que a pessoa disse passa a ser o texto dela**, e daí para frente nada no
 * produto sabe que houve áudio: o histórico guarda a frase, a detecção de SIM
 * funciona, a campanha sobe. É o que torna "sobe essa campanha" falado
 * equivalente a SIM digitado.
 *
 * Três desfechos, e nenhum deles é silêncio:
 *
 *  - **ouviu** — segue como texto;
 *  - **áudio sem fala** — toque sem querer no microfone, música, barulho: a
 *    pessoa precisa saber que chegou vazio, senão ela espera resposta de algo
 *    que não disse;
 *  - **não deu para ouvir** — volta como áudio, e o andaime pede que escreva,
 *    que é a resposta de hoje. Degradar para o comportamento antigo é melhor
 *    que inventar um erro novo para a pessoa.
 */
async function comVozEmTexto(
  deps: Dependencias,
  mensagem: MensagemRecebida,
): Promise<MensagemRecebida> {
  if (mensagem.tipo !== 'audio' || deps.modelo === undefined) return mensagem;

  const comoTexto = (texto: string): MensagemRecebida => ({
    id: mensagem.id,
    telefone: mensagem.telefone,
    nome: mensagem.nome,
    recebidaEm: mensagem.recebidaEm,
    tipo: 'texto',
    texto,
  });

  try {
    const { bytes, mime } = await baixarMidia(deps.configuracao.envio, mensagem.midiaId);
    const formato = formatoDoAudio(mime);
    if (formato === undefined) {
      console.error(`[agente:transcricao] formato que eu não sei mandar ao modelo: ${mime}`);
      return mensagem;
    }

    const ouvido = await ouvirAudio(deps.modelo, {
      base64: Buffer.from(bytes).toString('base64'),
      formato,
    });

    if (ouvido.tipo === 'ouviu') return comoTexto(ouvido.texto);
    if (ouvido.tipo === 'sem_fala') {
      // Texto no lugar da fala, de propósito: ele entra no histórico e o
      // modelo responde a ele como responderia a qualquer frase. Sem isso a
      // pessoa manda um áudio mudo e não recebe nada.
      return comoTexto('[a pessoa mandou um áudio em que não dá para ouvir nenhuma fala]');
    }
    console.error(`[agente:transcricao] não consegui ouvir: ${ouvido.detalhe}`);
    return mensagem;
  } catch (erro) {
    if (erro instanceof MidiaGrandeDemais) {
      return comoTexto('[a pessoa mandou um áudio longo demais para eu ouvir]');
    }
    console.error('[agente:transcricao] falhou ao baixar o áudio', erro);
    return mensagem;
  }
}

function estadoDe(quem: QuemFalou): EstadoDeQuemFala {
  if (quem.situacao === 'desconhecido') return { tipo: 'desconhecido' };
  return quem.situacao === 'contato'
    ? { tipo: 'contato', nome: quem.nomeDoPerfil }
    : { tipo: 'cliente', nome: quem.nome, bloqueado: quem.bloqueado, contas: quem.contas };
}

async function responder(
  deps: Dependencias,
  mensagem: MensagemRecebida,
  quem: QuemFalou,
  contatoId: string,
): Promise<void> {
  const enviar = (texto: string) =>
    enviarTexto(deps.configuracao.envio, { para: mensagem.telefone, texto });

  // **Atendimento humano cala o agente, e cala antes de tudo.**
  //
  // Antes do SIM, antes dos comandos e antes do modelo — e isso é deliberado.
  // Um operador assume a conversa justamente quando algo deu errado, e subir
  // campanha automaticamente no meio disso é o risco que ele assumiu a
  // conversa para evitar. A fala da pessoa fica gravada, então ela aparece na
  // tela de quem está atendendo; o que não acontece é resposta de máquina por
  // cima da de gente.
  //
  // Esta leitura também é o que devolve a conversa ao agente quando o prazo de
  // 24 horas passa — não há cron no projeto, então o prazo é avaliado aqui.
  const atendimento = await atendimentoAbertoDoContato(deps.banco, contatoId);
  if (atendimento !== undefined) {
    if (mensagem.tipo === 'texto') {
      await registrarFala(deps.banco, { contatoId, papel: 'pessoa', texto: mensagem.texto });
    }
    return;
  }

  // Logo depois do atendimento humano e antes de tudo o que responde — SIM,
  // comandos, modelo, frases fixas. Um robô não distingue um caminho do outro,
  // e qualquer resposta nossa puxa a próxima mensagem dele.
  if (await caladoContraRobo(deps, mensagem, quem, contatoId)) return;

  const bloqueado = quem.situacao === 'cliente' && quem.bloqueado;

  // O SIM a uma proposta pendente sobe a campanha — **antes** do modelo, e
  // sem ele: a decisão já foi tomada pela pessoa, e nenhum texto do modelo
  // participa dela. Só com um negócio: com dois, a conversa não escolhe conta.
  if (
    deps.meta !== undefined &&
    !bloqueado &&
    quem.situacao === 'cliente' &&
    quem.contas.length === 1 &&
    mensagem.tipo === 'texto' &&
    pareceSim(mensagem.texto)
  ) {
    const [negocio] = await negociosDoCliente(deps.banco, quem.contas);
    const pendente =
      negocio === undefined ? undefined : await propostaPendente(deps.banco, negocio.accountId);
    if (negocio !== undefined && pendente !== undefined) {
      await registrarFala(deps.banco, { contatoId, papel: 'pessoa', texto: mensagem.texto });
      await executarSim(
        contextoDaCampanha(deps, deps.meta, negocio, contatoId, mensagem.telefone),
        pendente,
      );
      return;
    }
    // SIM sem proposta pendente, mas com um PIX esperando: o mesmo PIX de novo.
    if (negocio !== undefined) {
      const ctx = contextoDaCampanha(deps, deps.meta, negocio, contatoId, mensagem.telefone);
      if (await reenviarPixAberto(ctx)) {
        await registrarFala(deps.banco, { contatoId, papel: 'pessoa', texto: mensagem.texto });
        return;
      }
    }
  }

  // Pausar, retomar e ver resultados também são decididos pelo código, antes
  // do modelo e sem ele: a pausa não pode depender de crédito de IA.
  if (
    deps.meta !== undefined &&
    !bloqueado &&
    quem.situacao === 'cliente' &&
    quem.contas.length === 1 &&
    mensagem.tipo === 'texto'
  ) {
    const comando = comandoDeCampanha(mensagem.texto);
    const [negocio] = comando === undefined ? [] : await negociosDoCliente(deps.banco, quem.contas);
    if (comando !== undefined && negocio !== undefined) {
      await registrarFala(deps.banco, { contatoId, papel: 'pessoa', texto: mensagem.texto });
      await tratarComando(
        contextoDaCampanha(deps, deps.meta, negocio, contatoId, mensagem.telefone),
        comando,
      );
      return;
    }
  }

  // O modelo só entra com texto, e nunca para conta suspensa: essa resposta é
  // fixa por decisão de produto, não por falta de modelo.
  if (deps.modelo !== undefined && mensagem.tipo === 'texto' && !bloqueado) {
    await responderComAgente(deps, deps.modelo, {
      mensagem,
      texto: mensagem.texto,
      quem,
      contatoId,
      enviar,
    });
    return;
  }

  await responderComAndaime(deps, { mensagem, quem, contatoId, enviar });
}

type Envio = (texto: string) => Promise<string>;

/**
 * As regras contra laço com robô (`robos.ts`). Verdadeiro quando o agente cala.
 *
 * Três portas, nesta ordem:
 *
 *  1. **o silêncio que já está marcado** — de uma suspeita anterior, até vencer;
 *  2. **o teto por hora** — nenhuma conversa de gente passa de 40 mensagens;
 *  3. **dois sinais de robô juntos** — marca seis horas de silêncio.
 *
 * **A fala da pessoa fica gravada mesmo calado.** É o que a fila mostra a quem
 * vai decidir se bloqueia o número, e é o que mantém o teto contando: um robô
 * que continuasse escrevendo continuaria acima dele.
 */
async function caladoContraRobo(
  deps: Dependencias,
  mensagem: MensagemRecebida,
  quem: QuemFalou,
  contatoId: string,
): Promise<boolean> {
  const texto = mensagem.tipo === 'texto' ? mensagem.texto : undefined;
  const agora = Date.now();
  const sinais = await sinaisDaConversa(deps.banco, contatoId, {
    texto,
    desde: new Date(agora - UMA_HORA_EM_MS),
  });

  const gravar = async () => {
    if (texto !== undefined) {
      await registrarFala(deps.banco, { contatoId, papel: 'pessoa', texto });
    }
  };
  const avisar = (motivo: string) =>
    excecao.suspeitoDeRobo(deps.banco, {
      ...donoDaExcecao(quem, contatoId),
      contatoId,
      nome: nomeDe(quem),
      ehCliente: quem.situacao === 'cliente',
      telefone: mensagem.telefone,
      mensagem: texto,
      motivo,
    });

  if (sinais.silenciadoAte !== null && sinais.silenciadoAte.getTime() > agora) {
    await gravar();
    return true;
  }

  if (sinais.falasDaPessoa >= MENSAGENS_POR_HORA) {
    await gravar();
    // Só na virada do teto. Depois dela a fila já sabe, e cada mensagem a mais
    // contaria uma "vez" que não diz nada de novo.
    if (sinais.falasDaPessoa === MENSAGENS_POR_HORA) {
      console.warn(
        `[robo:teto] o contato ${contatoId} passou de ${String(MENSAGENS_POR_HORA)} mensagens na hora.`,
      );
      await avisar(
        `Passou de ${String(MENSAGENS_POR_HORA)} mensagens em uma hora. O agente fica calado até a hora virar.`,
      );
    }
    return true;
  }

  if (texto === undefined) return false;
  const encontrados = sinaisDeRobo({
    texto,
    recebidaEm: mensagem.recebidaEm,
    vezesDesteTexto: sinais.vezesDesteTexto,
    ultimaFalaDoAgenteEm: sinais.ultimaFalaDoAgenteEm,
  });
  if (!pareceRobo(encontrados)) return false;

  await gravar();
  await silenciarContato(
    deps.banco,
    contatoId,
    new Date(agora + SILENCIO_POR_SUSPEITA_EM_HORAS * UMA_HORA_EM_MS),
  );
  console.warn(`[robo:sinais] o contato ${contatoId} parece robô: ${encontrados.join(', ')}`);
  await avisar(
    `${descreverSinais(encontrados)} O agente fica calado por ${String(SILENCIO_POR_SUSPEITA_EM_HORAS)} horas.`,
  );
  return true;
}

/**
 * As frases fixas de `decidirResposta` — o andaime.
 *
 * Vale quando não há chave de modelo, quando a mensagem não é texto, para
 * conta suspensa, e quando o modelo falha no meio da conversa. **A primeira
 * mensagem nunca fica sem resposta**; a mesma frase repetida em meia hora, sim
 * — ver abaixo.
 */
async function responderComAndaime(
  deps: Dependencias,
  {
    mensagem,
    quem,
    contatoId,
    enviar,
  }: { mensagem: MensagemRecebida; quem: QuemFalou; contatoId: string; enviar: Envio },
  /**
   * Falso quando a pergunta já foi gravada.
   *
   * O modelo que falha **no meio** da conversa cai aqui depois de a pergunta
   * ter ido para o histórico, e gravá-la de novo poria a mesma fala duas vezes
   * na tela de quem for atender. O caminho do teto de mensagens, ao contrário,
   * chega antes de gravar — e precisa que se grave.
   */
  { gravarAPergunta = true }: { gravarAPergunta?: boolean } = {},
): Promise<void> {
  const resposta = decidirResposta({ estado: estadoDe(quem), mensagem });
  if (resposta.tipo === 'silencio') return;

  // **A mesma frase fixa não sai duas vezes em meia hora.** Gente não precisa
  // ler "Recebi sua mensagem" de novo dois minutos depois; robô precisa dela
  // para responder de novo. Foram 3.389 cópias dessa frase em outubro/2026.
  const janela = new Date(Date.now() - FRASE_FIXA_UMA_VEZ_A_CADA_MINUTOS * 60 * 1000);
  const jaDisse = await agenteDisseDesde(deps.banco, contatoId, resposta.texto, janela);

  // O histórico guarda o andaime também: quando o modelo voltar, ele precisa
  // saber o que a pessoa já ouviu. A pergunta entra mesmo sem resposta.
  if (gravarAPergunta && mensagem.tipo === 'texto') {
    await registrarFala(deps.banco, { contatoId, papel: 'pessoa', texto: mensagem.texto });
  }
  if (!jaDisse) {
    await registrarFala(deps.banco, {
      contatoId,
      papel: 'agente',
      texto: resposta.texto,
      mensagemId: await enviar(resposta.texto),
    });

    if (resposta.tipo === 'convite_de_cadastro') {
      await enviarLinkDeCadastro(deps, contatoId, enviar);
    }
  }

  // Os avisos abaixo correm **mesmo sem reenviar a frase**: não custam
  // mensagem, e a insistência é informação para a fila — quem escreveu três
  // vezes com a conta suspensa aparece com `vezes = 3`.

  // **As duas frases que prometem gente.** Até aqui elas diziam "a equipe já
  // foi avisada" e ninguém era avisado. As outras três não prometem ninguém —
  // a apresentação, o tipo que não sei ler e o áudio pedem que a pessoa
  // escreva, e isso ela resolve sozinha.
  if (resposta.tipo === 'texto') {
    const dono = donoDaExcecao(quem, contatoId);
    if (resposta.motivo === 'conta_suspensa') {
      await excecao.contaSuspensa(deps.banco, { ...dono, nome: nomeDe(quem) });
    } else if (resposta.motivo === 'sem_modelo') {
      await excecao.agenteSemModelo(deps.banco, {
        ...dono,
        nome: nomeDe(quem),
        ehCliente: quem.situacao === 'cliente',
      });
    }
  }
}

/**
 * De quem é a exceção.
 *
 * O contato vai sempre; a conta, só quando ele é cliente de um negócio só.
 * Com dois negócios não dá para dizer qual — e nomear a conta errada numa fila
 * de operação é o erro que o ADR-0002 chama de mais caro do produto. A fila
 * aguenta exceção sem conta: é o caso de quem ainda não se cadastrou.
 */
function donoDaExcecao(
  quem: QuemFalou,
  contatoId: string,
): { contatoId: string; accountId?: string | undefined } {
  const conta =
    quem.situacao === 'cliente' && quem.contas.length === 1 ? quem.contas[0] : undefined;
  return { contatoId, ...(conta === undefined ? {} : { accountId: conta }) };
}

function nomeDe(quem: QuemFalou): string | null {
  if (quem.situacao === 'desconhecido') return null;
  return quem.situacao === 'contato' ? quem.nomeDoPerfil : quem.nome;
}

/**
 * Duas mensagens, e o link vai sozinho na segunda. É a mesma razão do RF-62
 * para o PIX: tocar e segurar no WhatsApp copia a mensagem inteira, e link no
 * meio de uma frase é link que a pessoa não consegue isolar quando quer mandar
 * para outra pessoa ou abrir em outro aparelho.
 */
async function enviarLinkDeCadastro(
  deps: Dependencias,
  contatoId: string,
  enviar: Envio,
): Promise<void> {
  const { codigo } = await criarLink(deps.banco, { contatoId, finalidade: 'cadastro' });
  const id = await enviar(`${deps.configuracao.urlDoPortal}/cadastro/${codigo}`);
  await registrarMarcador(deps, contatoId, 'link de cadastro enviado numa mensagem separada', id);
}

/**
 * O que o código mandou e o modelo precisa saber que foi mandado.
 *
 * **O link em si nunca entra no histórico.** Ele é credencial (ADR-0014 §4):
 * no banco só fica o resumo do código, e gravar a URL aqui poria o código em
 * texto puro numa tabela que o operador lê. Sem marcador nenhum, porém, o
 * modelo prometeu um link na fala anterior e não vê que ele chegou — e
 * promete de novo.
 */
async function registrarMarcador(
  deps: Dependencias,
  contatoId: string,
  oQue: string,
  mensagemId?: string,
) {
  await registrarFala(deps.banco, {
    contatoId,
    papel: 'agente',
    texto: `[sistema: ${oQue}]`,
    mensagemId,
  });
}

/**
 * A conversa com o modelo — `docs/AI-SPEC-agente.md` §4.
 *
 * **O modelo propõe; este código decide.** O texto vem do modelo, mas mandar
 * link, gravar briefing e chamar o Estrategista são decisões tomadas aqui, a
 * partir do que o número já provou ser — nunca do que a conversa afirma.
 */
async function responderComAgente(
  deps: Dependencias,
  modelo: Modelo,
  entrada: {
    mensagem: MensagemRecebida;
    texto: string;
    quem: QuemFalou;
    contatoId: string;
    enviar: Envio;
  },
): Promise<void> {
  const { texto, quem, contatoId, enviar } = entrada;

  // O teto por hora mora em `caladoContraRobo`, antes de qualquer caminho que
  // responde. Aqui ele só trocava o modelo pela frase fixa — e a frase fixa
  // também é mensagem cobrada.

  // O histórico é lido antes de gravar a mensagem nova: ela vai para o modelo
  // separada, como a última fala.
  const historico = await historicoDaConversa(deps.banco, contatoId, FALAS_NO_HISTORICO);
  await registrarFala(deps.banco, { contatoId, papel: 'pessoa', texto });

  const negocios =
    quem.situacao === 'cliente' ? await negociosDoCliente(deps.banco, quem.contas) : [];

  // O estado da campanha vai para o modelo só com um negócio e com a Meta
  // ligada — é o que o impede de prometer campanha para quem não conectou.
  const campanha =
    deps.meta !== undefined && negocios.length === 1 && negocios[0] !== undefined
      ? await campanhaNaConversa(deps.banco, negocios[0].accountId, negocios[0].nome)
      : undefined;

  const resposta = await responderNaConversa(modelo, {
    quem: quemFalaDe(quem, negocios, entrada.mensagem.nome, campanha),
    historico,
    mensagem: texto,
  });

  if (resposta.tipo === 'falhou') {
    console.error(
      `[agente:conversa] resposta fixa no lugar do modelo (${resposta.motivo})${
        resposta.detalhe === undefined ? '' : `: ${resposta.detalhe}`
      }`,
    );
    // **Chama o andaime em vez de repeti-lo.** Esta linha era uma cópia do
    // corpo de `responderComAndaime`, e a cópia foi exatamente o que deixou a
    // exceção de "modelo não respondeu" de fora deste caminho: o aviso ao
    // operador entrou num lado e não no outro. A pergunta já está no
    // histórico, por isso `gravarAPergunta: false`.
    await responderComAndaime(deps, entrada, { gravarAPergunta: false });
    return;
  }

  const idDaResposta = await enviar(resposta.texto);
  await registrarFala(deps.banco, {
    contatoId,
    papel: 'agente',
    texto: resposta.texto,
    mensagemId: idDaResposta,
    consumo: consumoDe(resposta.consumo),
  });

  if (resposta.intencao === 'falar_com_pessoa') {
    // O prompt faz o agente responder que "a equipe acompanha as conversas e
    // responde por aqui mesmo". Agora acompanha: a exceção entra na fila com
    // o que a pessoa escreveu, e alguém pode assumir a conversa.
    await excecao.pediuPessoa(deps.banco, {
      ...donoDaExcecao(quem, contatoId),
      nome: nomeDe(quem),
      mensagem: texto,
      telefone: entrada.mensagem.telefone,
    });
  }

  // O modelo disse ter subido, pausado ou cobrado algo. A resposta já foi
  // mandada de propósito — segurá-la por uma palavra deixaria a pessoa sem
  // resposta —, mas ela acabou de ler que algo aconteceu e nada aconteceu.
  if (resposta.afirmouExecucao) {
    await excecao.agenteAfirmouExecucao(deps.banco, {
      ...donoDaExcecao(quem, contatoId),
      texto: resposta.texto,
    });
  }

  // O portão do RF-59, no código: quem não se cadastrou não age.
  if (quem.situacao !== 'cliente') {
    if (resposta.intencao === 'quer_agir' || resposta.intencao === 'pedir_plano') {
      await enviarLinkDeCadastro(deps, contatoId, enviar);
    }
    return;
  }

  // Com mais de um negócio, a conversa não escolhe conta (ADR-0014 §6).
  const [negocio, ...outros] = negocios;
  if (negocio === undefined || outros.length > 0) return;

  // O pedido de campanha passa pelas regras do código antes de virar proposta.
  if (resposta.intencao === 'propor_campanha' && deps.meta !== undefined) {
    await tratarPedido(
      contextoDaCampanha(deps, deps.meta, negocio, contatoId, entrada.mensagem.telefone),
      resposta.campanha,
    );
  }

  const anterior = negocio.briefing?.dados ?? BRIEFING_VAZIO;
  const mesclado = mesclar(anterior, resposta.briefing);
  let contextoId = negocio.briefing?.contextoId;
  let briefing: Briefing = anterior;

  if (mesclado !== undefined) {
    const gravado = await gravarBriefing(deps.banco, {
      accountId: negocio.accountId,
      dados: mesclado,
      origem: 'conversa',
    });
    contextoId = gravado.contextoId;
    briefing = mesclado;
  }

  // O Estrategista só escreve com briefing completo (Fase 2: "contexto
  // incompleto bloqueia geração de plano") e se não houver outro sendo escrito.
  if (
    resposta.intencao !== 'pedir_plano' ||
    contextoId === undefined ||
    !estaCompleto(briefing) ||
    negocio.plano === 'escrevendo'
  ) {
    return;
  }

  const plano = escreverEEnviarPlano(deps, modelo, {
    contatoId,
    accountId: negocio.accountId,
    nomeDoNegocio: negocio.nome,
    contextoId,
    briefing,
    enviar,
  });

  // Fora da fila da conversa: o plano leva um minuto, e a pessoa pode
  // continuar conversando enquanto ele é escrito.
  if (deps.agendar === undefined) await plano;
  else
    deps.agendar(
      plano.catch((erro: unknown) => console.error('[agente:estrategista] falhou', erro)),
    );
}

/**
 * O Estrategista, do pedido à mensagem com o link.
 *
 * O índice único do banco garante um plano sendo escrito por negócio: se o
 * `iniciarPlano` não abrir, outro pedido já está escrevendo, e este para.
 */
async function escreverEEnviarPlano(
  deps: Dependencias,
  modelo: Modelo,
  pedido: {
    contatoId: string;
    accountId: string;
    nomeDoNegocio: string;
    contextoId: string;
    briefing: Briefing;
    enviar: Envio;
  },
): Promise<void> {
  const aberto = await iniciarPlano(deps.banco, {
    accountId: pedido.accountId,
    contextoId: pedido.contextoId,
  });
  if (aberto === undefined) return;

  const resultado = await escreverPlano(modelo, {
    nomeDoNegocio: pedido.nomeDoNegocio,
    briefing: pedido.briefing,
  });

  if (resultado.tipo === 'falhou') {
    await falharPlano(deps.banco, {
      planoId: aberto.planoId,
      consumo: resultado.consumo === undefined ? undefined : consumoDe(resultado.consumo),
    });
    console.error(`[agente:estrategista] o plano não saiu (${resultado.motivo})`);
    // `falharPlano` grava o estado e o cliente ouve "me peça de novo". Se ele
    // não pedir, ninguém sabia que o plano dele nunca saiu.
    await excecao.planoFalhou(deps.banco, {
      accountId: pedido.accountId,
      contatoId: pedido.contatoId,
      negocio: pedido.nomeDoNegocio,
      motivo: resultado.motivo,
    });
    const aviso =
      'Tive um problema para escrever o seu plano agora. Me peça de novo daqui a pouco, que eu tento outra vez.';
    await pedido.enviar(aviso);
    await registrarFala(deps.banco, { contatoId: pedido.contatoId, papel: 'agente', texto: aviso });
    return;
  }

  await concluirPlano(deps.banco, {
    planoId: aberto.planoId,
    resumo: resultado.plano.resumo,
    secoes: resultado.plano.secoes,
    consumo: consumoDe(resultado.consumo),
  });

  // O resumo vai na conversa; o plano inteiro, no portal (RF-13). O link
  // aponta para o passo exato (RF-64) e vai sozinho na mensagem dele.
  const aviso = `Seu plano para *${pedido.nomeDoNegocio}* está pronto.\n\n${resultado.plano.resumo}\n\nO plano completo está no link abaixo. Leia com calma — nada vai para o ar antes de você aprovar.`;
  await pedido.enviar(aviso);
  await registrarFala(deps.banco, { contatoId: pedido.contatoId, papel: 'agente', texto: aviso });

  const { codigo } = await criarLink(deps.banco, {
    contatoId: pedido.contatoId,
    finalidade: 'entrar',
  });
  await pedido.enviar(`${deps.configuracao.urlDoPortal}/entrar/${codigo}?para=/plano/estrategico`);
  await registrarMarcador(
    deps,
    pedido.contatoId,
    'link do plano no portal enviado numa mensagem separada',
  );
}

/**
 * O que o banco já sabe, no formato que o agente lê.
 *
 * Para o número novo, o nome vem da própria mensagem — é o que o WhatsApp
 * entrega de graça, e o contato acabou de nascer com ele.
 */
/** O que o módulo de campanha precisa para falar com a pessoa e com o banco. */
function contextoDaCampanha(
  deps: Dependencias,
  meta: ConfiguracaoDaMeta,
  negocio: NegocioDoCliente,
  contatoId: string,
  telefone: string,
) {
  return montarContexto({
    banco: deps.banco,
    meta,
    envio: deps.configuracao.envio,
    telefone,
    accountId: negocio.accountId,
    nomeDoNegocio: negocio.nome,
    contatoId,
    ondeFica: negocio.briefing?.dados.ondeFica ?? undefined,
    linkDoPortal: async (destino: '/ativar/conectar') => {
      const { codigo } = await criarLink(deps.banco, { contatoId, finalidade: 'entrar' });
      return `${deps.configuracao.urlDoPortal}/entrar/${codigo}?para=${destino}`;
    },
    pagamento: deps.pagamento,
  });
}

function quemFalaDe(
  quem: QuemFalou,
  negocios: NegocioDoCliente[],
  nomeNaMensagem: string | undefined,
  campanha?: CampanhaNaConversa,
): QuemFala {
  if (quem.situacao === 'desconhecido') {
    return { situacao: 'desconhecido', nomeDoPerfil: nomeNaMensagem ?? null };
  }
  if (quem.situacao === 'contato') {
    return { situacao: 'contato', nomeDoPerfil: quem.nomeDoPerfil };
  }
  return {
    situacao: 'cliente',
    nome: quem.nome,
    negocios: negocios.map((negocio) => ({
      nome: negocio.nome,
      briefing: negocio.briefing?.dados ?? BRIEFING_VAZIO,
      plano: estadoDoPlanoDe(negocio.plano),
      campanha,
    })),
  };
}

function estadoDoPlanoDe(estado: NegocioDoCliente['plano']): EstadoDoPlano {
  switch (estado) {
    case 'escrevendo':
      return 'escrevendo';
    case 'pronto':
      return 'pronto';
    case 'aprovado':
      return 'aprovado';
    default:
      // Rejeitado ou falhou contam como "não há plano em pé": o próximo
      // pedido escreve outro.
      return 'nenhum';
  }
}

function consumoDe(consumo: ConsumoDaChamada & { milissegundos?: number }): ConsumoDaChamada {
  return {
    modelo: consumo.modelo,
    tokensDeEntrada: consumo.tokensDeEntrada,
    tokensDeCacheLidos: consumo.tokensDeCacheLidos,
    tokensDeCacheEscritos: consumo.tokensDeCacheEscritos,
    tokensDeSaida: consumo.tokensDeSaida,
  };
}
