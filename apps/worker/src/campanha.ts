import {
  ErroDaMeta,
  TetoNaoConfere,
  apagarCampanha,
  chaveDaCidade,
  chaveDoCep,
  RAIO_MINIMO_DA_CIDADE_KM,
  decifrar,
  metricasDaCampanha,
  pausar,
  postsDoInstagram,
  retomar,
  subirCampanha,
  type EspecificacaoDaCampanha,
  type Graph,
  type Local,
  type Objetivo,
  type Progresso,
} from '@marketize/ads';
import type { CampanhaNaConversa } from '@marketize/agents';
import {
  avaliarPedido,
  diagnosticar,
  emReais,
  resumoDaProposta,
  type ComandoDeCampanha,
  type Diagnostico,
  type PedidoDeCampanha,
  type ValoresDaCampanha,
} from '@marketize/core/campanha';
import { venceEm } from '@marketize/core/cobranca';
import { calcularCobranca } from '@marketize/core/taxa';
import {
  aceitarProposta,
  anotarIdDoProvedor,
  campanhasDaConta,
  campanhasNoAr,
  cancelarCobrancaSemProvedor,
  clienteNoProvedorDa,
  cobrancaAbertaDaConta,
  conexaoMetaDaConta,
  concluirCampanha,
  confirmarCobrancaDeZero,
  controlesDaContaDe,
  controlesGlobaisAtuais,
  DIAS_PARA_AVISAR_DO_TOKEN,
  type Controles,
  criarPedidoComCobranca,
  definirEstadoDaCampanha,
  estadoDoCiclo,
  gravarClienteNoProvedor,
  gravarProposta,
  guardarPostsMostrados,
  liberarPropostaReservada,
  marcarReembolsada,
  pagadorDaConta,
  propostaPendente,
  propostaPorId,
  registrarFala,
  registrarProgressoDaCampanha,
  reservarPropostaParaPagamento,
  type Banco,
  type CampanhaGravada,
  type CobrancaLida,
  type ConexaoMeta,
  type PropostaPendente,
} from '@marketize/db';
import { clienteDaConta, type ProvedorDePagamento } from '@marketize/pagamento';
import { enviarImagem, enviarTexto, type ConfiguracaoDeEnvio } from '@marketize/whatsapp';
import * as excecao from './excecoes';

/**
 * A campanha pedida na conversa — ADR-0020, emenda.
 *
 *   o modelo monta o pedido  →  `tratarPedido` confere e grava a proposta
 *   a pessoa responde SIM    →  `executarSim` sobe na Meta
 *
 * **O texto livre não sobe nada** (ADR-0010). Entre a conversa e a Meta há
 * duas portas que o modelo não abre: as regras de `@marketize/core/campanha`,
 * e o SIM a uma proposta que o código montou e mostrou. A especificação que
 * sobe é a gravada na proposta, byte a byte — nada é remontado depois do SIM.
 */

export type ConfiguracaoDaMeta = {
  graph: Graph;
  /** `CHAVE_DOS_TOKENS_META`: abre o token cifrado no banco. */
  chaveDosTokens: string;
  /** `ESCRITA_EM_ADS=desligada` para toda criação, na hora (ADR-0020 §7). */
  escritaLigada: boolean;
};

type Envio = (texto: string) => Promise<string>;

/**
 * A cobrança da taxa pela conversa (B11).
 *
 * **Ausente sem `ASAAS_CHAVE`**, e aí só a conta isenta sobe campanha — como
 * antes do B11. O worker não cai no andaime aqui: um PIX de mentira mandado a
 * um cliente de verdade é pior do que dizer que a cobrança não está ligada.
 */
export type PagamentoNaConversa = {
  provedor: ProvedorDePagamento;
  /** Injetável para teste. */
  agora?: () => Date;
};

export type ContextoDaCampanha = {
  banco: Banco;
  meta: ConfiguracaoDaMeta;
  accountId: string;
  nomeDoNegocio: string;
  contatoId: string;
  /**
   * Onde o negócio fica, como o dono escreveu no briefing — "Centro, Feira de
   * Santana". É a mira preferida da campanha, acima do endereço da Página:
   * Página depende de uma configuração que o cliente pode nunca ter feito, e o
   * briefing é o que ele contou de propósito.
   */
  ondeFica?: string | undefined;
  enviar: Envio;
  /** A imagem para a mesma pessoa — o QR do PIX. */
  enviarImagem: (imagem: Uint8Array, legenda: string) => Promise<void>;
  /**
   * Registra no histórico o que o sistema mandou — o modelo precisa saber.
   *
   * O `mensagemId` é o que o envio devolveu. Guardá-lo é o que permite o aviso
   * de entrega da Meta encontrar esta linha depois: sem ele, um `failed`
   * chega com um id que não casa com nada.
   */
  registrar: (texto: string, mensagemId?: string) => Promise<void>;
  /** O link de entrar no portal, já apontando para o destino. */
  linkDoPortal: (destino: '/ativar/conectar') => Promise<string>;
  pagamento?: PagamentoNaConversa | undefined;
};

/**
 * A escrita está liberada para esta conta?
 *
 * Três interruptores, e os três precisam estar soltos:
 *
 *   1. `ESCRITA_EM_ADS` no ambiente — a trava de implantação, lida no boot;
 *   2. `controles_globais.escrita_pausada` — **o KillSwitch do painel**, lido
 *      do banco a cada pedido, que é o que o torna um controle de emergência
 *      em vez de um deploy: trocar variável na Hostinger e reiniciar o
 *      processo não é algo que se faça do celular, e o cenário em que alguém
 *      abre o painel no telefone é justamente a emergência;
 *   3. `controles_da_conta.escrita_pausada` — a pausa daquela conta.
 *
 * Lidos juntos num lugar só porque três checagens espalhadas por três funções
 * são três lugares para esquecer uma — e a esquecida seria justamente a que
 * alguém acabou de acionar para parar o estrago.
 */
async function escritaLiberada(
  ctx: Contexto,
): Promise<{ liberada: boolean; controles: Controles }> {
  const [controles, globais] = await Promise.all([
    controlesDaContaDe(ctx.banco, ctx.accountId),
    controlesGlobaisAtuais(ctx.banco),
  ]);
  return {
    liberada: ctx.meta.escritaLigada && !globais.escritaPausada && !controles.escritaPausada,
    controles,
  };
}

type Contexto = ContextoDaCampanha;

/**
 * O contexto da campanha para uma pessoa, montado do mesmo jeito pelos dois
 * caminhos que falam com ela: a conversa (`webhook.ts`) e o pagamento
 * confirmado (`asaas.ts`), que chega sem mensagem nenhuma da pessoa.
 */
export function montarContexto(dados: {
  banco: Banco;
  meta: ConfiguracaoDaMeta;
  envio: ConfiguracaoDeEnvio;
  telefone: string;
  accountId: string;
  nomeDoNegocio: string;
  contatoId: string;
  ondeFica?: string | undefined;
  linkDoPortal: (destino: '/ativar/conectar') => Promise<string>;
  pagamento?: PagamentoNaConversa | undefined;
}): ContextoDaCampanha {
  return {
    banco: dados.banco,
    meta: dados.meta,
    accountId: dados.accountId,
    nomeDoNegocio: dados.nomeDoNegocio,
    contatoId: dados.contatoId,
    ondeFica: dados.ondeFica,
    enviar: (texto) => enviarTexto(dados.envio, { para: dados.telefone, texto }),
    enviarImagem: async (imagem, legenda) => {
      await enviarImagem(dados.envio, { para: dados.telefone, imagem, tipo: 'image/png', legenda });
    },
    registrar: async (texto, mensagemId) => {
      await registrarFala(dados.banco, {
        contatoId: dados.contatoId,
        papel: 'agente',
        texto,
        mensagemId,
      });
    },
    linkDoPortal: dados.linkDoPortal,
    pagamento: dados.pagamento,
  };
}

/** Os posts que entram na lista numerada. Mais que isso não cabe numa olhada no celular. */
const POSTS_NA_LISTA = 5;

/** O que o modelo precisa saber da campanha deste negócio. */
/**
 * Abre exceção quando o acesso à Meta está perto de vencer, ou já venceu.
 *
 * A chave do `token_vencendo` inclui o dia do vencimento, então renovar e
 * vencer de novo depois abre item novo em vez de reabrir o antigo.
 */
async function avisarSeOTokenEstaVencendo(
  banco: Banco,
  accountId: string,
  negocio: string,
  conexao: ConexaoMeta | undefined,
): Promise<void> {
  const expiraEm = conexao?.tokenExpiraEm;
  if (expiraEm === undefined || expiraEm === null) return;

  const diasQueFaltam = Math.floor((expiraEm.getTime() - Date.now()) / 86_400_000);
  if (diasQueFaltam > DIAS_PARA_AVISAR_DO_TOKEN) return;

  if (diasQueFaltam < 0) {
    await excecao.tokenVencido(banco, { accountId, negocio });
    return;
  }
  await excecao.tokenVencendo(banco, { accountId, negocio, expiraEm, diasQueFaltam });
}

export async function campanhaNaConversa(
  banco: Banco,
  accountId: string,
  /** Para nomear a conta no aviso de token vencendo. Sem ele, o aviso diz "a conta". */
  nomeDoNegocio = 'conta',
): Promise<CampanhaNaConversa> {
  const [conexao, pendente, noAr] = await Promise.all([
    conexaoMetaDaConta(banco, accountId),
    propostaPendente(banco, accountId),
    campanhasNoAr(banco, accountId),
  ]);

  // **O aviso do token vive aqui porque não existe agendador no projeto.**
  //
  // O token da Meta é de 60 dias e `estender()` nunca é chamado
  // (`tasks/todo.md:291`). Quando vence, a campanha para de veicular e a tela
  // do cliente continua dizendo "Conectada" — o primeiro sinal seria ele
  // reclamando que o anúncio sumiu. Esta função roda a cada conversa de conta
  // conectada, então é o caminho mais frequente que o produto tem; a exceção é
  // idempotente por chave e não enche a fila repetindo.
  await avisarSeOTokenEstaVencendo(banco, accountId, nomeDoNegocio, conexao);

  return {
    conexao: situacaoDa(conexao),
    instagram: conexao?.instagramUsuario ?? null,
    postsMostrados: (conexao?.postsMostrados ?? []).map((post, i) => ({
      numero: i + 1,
      legenda: post.legenda,
    })),
    propostaPendente: pendente?.resumo ?? null,
    noAr,
  };
}

function situacaoDa(conexao: ConexaoMeta | undefined): CampanhaNaConversa['conexao'] {
  if (conexao === undefined) return 'nenhuma';
  return conexao.contaDeAnuncioId !== null &&
    conexao.paginaId !== null &&
    conexao.instagramId !== null
    ? 'pronta'
    : 'escolher';
}

/** O que vai gravado na proposta e sobe depois do SIM. Datas em texto, para caber no `jsonb`. */
type EspecificacaoGravada = Omit<EspecificacaoDaCampanha, 'inicio' | 'termino' | 'criativo'> & {
  termino: string;
  postId: string;
  /**
   * A cidade que o cliente pediu, em texto.
   *
   * O `local` guarda a mira já resolvida — um ponto, um endereço ou uma chave
   * de cidade — e nenhuma das três diz de volta o nome da cidade. Sem ele, a
   * contraproposta que precisa mirar a cidade inteira não tem o que procurar
   * na Meta. Ausente nas propostas gravadas antes de 20/10/2026.
   */
  cidade?: string;
};

/**
 * O pedido do modelo, conferido: vira proposta, ou vira a pergunta certa.
 *
 * Quem chama já mandou o texto do modelo. O que sai daqui é o que o
 * **sistema** diz em seguida — o link de conectar, a lista de posts, o motivo
 * de a regra não deixar, ou o resumo com o pedido de SIM.
 */
export async function tratarPedido(ctx: Contexto, pedido: PedidoDeCampanha): Promise<void> {
  const conexao = await conexaoMetaDaConta(ctx.banco, ctx.accountId);
  if (situacaoDa(conexao) !== 'pronta' || conexao === undefined) {
    const id = await ctx.enviar(await ctx.linkDoPortal('/ativar/conectar'));
    // O marcador leva o id **do link**, não o do texto que o anunciou: é o
    // link que precisa chegar, e é dele que a gente quer saber se chegou.
    await ctx.registrar('[sistema: link para conectar a Meta enviado numa mensagem separada]', id);
    return;
  }

  const avaliado = avaliarPedido(pedido);

  if (avaliado.tipo === 'recusado') {
    await dizer(ctx, avaliado.motivo);
    return;
  }

  const faltaSoOPost =
    avaliado.tipo === 'faltando' && avaliado.campos.length === 1 && avaliado.campos[0] === 'post';
  const postEscolhido =
    avaliado.tipo === 'pronto' ? conexao.postsMostrados[avaliado.valores.post - 1] : undefined;

  if (faltaSoOPost || (avaliado.tipo === 'pronto' && postEscolhido === undefined)) {
    await mostrarPosts(ctx, conexao);
    return;
  }
  // Falta outra coisa: o modelo já perguntou na resposta dele.
  if (avaliado.tipo !== 'pronto' || postEscolhido === undefined) return;

  const local = await localDa(ctx, conexao, avaliado.valores);
  if (local === undefined) {
    await dizer(
      ctx,
      `Não encontrei "${avaliado.valores.cidade}" na Meta. Pode escrever o nome da cidade completo, com o estado?`,
    );
    return;
  }

  const termino = new Date(Date.now() + avaliado.valores.dias * 86_400_000);
  const especificacao: EspecificacaoGravada = {
    contaId: conexao.contaDeAnuncioId!,
    paginaId: conexao.paginaId!,
    instagramId: conexao.instagramId!,
    // Só o assunto. O nome do negócio sai daqui por dois motivos: na Meta a
    // campanha já nasce dentro da conta de anúncio *dele*, e na conversa o
    // negócio é nomeado pela frase que cerca o nome ("a campanha *bolo de
    // pote* da *Padaria Souza*"). O nome estruturado da Meta é montado por
    // `nomeNaMeta`, na hora de subir, quando a data de início existe.
    assunto: avaliado.valores.oQueAnunciar,
    cidade: avaliado.valores.cidade,
    objetivo: avaliado.valores.objetivo as Objetivo,
    verbaTotalEmCentavos: avaliado.valores.verbaTotalEmCentavos,
    idadeMinima: avaliado.valores.idadeMinima,
    idadeMaxima: avaliado.valores.idadeMaxima,
    local: local.local,
    termino: termino.toISOString(),
    postId: postEscolhido.id,
  };

  const taxa = await taxaDaProposta(ctx, avaliado.valores.verbaTotalEmCentavos);
  if (taxa === 'negociado') {
    await avisarTaxaNegociada(ctx, avaliado.valores.verbaTotalEmCentavos);
    await dizer(ctx, NEGOCIADO);
    return;
  }

  const resumo = resumoDaProposta({
    ...(taxa === undefined ? {} : { taxa }),
    negocio: ctx.nomeDoNegocio,
    objetivo: avaliado.valores.objetivo,
    verbaDiariaEmCentavos: avaliado.valores.verbaDiariaEmCentavos,
    verbaTotalEmCentavos: avaliado.valores.verbaTotalEmCentavos,
    dias: avaliado.valores.dias,
    onde: local.descricao,
    idadeMinima: avaliado.valores.idadeMinima,
    idadeMaxima: avaliado.valores.idadeMaxima,
    anuncio: `o post "${resumirLegenda(postEscolhido.legenda)}"`,
    termino,
  });

  await gravarProposta(ctx.banco, {
    accountId: ctx.accountId,
    contatoId: ctx.contatoId,
    especificacao,
    resumo,
  });
  await dizer(ctx, resumo);
}

async function dizer(ctx: Contexto, texto: string): Promise<void> {
  await ctx.registrar(texto, await ctx.enviar(texto));
}

function resumirLegenda(legenda: string): string {
  const linha = legenda.split('\n')[0]?.trim() ?? '';
  if (linha === '') return 'sem legenda';
  return linha.length > 60 ? `${linha.slice(0, 57)}…` : linha;
}

/**
 * A lista numerada dos últimos posts, guardada na ordem em que foi mostrada.
 * "O 2" da próxima mensagem é traduzido por esta lista, e não por uma leitura
 * nova — um post publicado no meio mudaria a numeração.
 */
async function mostrarPosts(ctx: Contexto, conexao: ConexaoMeta): Promise<void> {
  const token = decifrar(conexao.tokenCifrado, ctx.meta.chaveDosTokens);
  const posts = (
    await postsDoInstagram(ctx.meta.graph, token, conexao.instagramId!, POSTS_NA_LISTA)
  ).filter((post) => post.tipo !== 'VIDEO' || post.imagem !== undefined);

  if (posts.length === 0) {
    await dizer(
      ctx,
      'Não achei posts no seu Instagram para virar anúncio. Publique a foto que quer anunciar e me avise, que eu monto a proposta.',
    );
    return;
  }

  await guardarPostsMostrados(
    ctx.banco,
    ctx.accountId,
    posts.map((post) => ({ id: post.id, legenda: post.legenda })),
  );

  const linhas = posts.map(
    (post, i) => `*${String(i + 1)}.* ${resumirLegenda(post.legenda)}\n${post.link}`,
  );
  await dizer(
    ctx,
    `Qual destes posts vira o anúncio? Responda com o número.\n\n${linhas.join('\n\n')}`,
  );
}

/**
 * Onde o anúncio aparece.
 *
 * **Primeiro o que a pessoa escolheu**, quando ela escolheu: um CEP, ou a
 * cidade e só ela. Essas duas não são palpite, são pedido — e passar na frente
 * delas seria o sistema decidindo o lugar por quem já decidiu.
 *
 * Quando ela não disse onde, três degraus, na ordem da confiança:
 *
 *  1. **O endereço da Página**, quando ela tem um e é da cidade que o cliente
 *     acabou de dizer. É o único ponto que a Meta já devolveu geocodificado,
 *     então é o mais preciso que existe.
 *  2. **O que o dono escreveu no briefing** ("Centro, Feira de Santana"), como
 *     endereço para a Meta geocodificar. Vale raio de bairro — 1 km — e não
 *     depende de configuração nenhuma na Página dele, que é justamente o que
 *     não se pode pressupor.
 *  3. **A cidade inteira**, por chave. Último recurso, porque aqui o raio
 *     mínimo da Meta salta para 17 km e o público deixa de ser do bairro.
 *
 * O caminho 2 entrou em 20/10/2026. Antes dele, Página sem endereço caía
 * direto no 3, e quem pediu 5 km levava uma recusa da Meta — ou, se a gente
 * tivesse só subido o raio em silêncio, uma cidade inteira sem ter pedido.
 */
async function localDa(
  ctx: Contexto,
  conexao: ConexaoMeta,
  valores: ValoresDaCampanha,
): Promise<{ local: Local; descricao: string } | undefined> {
  const token = decifrar(conexao.tokenCifrado, ctx.meta.chaveDosTokens);

  /*
    **O que a pessoa escolheu ganha de qualquer palpite nosso.** Os três
    degraus de confiança abaixo existem para quando ela não disse onde — e
    passar na frente deles seria o sistema decidindo o lugar por quem já
    decidiu.
  */
  if (valores.cep !== null) {
    const chave = await chaveDoCep(ctx.meta.graph, token, valores.cep);
    if (chave === undefined) {
      await dizer(
        ctx,
        `Não encontrei o CEP ${valores.cep} na Meta. Pode conferir o número, ou me dizer o bairro?`,
      );
      return undefined;
    }
    // Sem raio: a Meta não aceita raio em CEP. É a área daquele CEP e pronto.
    return { local: { tipo: 'cep', chave }, descricao: `o CEP ${valores.cep}` };
  }

  if (valores.soACidade) {
    const chave = await chaveDaCidade(ctx.meta.graph, token, valores.cidade);
    if (chave === undefined) return undefined;
    return {
      local: { tipo: 'cidade', chave },
      descricao: `${valores.cidade}, e só ela — sem as cidades em volta`,
    };
  }

  const daPagina = conexao.local;
  if (daPagina?.cidade !== undefined && mesmaCidade(daPagina.cidade, valores.cidade)) {
    return {
      local: {
        tipo: 'raio',
        latitude: daPagina.latitude,
        longitude: daPagina.longitude,
        raioKm: valores.raioKm,
      },
      descricao: `até ${String(valores.raioKm)} km do endereço da sua Página, em ${daPagina.cidade}`,
    };
  }

  const doBriefing = enderecoDoBriefing(ctx.ondeFica, valores.cidade);
  if (doBriefing !== undefined) {
    return {
      local: { tipo: 'endereco', endereco: doBriefing, raioKm: valores.raioKm },
      descricao: `até ${String(valores.raioKm)} km de ${doBriefing}`,
    };
  }

  const chave = await chaveDaCidade(ctx.meta.graph, token, valores.cidade);
  if (chave === undefined) return undefined;

  /*
    Sem endereço na Página e sem briefing, a mira é a cidade — e aí o raio da
    Meta começa em 17 km (`RAIO_MINIMO_DA_CIDADE_KM`). O piso é aplicado
    **aqui**, antes do resumo, e não só na borda da Meta: a pessoa confirma um
    texto, e o texto tem de dizer o raio que vai valer. Subir 17 km depois de
    ela ter lido 5 é entregar um público três vezes maior do que o aprovado.

    E a frase diz o porquê, porque "por que 17?" é a pergunta imediata de
    quem pediu 5.
  */
  const raioKm = Math.max(valores.raioKm, RAIO_MINIMO_DA_CIDADE_KM);
  const porque =
    raioKm === valores.raioKm
      ? ''
      : ` (${String(RAIO_MINIMO_DA_CIDADE_KM)} km é o menor raio que a Meta aceita em volta de uma cidade inteira; para um raio menor eu preciso saber o bairro — me diga qual é)`;
  return {
    local: { tipo: 'cidade', chave, raioKm },
    descricao: `${valores.cidade} e até ${String(raioKm)} km em volta${porque}`,
  };
}

/**
 * O endereço do briefing, só quando ele fala da mesma cidade do pedido.
 *
 * **A guarda não é formalidade.** "Centro, Feira de Santana" no briefing com
 * um pedido para anunciar em Salvador centraria a campanha na cidade errada —
 * e o cliente leria "até 5 km de Centro, Feira de Santana" num resumo sobre
 * Salvador. Quando as duas divergem, quem manda é o que ele acabou de dizer.
 */
function enderecoDoBriefing(ondeFica: string | undefined, cidade: string): string | undefined {
  const limpo = ondeFica?.trim() ?? '';
  if (limpo === '') return undefined;
  return limpo.toLowerCase().includes(cidade.trim().toLowerCase()) ? limpo : undefined;
}

function mesmaCidade(a: string, b: string): boolean {
  const normal = (texto: string) =>
    texto
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .toLowerCase()
      .split(/[,-]/)[0]!
      .trim();
  return normal(a) === normal(b);
}

/**
 * O SIM a uma proposta pendente.
 *
 * As travas, na ordem em que são conferidas — cada uma para tudo antes da
 * primeira chamada de escrita:
 *
 *   1. o interruptor geral (`ESCRITA_EM_ADS`) e o da conta;
 *   2. a conexão ainda aponta para a mesma conta de anúncio da proposta;
 *   3. a taxa: a conta isenta sobe na hora; a que paga recebe o PIX, e a
 *      campanha sobe só quando o webhook do Asaas confirmar (B11);
 *   4. a proposta vira `aceita` numa transação com a campanha (`unique`),
 *      e quem perde a corrida não chama a Meta;
 *   5. o teto — orçamento total da campanha — é lido de volta pela Meta antes
 *      de qualquer coisa ligar (`subirCampanha`).
 */
export async function executarSim(ctx: Contexto, proposta: PropostaPendente): Promise<void> {
  const especificacao = proposta.especificacao as unknown as EspecificacaoGravada;

  const { liberada, controles } = await escritaLiberada(ctx);
  if (!liberada) {
    await excecao.escritaPausada(ctx.banco, {
      accountId: ctx.accountId,
      contatoId: ctx.contatoId,
      negocio: ctx.nomeDoNegocio,
      oQuePediu: 'criar',
    });
    await dizer(
      ctx,
      'A criação de campanhas está pausada agora. A equipe já foi avisada e te chama por aqui.',
    );
    return;
  }

  const conexao = await conexaoMetaDaConta(ctx.banco, ctx.accountId);
  if (conexao?.contaDeAnuncioId !== especificacao.contaId) {
    await dizer(
      ctx,
      'A conta de anúncio mudou desde a proposta. Me peça a campanha de novo, que eu monto com a conta certa.',
    );
    return;
  }

  if (!controles.isentaDeTaxa) {
    if (ctx.pagamento === undefined) {
      await excecao.cobrancaDesligada(ctx.banco, {
        accountId: ctx.accountId,
        contatoId: ctx.contatoId,
        negocio: ctx.nomeDoNegocio,
      });
      await dizer(
        ctx,
        'Antes de subir, falta a cobrança da taxa de gestão — e ela ainda não está ligada por aqui. A equipe já foi avisada e te chama para concluir.',
      );
      return;
    }
    await cobrarAntesDeSubir(ctx, ctx.pagamento, proposta, especificacao);
    return;
  }

  // Começa agora; termina quando a proposta disse. É o que mantém verdadeiro o
  // "termina em" que a pessoa leu antes de responder SIM.
  const inicio = new Date();
  const termino = new Date(especificacao.termino);

  const aceita = await aceitarProposta(ctx.banco, {
    propostaId: proposta.id,
    accountId: ctx.accountId,
    contaDeAnuncioId: especificacao.contaId,
    verbaTotalCentavos: especificacao.verbaTotalEmCentavos,
    inicio,
    termino,
  });
  if (aceita === undefined) return; // Outro SIM ganhou a corrida — ele cuida da mensagem.

  await dizer(ctx, `Subindo a campanha na *${ctx.nomeDoNegocio}*. Leva menos de um minuto.`);
  await subirNaMeta(ctx, conexao, especificacao, aceita.campanhaId, { inicio, termino });
}

/* ─────────────────────────── A taxa, antes de subir ─────────────────────────── */

const NEGOCIADO =
  'Acima de R$ 1.000.000 no mês a taxa de gestão é negociada caso a caso. A equipe já foi avisada e te chama por aqui.';

/**
 * A frase do negociado aparece em dois caminhos — ao montar a proposta e ao
 * cobrar —, e os dois prometem a equipe. Uma função só, para a exceção não
 * depender de alguém lembrar nos dois lugares.
 */
async function avisarTaxaNegociada(ctx: Contexto, verbaEmCentavos: number): Promise<void> {
  await excecao.taxaNegociada(ctx.banco, {
    accountId: ctx.accountId,
    contatoId: ctx.contatoId,
    negocio: ctx.nomeDoNegocio,
    verbaEmCentavos,
  });
}

const FALHA_NO_PIX =
  'Não consegui gerar o PIX agora, e nada foi cobrado. Me mande *SIM* de novo daqui a alguns minutos.';

/** A taxa que a proposta mostra. `undefined` para quem não paga, ou sem cobrança ligada. */
async function taxaDaProposta(
  ctx: Contexto,
  verbaTotalEmCentavos: number,
): Promise<{ valorEmCentavos: number; pontosBase: number } | 'negociado' | undefined> {
  if (ctx.pagamento === undefined) return undefined;
  const controles = await controlesDaContaDe(ctx.banco, ctx.accountId);
  if (controles.isentaDeTaxa) return undefined;

  const { resultado } = await calcularTaxa(ctx.banco, ctx.accountId, verbaTotalEmCentavos);
  if (resultado.tipo === 'negociado') return 'negociado';
  return { valorEmCentavos: resultado.aCobrar, pontosBase: resultado.pontosBase };
}

/**
 * A taxa de uma verba, contra o ciclo **do banco**: as cobranças pagas do mês
 * e a verba sem taxa dentro da validade. É a mesma conta da proposta e da
 * cobrança — duas contas para a mesma coisa é como elas passam a discordar.
 */
async function calcularTaxa(
  banco: Banco,
  accountId: string,
  declarado: number,
  agora = new Date(),
) {
  const ciclo = await estadoDoCiclo(banco, accountId, agora);
  const resultado = calcularCobranca({
    declarado,
    acumuladoTaxavel: ciclo.acumuladoTaxavel,
    saldoConsumido: ciclo.saldoConsumido,
    jaPago: ciclo.jaPago,
    saldoDisponivel: ciclo.saldoDisponivel,
    verbaGeradaNoCiclo: ciclo.verbaGeradaNoCiclo,
  });
  return { ciclo, resultado };
}

/**
 * O SIM de quem paga: o PIX da taxa, e a campanha espera o pagamento.
 *
 * **Grava do nosso lado antes de falar com o Asaas** — se invertesse, uma
 * falha nossa depois de a cobrança existir lá deixaria dinheiro cobrável sem
 * nada do nosso lado para reconciliar quando o webhook chegasse.
 */
async function cobrarAntesDeSubir(
  ctx: Contexto,
  pagamento: PagamentoNaConversa,
  proposta: PropostaPendente,
  especificacao: EspecificacaoGravada,
): Promise<void> {
  // Uma cobrança aberta por vez: a faixa de duas não pode ser calculada
  // contra o mesmo estado do ciclo.
  const aberta = await cobrancaAbertaDaConta(ctx.banco, ctx.accountId);
  if (aberta !== undefined) {
    await lembrarPixAberto(ctx, pagamento, aberta, 'proposta_nova');
    return;
  }

  const reservada = await reservarPropostaParaPagamento(ctx.banco, {
    propostaId: proposta.id,
    accountId: ctx.accountId,
  });
  if (!reservada) return; // Outro SIM ganhou a corrida.

  const liberar = () =>
    liberarPropostaReservada(ctx.banco, { propostaId: proposta.id, accountId: ctx.accountId });

  const agora = pagamento.agora?.() ?? new Date();
  const verba = especificacao.verbaTotalEmCentavos;
  const { ciclo, resultado } = await calcularTaxa(ctx.banco, ctx.accountId, verba, agora);

  if (resultado.tipo === 'negociado') {
    await liberar();
    await avisarTaxaNegociada(ctx, verba);
    await dizer(ctx, NEGOCIADO);
    return;
  }

  let cliente: string | undefined;
  if (resultado.aCobrar > 0) {
    try {
      cliente = await clienteDaConta(pagamento.provedor, {
        lerSalvo: () => clienteNoProvedorDa(ctx.banco, ctx.accountId),
        salvar: (idNoProvedor) =>
          gravarClienteNoProvedor(ctx.banco, { accountId: ctx.accountId, idNoProvedor }),
        pagador: async () => {
          const pagador = await pagadorDaConta(ctx.banco, ctx.accountId, ctx.contatoId);
          return pagador === undefined
            ? undefined
            : { ...pagador, referenciaExterna: ctx.accountId };
        },
      });
    } catch (erro) {
      console.error(`[pagamento:cliente] conta ${ctx.accountId}`, erro);
      await liberar();
      await dizer(ctx, FALHA_NO_PIX);
      return;
    }
    if (cliente === undefined) {
      await liberar();
      await excecao.cadastroIncompleto(ctx.banco, {
        accountId: ctx.accountId,
        contatoId: ctx.contatoId,
        negocio: ctx.nomeDoNegocio,
      });
      await dizer(
        ctx,
        'Para gerar o PIX da taxa, falta o CPF ou CNPJ no seu cadastro. A equipe já foi avisada e te ajuda a completar.',
      );
      return;
    }
  }

  const criado = await criarPedidoComCobranca(ctx.banco, {
    accountId: ctx.accountId,
    verbaDeclarada: verba,
    briefing: { origem: 'conversa', campanha: especificacao.assunto },
    valor: resultado.aCobrar,
    pontosBase: resultado.pontosBase,
    saldoConsumido: resultado.saldoUsado,
    verbaGeradaNoCiclo: resultado.verbaGerada,
    competencia: ciclo.competencia,
    venceEm: venceEm(agora),
    propostaId: proposta.id,
  });

  if (resultado.aCobrar === 0 || cliente === undefined) {
    // Coberta pela verba sem taxa ou pela faixa retroativa: não há PIX, então
    // não há webhook. O zero foi calculado aqui, no servidor.
    const paga = await confirmarCobrancaDeZero(ctx.banco, criado.cobrancaId);
    if (paga === undefined) return;
    await dizer(
      ctx,
      `A taxa desta campanha já está coberta pelo que você pagou neste mês. Subindo a campanha na *${ctx.nomeDoNegocio}* agora.`,
    );
    await subirDepoisDoPagamento(ctx, pagamento, paga, { avisar: false });
    return;
  }

  let pix;
  try {
    const { idNoProvedor } = await pagamento.provedor.criarCobranca({
      cliente,
      valor: resultado.aCobrar,
      vence: venceEm(agora),
      // O app do banco é onde a pessoa confere antes de pagar: nomeia o negócio.
      descricao: `Marketize — taxa de gestão da ${ctx.nomeDoNegocio}`,
      referenciaExterna: criado.referenciaPublica,
    });
    await anotarIdDoProvedor(ctx.banco, { cobrancaId: criado.cobrancaId, idNoProvedor });
    pix = await pagamento.provedor.pixDaCobranca(idNoProvedor);
  } catch (erro) {
    console.error(`[pagamento:pix] conta ${ctx.accountId}, cobrança ${criado.cobrancaId}`, erro);
    // Só libera se a cobrança não chegou ao Asaas. Se chegou, ela vence em 30
    // minutos, e a proposta volta ao SIM pelo cron — liberar antes abriria
    // espaço para duas cobranças pagáveis da mesma proposta.
    if (await cancelarCobrancaSemProvedor(ctx.banco, criado.cobrancaId)) await liberar();
    await dizer(ctx, FALHA_NO_PIX);
    return;
  }

  const desconto =
    resultado.saldoUsado > 0
      ? `, já descontados ${emReais(resultado.saldoUsado)} de verba sem taxa`
      : '';
  await dizer(
    ctx,
    `Para subir a campanha na *${ctx.nomeDoNegocio}*, falta a taxa de gestão: *${emReais(resultado.aCobrar)}* — ${String(resultado.pontosBase / 100)}% sobre ${emReais(verba)} de verba${desconto}. A verba dos anúncios você paga direto à Meta.\n\nO PIX vale 30 minutos. O código vem na próxima mensagem, sozinho, para você copiar. Assim que ele cair, eu subo a campanha.`,
  );
  await mandarCodigoEQr(ctx, pix, resultado.aCobrar);
}

/**
 * A segunda e a terceira das três mensagens do PIX (RF-62).
 *
 * **O código vai sozinho**: tocar e segurar no WhatsApp copia a mensagem
 * inteira, e código misturado com texto faz a pessoa colar a frase toda no
 * banco. O histórico guarda um marcador, e não o código.
 */
async function mandarCodigoEQr(
  ctx: Contexto,
  pix: { payload: string; imagemBase64: string },
  valor: number,
): Promise<void> {
  // O código do PIX é a mensagem mais cara de se perder: sem ela não há
  // pagamento, e sem pagamento não há campanha.
  const id = await ctx.enviar(pix.payload);
  await ctx.registrar('[sistema: código do PIX enviado numa mensagem separada]', id);
  try {
    await ctx.enviarImagem(
      Buffer.from(pix.imagemBase64, 'base64'),
      `QR do PIX — ${emReais(valor)} para ${ctx.nomeDoNegocio}`,
    );
    await ctx.registrar('[sistema: QR do PIX enviado como imagem]');
  } catch (erro) {
    // O código basta para pagar; o QR é conforto. Falha dele não desfaz nada.
    console.error('[pagamento] o QR não saiu', erro);
  }
}

/**
 * Já existe um PIX aberto: em vez de outro, o mesmo de novo.
 *
 * `proposta_nova` é o SIM a uma proposta diferente da que o PIX paga; `mesma`
 * é o SIM repetido de quem perdeu o código de vista.
 */
async function lembrarPixAberto(
  ctx: Contexto,
  pagamento: PagamentoNaConversa,
  aberta: CobrancaLida,
  caso: 'proposta_nova' | 'mesma',
): Promise<void> {
  const agora = pagamento.agora?.() ?? new Date();
  const minutos = Math.max(1, Math.round((aberta.venceEm.getTime() - agora.getTime()) / 60_000));
  await dizer(
    ctx,
    caso === 'mesma'
      ? `O PIX de *${emReais(aberta.valor)}* para *${aberta.negocio}* ainda vale por ${String(minutos)} minutos. Mando o código de novo — assim que ele cair, eu subo a campanha.`
      : `Você já tem um PIX aberto de *${emReais(aberta.valor)}* para *${aberta.negocio}*, que vale por mais ${String(minutos)} minutos. Assim que ele cair, eu subo a campanha que você aprovou antes. Para ficar com esta proposta nova, espere aquele vencer e me mande *SIM* de novo.`,
  );
  if (aberta.idNoProvedor === null) return;
  try {
    const pix = await pagamento.provedor.pixDaCobranca(aberta.idNoProvedor);
    await mandarCodigoEQr(ctx, pix, aberta.valor);
  } catch (erro) {
    console.error('[pagamento] não consegui reenviar o PIX aberto', erro);
  }
}

/**
 * O SIM repetido sem proposta pendente, com um PIX esperando: manda o mesmo
 * PIX de novo. Devolve `false` quando não há o que reenviar, e a conversa
 * segue com o modelo.
 */
export async function reenviarPixAberto(ctx: Contexto): Promise<boolean> {
  if (ctx.pagamento === undefined) return false;
  const aberta = await cobrancaAbertaDaConta(ctx.banco, ctx.accountId);
  if (aberta === undefined) return false;
  await lembrarPixAberto(ctx, ctx.pagamento, aberta, 'mesma');
  return true;
}

/**
 * O pagamento confirmou: a campanha da proposta sobe.
 *
 * Chamado pelo webhook do Asaas — **o único caminho por onde dinheiro
 * confirmado entra** — e pela cobrança de zero. As travas da escrita são
 * conferidas de novo: entre o SIM e o PIX pode ter passado meia hora, e o
 * interruptor ou a conta de anúncio podem ter mudado. Se a campanha não sobe,
 * a taxa volta inteira (ADR-0009 §6).
 */
export async function subirDepoisDoPagamento(
  ctx: Contexto,
  pagamento: PagamentoNaConversa,
  cobranca: CobrancaLida,
  { avisar }: { avisar: boolean },
): Promise<void> {
  if (cobranca.propostaId === null) return;
  const proposta = await propostaPorId(ctx.banco, cobranca.propostaId);
  if (proposta?.estado !== 'aguardando_pagamento') return; // Já tratada.

  const especificacao = proposta.especificacao as unknown as EspecificacaoGravada;
  const devolver = () => devolverTaxa(ctx, pagamento, cobranca);

  if (avisar) {
    await dizer(
      ctx,
      `Pagamento confirmado: ${emReais(cobranca.valor)} de taxa de gestão, para *${cobranca.negocio}*. Subindo a campanha agora — leva menos de um minuto.`,
    );
  }

  const [{ liberada }, conexao] = await Promise.all([
    escritaLiberada(ctx),
    conexaoMetaDaConta(ctx.banco, ctx.accountId),
  ]);
  if (!liberada || conexao?.contaDeAnuncioId !== especificacao.contaId) {
    await excecao.campanhaFalhou(ctx.banco, {
      accountId: ctx.accountId,
      contatoId: ctx.contatoId,
      negocio: ctx.nomeDoNegocio,
      erro: 'pagamento confirmado e a campanha não subiu: escrita pausada ou conta de anúncio trocada',
    });
    const devolucao = await devolver();
    await dizer(
      ctx,
      `Não consegui subir a campanha na *${ctx.nomeDoNegocio}* agora — a criação está pausada ou a conta de anúncio mudou. Nada foi ligado nem gasto. ${devolucao} A equipe já foi avisada.`.trim(),
    );
    return;
  }

  const inicio = new Date();
  const termino = new Date(especificacao.termino);
  const aceita = await aceitarProposta(ctx.banco, {
    propostaId: proposta.id,
    accountId: ctx.accountId,
    contaDeAnuncioId: especificacao.contaId,
    verbaTotalCentavos: especificacao.verbaTotalEmCentavos,
    inicio,
    termino,
    de: 'aguardando_pagamento',
  });
  if (aceita === undefined) return;

  await subirNaMeta(ctx, conexao, especificacao, aceita.campanhaId, {
    inicio,
    termino,
    aoFalhar: devolver,
  });
}

/**
 * A taxa de volta, quando a campanha não sobe (ADR-0009 §6).
 *
 * Devolve a frase que vai para a pessoa. **Falha da devolução não é silêncio**:
 * ela grita no log com o id da cobrança, e a frase muda para "a equipe vai
 * devolver" — dinheiro de cliente parado sem ninguém saber é o pior desfecho.
 */
async function devolverTaxa(
  ctx: Contexto,
  pagamento: PagamentoNaConversa,
  cobranca: CobrancaLida,
): Promise<string> {
  if (cobranca.valor > 0 && cobranca.idNoProvedor !== null) {
    try {
      await pagamento.provedor.reembolsar(cobranca.idNoProvedor);
    } catch (erro) {
      console.error(
        `[pagamento:reembolso-falhou] cobrança ${cobranca.id} (${cobranca.idNoProvedor}), conta ${ctx.accountId}: devolver à mão`,
        erro,
      );
      // A frase abaixo promete a equipe, e é a única promessa deste arquivo
      // sobre dinheiro que já saiu da conta de alguém. Sem a exceção, "devolver
      // à mão" significava que alguém precisaria estar lendo o log na hora.
      await excecao.taxaADevolver(ctx.banco, {
        accountId: ctx.accountId,
        contatoId: ctx.contatoId,
        negocio: ctx.nomeDoNegocio,
        cobrancaId: cobranca.id,
        valorEmCentavos: cobranca.valor,
        porque: erro instanceof Error ? erro.message : String(erro),
      });
      return `A equipe vai devolver os ${emReais(cobranca.valor)} da taxa e te avisa por aqui.`;
    }
  }
  await marcarReembolsada(ctx.banco, cobranca.id);
  return cobranca.valor > 0
    ? `Já pedi a devolução dos ${emReais(cobranca.valor)} da taxa pelo PIX.`
    : '';
}

/**
 * A campanha que nasceu e não chegou a ligar sai da conta do cliente.
 *
 * A subida cria a campanha primeiro e só liga os três níveis no fim, então uma
 * recusa no conjunto ou no criativo deixava uma campanha pausada e vazia no
 * Gerenciador de quem nem soube que ela existiu — uma por tentativa. Nada
 * gastava, mas a frase que a pessoa lê quando falha diz "nada foi ligado nem
 * gasto", e campanha vazia na conta dela desmente a parte não dita.
 *
 * **Só apaga o que nunca ligou.** O estado vem do nosso `progresso`, gravado
 * passo a passo: com `ligada`, a campanha está no ar e quem decide o destino
 * dela é o cliente, nunca este `catch`.
 *
 * O id apagado continua no `progresso` gravado, de propósito: ele é o registro
 * do que a gente criou naquela tentativa, e é por ele que se confere no
 * Gerenciador que a limpeza aconteceu.
 */
async function limparOQueNasceu(
  ctx: Contexto,
  conexao: ConexaoMeta,
  progresso: Progresso,
): Promise<void> {
  // Só o que nasceu e nunca ligou. Com `ligada`, a campanha está no ar e quem
  // decide o destino dela é o cliente, nunca este `catch`.
  if (progresso.campanhaId === undefined || progresso.ligada === true) return;
  try {
    const token = decifrar(conexao.tokenCifrado, ctx.meta.chaveDosTokens);
    await apagarCampanha(ctx.meta.graph, token, progresso.campanhaId);
  } catch (erro) {
    // Lixo que fica é incômodo; aviso de falha que não sai é o produto.
    console.error('[campanha:limpeza] não consegui apagar na Meta', erro);
  }
}

/* ─────────────────────────────── A subida ─────────────────────────────── */

async function subirNaMeta(
  ctx: Contexto,
  conexao: ConexaoMeta,
  especificacao: EspecificacaoGravada,
  campanhaId: string,
  { inicio, termino, aoFalhar }: { inicio: Date; termino: Date; aoFalhar?: () => Promise<string> },
): Promise<void> {
  // O `catch` precisa saber o que já nasceu para poder apagá-lo, e o progresso
  // só volta de `subirCampanha` quando ela **não** falha. Guardado aqui, ele
  // sobrevive à exceção.
  let nasceu: Progresso = {};
  try {
    const token = decifrar(conexao.tokenCifrado, ctx.meta.chaveDosTokens);
    const progresso = await subirCampanha(
      ctx.meta.graph,
      token,
      {
        contaId: especificacao.contaId,
        paginaId: especificacao.paginaId,
        instagramId: especificacao.instagramId,
        assunto: especificacao.assunto,
        objetivo: especificacao.objetivo,
        verbaTotalEmCentavos: especificacao.verbaTotalEmCentavos,
        inicio,
        termino,
        idadeMinima: especificacao.idadeMinima,
        idadeMaxima: especificacao.idadeMaxima,
        local: especificacao.local,
        criativo: { tipo: 'post', postId: especificacao.postId },
      },
      {},
      (atual: Progresso) => {
        nasceu = atual;
        return registrarProgressoDaCampanha(ctx.banco, campanhaId, atual);
      },
    );
    await concluirCampanha(ctx.banco, { campanhaId, estado: 'no_ar' });

    await dizer(
      ctx,
      `Pronto: a campanha está no ar na *${ctx.nomeDoNegocio}*. A Meta revisa o anúncio antes de mostrar — costuma levar de minutos a algumas horas. Você acompanha pelo Gerenciador de Anúncios, no link abaixo.`,
    );
    await ctx.enviar(linkDoGerenciador(especificacao.contaId, progresso.campanhaId));
    await ctx.registrar(
      '[sistema: link do Gerenciador de Anúncios enviado numa mensagem separada]',
    );
  } catch (erro) {
    const detalhe = erro instanceof Error ? erro.message : String(erro);
    console.error(`[campanha:falhou] conta ${ctx.accountId}, campanha ${campanhaId}: ${detalhe}`);
    await limparOQueNasceu(ctx, conexao, nasceu);
    await concluirCampanha(ctx.banco, {
      campanhaId,
      estado: 'falhou',
      erro: detalhe.slice(0, 2000),
    });
    /*
      O diagnóstico decide três coisas de uma vez: o que o cliente lê, se há
      contraproposta, e se um humano precisa ser acordado.

      **Recusa que o cliente resolve em duas mensagens não vai para a fila do
      operador.** É o ADR-0010 aplicado à falha: o que o nível 2 resolve não é
      exceção, e enchendo a fila de raio fora do limite ninguém vê o que
      importa nela.
    */
    const diagnostico = diagnosticar(detalhe);
    if (diagnostico.destino === 'nao_sei' || erro instanceof TetoNaoConfere) {
      await avisarFalhaDaSubida(ctx, erro, detalhe, campanhaId);
    }

    const devolucao = aoFalhar === undefined ? '' : await aoFalhar();
    await dizer(
      ctx,
      [mensagemDeFalha(erro, diagnostico), devolucao].filter((t) => t !== '').join(' '),
    );

    if (diagnostico.destino === 'ajuste') {
      await oferecerConserto(ctx, conexao, especificacao, diagnostico);
    }
  }
}

/**
 * A exceção da falha, classificada como a mensagem ao cliente já classifica.
 *
 * Três desfechos diferentes, e a fila precisa distingui-los porque a ação do
 * operador é outra em cada um: teto que não confere é a trava do ADR-0009
 * funcionando e pede conferência na Meta; token recusado pede reconexão com o
 * cliente; o resto pede leitura do erro. Uma exceção genérica deixaria as três
 * com a mesma cara na fila.
 */
async function avisarFalhaDaSubida(
  ctx: Contexto,
  erro: unknown,
  detalhe: string,
  campanhaId: string,
): Promise<void> {
  const dono = {
    accountId: ctx.accountId,
    contatoId: ctx.contatoId,
    negocio: ctx.nomeDoNegocio,
  };

  if (erro instanceof TetoNaoConfere) {
    await excecao.tetoNaoConfere(ctx.banco, { ...dono, detalhe: { erro: detalhe, campanhaId } });
    return;
  }
  if (erro instanceof ErroDaMeta && erro.tipo === 'token') {
    await excecao.tokenVencido(ctx.banco, dono);
    return;
  }
  await excecao.campanhaFalhou(ctx.banco, { ...dono, erro: detalhe, campanhaId });
}

/**
 * A falha dita para o dono do negócio: o que aconteceu e qual é o próximo passo.
 *
 * **Nenhuma saída daqui termina a conversa.** A única que não oferece um
 * movimento ao cliente é o teto que não confere, e ela é deliberada: é uma
 * parada de segurança sobre o dinheiro dele, e ali a resposta certa é um
 * humano conferir na Meta, não o cliente tentar de novo.
 *
 * Até 20/10/2026 o caso geral era "a equipe já foi avisada e te chama por
 * aqui", e a conversa parava. Quem está do outro lado tem uma loja para
 * encher hoje, não um protocolo aberto.
 */
function mensagemDeFalha(erro: unknown, diagnostico: Diagnostico): string {
  if (erro instanceof ErroDaMeta && erro.tipo === 'token') {
    return 'A Meta não aceitou mais o acesso à sua conta — acontece quando a conexão vence ou é removida. Conecte o Facebook de novo pelo portal e me peça a campanha outra vez. Nada foi ligado.';
  }
  if (erro instanceof TetoNaoConfere) {
    return 'A Meta gravou um orçamento diferente do combinado, e por segurança eu parei antes de ligar. Nada foi ligado nem gasto. A equipe já foi avisada.';
  }

  if (diagnostico.destino === 'sua_vez') {
    return `Não deu para subir: ${diagnostico.porque}. Nada foi ligado nem gasto.\n\nO que resolve: ${diagnostico.oQueFazer}.`;
  }
  if (diagnostico.destino === 'me_diga') {
    return `Não deu para subir: ${diagnostico.porque}. Nada foi ligado nem gasto.\n\n${diagnostico.oQuePedir}.`;
  }
  if (diagnostico.destino === 'ajuste') {
    // O conserto vem na mensagem seguinte, que é a contraproposta. Esta só
    // conta o que aconteceu, para as duas não brigarem pela mesma frase.
    return `Do jeito que você pediu a Meta não aceitou: ${diagnostico.porque}. Nada foi ligado nem gasto.`;
  }

  /*
    O caso que a gente não sabe ler.

    **A frase da Meta não vem para cá.** Ela chegou a vir, no primeiro desenho
    deste diagnóstico, com o argumento de que é específica e o cliente podia
    entender na hora. Está errado: a Meta responde em inglês com frequência, e
    "Invalid parameter (#100), subcode 1815946" chegando ao dono de uma
    clínica não informa — assusta, e faz parecer que o problema é ele. O código
    e a frase crua vão para a fila do operador, que é quem sabe lê-los
    (`excecao.campanhaFalhou`, com o erro inteiro no detalhe).

    O que fica para o cliente é o que ele pode fazer: a conversa segue aberta,
    porque "me diga o que mudar" é um movimento e "a equipe te chama" não é.
  */
  return 'Não consegui subir a campanha, e nada foi ligado nem gasto. A Meta recusou a configuração e esse motivo eu ainda não sei consertar sozinho — a equipe já está com o detalhe técnico.\n\nMe diga uma verba, um raio ou um post diferente e eu monto a proposta de novo. Se preferir que alguém olhe junto com você, responda *EQUIPE*.';
}

/**
 * A contraproposta: o conserto que a gente sabe fazer, posto para aprovação.
 *
 * Grava uma proposta nova com a especificação corrigida e pede SIM. **Não é
 * caminho novo nenhum** — é a mesma proposta pendente que o SIM já sabe subir,
 * e por isso o conserto não abre uma segunda porta para o dinheiro.
 *
 * **O que mudou aparece antes do SIM, sempre.** Raio maior é público maior, e
 * trocar o público de alguém sem dizer é pior do que a recusa que originou o
 * conserto.
 */
async function oferecerConserto(
  ctx: Contexto,
  conexao: ConexaoMeta,
  especificacao: EspecificacaoGravada,
  diagnostico: Extract<Diagnostico, { destino: 'ajuste' }>,
): Promise<void> {
  // Propostas gravadas antes de 20/10/2026 não guardam a cidade, e sem ela não
  // há como achar a chave da cidade na Meta. Sem conserto, a mensagem de falha
  // já disse o que aconteceu.
  const cidade = especificacao.cidade ?? '';
  if (cidade === '') return;

  const token = decifrar(conexao.tokenCifrado, ctx.meta.chaveDosTokens);
  const chave = await chaveDaCidade(ctx.meta.graph, token, cidade);
  if (chave === undefined) return;

  const corrigida: EspecificacaoGravada = {
    ...especificacao,
    local: { tipo: 'cidade', chave, raioKm: diagnostico.remedio.raioKm },
  };

  const resumo = `Tenho um jeito que a Meta aceita: ${diagnostico.oQueMuda}.\n\nO resto fica igual ao que você aprovou — a mesma verba, o mesmo prazo, o mesmo anúncio. Responda *SIM* para eu subir assim, ou me diga o que prefere mudar.`;

  await gravarProposta(ctx.banco, {
    accountId: ctx.accountId,
    contatoId: ctx.contatoId,
    especificacao: corrigida as unknown as Record<string, unknown>,
    resumo,
  });
  await dizer(ctx, resumo);
}

function linkDoGerenciador(contaId: string, campanhaId: string | undefined): string {
  const url = new URL('https://adsmanager.facebook.com/adsmanager/manage/campaigns');
  url.searchParams.set('act', contaId.replace(/^act_/, ''));
  if (campanhaId !== undefined) url.searchParams.set('selected_campaign_ids', campanhaId);
  return url.toString();
}

/* ──────────────────── Pausar, retomar e ver resultados ──────────────────── */

const RESULTADO_POR_OBJETIVO: Record<CampanhaGravada['objetivo'], string> = {
  mensagens: 'conversas iniciadas',
  alcance: 'pessoas alcançadas',
  visitas_ao_perfil: 'cliques para o perfil',
};

/**
 * O comando que `comandoDeCampanha` reconheceu, executado — B9 e B10.
 *
 * **Só sobre as campanhas desta conta**, lidas do banco: a conta vem do
 * número, nunca da conversa. Pausar vale mesmo com o interruptor de escrita
 * desligado — parar de gastar é o que o interruptor protege; retomar não.
 */
export async function tratarComando(ctx: Contexto, comando: ComandoDeCampanha): Promise<void> {
  // **O comando também avisa do token**, e não só a conversa com o modelo.
  // Quem manda RESULTADOS ou PAUSAR é justamente quem tem campanha no ar — ou
  // seja, quem mais depende do token estar vivo. Sem isto, um cliente que só
  // usasse comandos nunca dispararia o aviso, e é o perfil que mais perde
  // quando ele vence.
  await avisarSeOTokenEstaVencendo(
    ctx.banco,
    ctx.accountId,
    ctx.nomeDoNegocio,
    await conexaoMetaDaConta(ctx.banco, ctx.accountId),
  );

  const todas = await campanhasDaConta(
    ctx.banco,
    { papel: 'sistema', motivo: 'campanhas para o comando da conversa' },
    ctx.accountId,
  );
  const naMeta = todas.filter((c) => c.idNaMeta !== undefined);

  if (comando.tipo === 'resultados') {
    await mostrarResultados(
      ctx,
      naMeta.filter((c) => c.estado === 'no_ar' || c.estado === 'pausada'),
    );
    return;
  }

  const alvoDoEstado = comando.tipo === 'pausar' ? 'no_ar' : 'pausada';
  const candidatas = naMeta.filter((c) => c.estado === alvoDoEstado);
  const verbo = comando.tipo === 'pausar' ? 'PAUSAR' : 'RETOMAR';

  if (candidatas.length === 0) {
    await dizer(
      ctx,
      comando.tipo === 'pausar'
        ? `Não há campanha no ar na *${ctx.nomeDoNegocio}* para pausar.`
        : `Não há campanha pausada na *${ctx.nomeDoNegocio}* para retomar.`,
    );
    return;
  }

  const escolhida =
    comando.numero !== undefined
      ? candidatas[comando.numero - 1]
      : candidatas.length === 1
        ? candidatas[0]
        : undefined;

  if (!comando.confirmado || escolhida === undefined) {
    await dizer(ctx, perguntaDoComando(ctx, comando.tipo, verbo, candidatas));
    return;
  }

  if (comando.tipo === 'retomar') {
    if (!(await escritaLiberada(ctx)).liberada) {
      await excecao.escritaPausada(ctx.banco, {
        accountId: ctx.accountId,
        contatoId: ctx.contatoId,
        negocio: ctx.nomeDoNegocio,
        oQuePediu: 'alterar',
      });
      await dizer(
        ctx,
        'As alterações de campanha estão pausadas agora. A equipe já foi avisada e te chama por aqui.',
      );
      return;
    }
    if (escolhida.termino.getTime() <= Date.now()) {
      await dizer(
        ctx,
        `A campanha *${escolhida.nome}* já terminou, no dia ${dataCurta(escolhida.termino)}. Para continuar anunciando, me peça uma campanha nova.`,
      );
      return;
    }
  }

  const conexao = await conexaoMetaDaConta(ctx.banco, ctx.accountId);
  if (conexao === undefined) {
    const id = await ctx.enviar(await ctx.linkDoPortal('/ativar/conectar'));
    // O marcador leva o id **do link**, não o do texto que o anunciou: é o
    // link que precisa chegar, e é dele que a gente quer saber se chegou.
    await ctx.registrar('[sistema: link para conectar a Meta enviado numa mensagem separada]', id);
    return;
  }

  try {
    const token = decifrar(conexao.tokenCifrado, ctx.meta.chaveDosTokens);
    if (comando.tipo === 'pausar') await pausar(ctx.meta.graph, token, escolhida.idNaMeta!);
    else await retomar(ctx.meta.graph, token, escolhida.idNaMeta!);
  } catch (erro) {
    console.error(
      `[campanha:${comando.tipo}] conta ${ctx.accountId}, campanha ${escolhida.id}`,
      erro,
    );
    await dizer(
      ctx,
      erro instanceof ErroDaMeta && erro.tipo === 'token'
        ? 'A Meta não aceitou mais o acesso à sua conta. Conecte o Facebook de novo pelo portal e me peça de novo. Nada mudou na campanha.'
        : 'A Meta não respondeu agora, e nada mudou na campanha. Tente de novo em alguns minutos — se for urgente, dá para pausar direto no Gerenciador de Anúncios.',
    );
    return;
  }

  await definirEstadoDaCampanha(ctx.banco, {
    campanhaId: escolhida.id,
    accountId: ctx.accountId,
    estado: comando.tipo === 'pausar' ? 'pausada' : 'no_ar',
  });

  await dizer(
    ctx,
    comando.tipo === 'pausar'
      ? `Pronto: a campanha *${escolhida.nome}* da *${ctx.nomeDoNegocio}* está pausada e parou de gastar. Para voltar, responda *RETOMAR*.`
      : `Pronto: a campanha *${escolhida.nome}* da *${ctx.nomeDoNegocio}* voltou a rodar, até ${dataCurta(escolhida.termino)} e dentro da verba combinada.`,
  );
}

function perguntaDoComando(
  ctx: Contexto,
  tipo: 'pausar' | 'retomar',
  verbo: string,
  candidatas: CampanhaGravada[],
): string {
  const efeito =
    tipo === 'pausar'
      ? 'Ela para de gastar na hora, e você retoma quando quiser.'
      : 'Ela volta a gastar a partir de agora, dentro da verba combinada.';
  if (candidatas.length === 1) {
    return `Para ${tipo} a campanha *${candidatas[0]!.nome}* da *${ctx.nomeDoNegocio}*, responda *${verbo}*. ${efeito}`;
  }
  const lista = candidatas.map((c, i) => `*${String(i + 1)}.* ${c.nome}`).join('\n');
  return `Qual campanha da *${ctx.nomeDoNegocio}*? Responda *${verbo} 1*, *${verbo} 2*…\n\n${lista}\n\n${efeito}`;
}

async function mostrarResultados(ctx: Contexto, campanhas: CampanhaGravada[]): Promise<void> {
  if (campanhas.length === 0) {
    await dizer(
      ctx,
      `A *${ctx.nomeDoNegocio}* ainda não tem campanha no ar. Quando quiser anunciar, é só me dizer o quê.`,
    );
    return;
  }

  const conexao = await conexaoMetaDaConta(ctx.banco, ctx.accountId);
  if (conexao === undefined) {
    const id = await ctx.enviar(await ctx.linkDoPortal('/ativar/conectar'));
    // O marcador leva o id **do link**, não o do texto que o anunciou: é o
    // link que precisa chegar, e é dele que a gente quer saber se chegou.
    await ctx.registrar('[sistema: link para conectar a Meta enviado numa mensagem separada]', id);
    return;
  }

  try {
    const token = decifrar(conexao.tokenCifrado, ctx.meta.chaveDosTokens);
    const linhas = [];
    for (const campanha of campanhas.slice(0, 5)) {
      const semana = await metricasDaCampanha(
        ctx.meta.graph,
        token,
        campanha.idNaMeta!,
        campanha.objetivo,
        '7dias',
      );
      const rotulo = RESULTADO_POR_OBJETIVO[campanha.objetivo];
      const custo =
        semana.resultados > 0 && campanha.objetivo !== 'alcance'
          ? `, ${emReais(Math.round(semana.gastoEmCentavos / semana.resultados))} cada`
          : '';
      const pausada = campanha.estado === 'pausada' ? ' (pausada)' : '';
      linhas.push(
        `• *${campanha.nome}*${pausada}: ${emReais(semana.gastoEmCentavos)} gastos, ${String(semana.resultados)} ${rotulo}${custo}, ${String(semana.alcance)} pessoas viram`,
      );
    }
    await dizer(
      ctx,
      `Os últimos 7 dias da *${ctx.nomeDoNegocio}*, pelos números da Meta:\n\n${linhas.join('\n')}\n\nA Meta atualiza os números algumas vezes por dia.`,
    );
  } catch (erro) {
    console.error(`[campanha:resultados] conta ${ctx.accountId}`, erro);
    await dizer(
      ctx,
      'Não consegui buscar os números na Meta agora. As campanhas continuam rodando normalmente — tente de novo daqui a pouco.',
    );
  }
}

function dataCurta(quando: Date): string {
  return quando.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    timeZone: 'America/Sao_Paulo',
  });
}
