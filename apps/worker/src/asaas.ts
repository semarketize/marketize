import { eventoDe, tokenConfere, type EventoDePagamento } from '@marketize/pagamento';
import { enviarTexto, type ConfiguracaoDeEnvio } from '@marketize/whatsapp';
import type { CobrancaLida } from '@marketize/db';

/**
 * O webhook de pagamento — ADR-0018.
 *
 * **Esta é a única porta por onde dinheiro confirmado entra.** O invariante do
 * projeto diz que campanha só transiciona por webhook server-side e que nenhum
 * caminho vem do cliente; a consulta que o modal faz enquanto a pessoa espera
 * só lê.
 *
 * **A campanha não sobe aqui.** O webhook confirma que o dinheiro entrou.
 * Subir exige gravar o teto na plataforma e lê-lo de volta (ADR-0009 §2), e
 * isso é da fase de escrita de Ads. O que fica é a cobrança `paga` e o pedido
 * `pago` — e é esse estado que o agente lê para não cobrar de novo.
 *
 * Mesma forma do webhook do WhatsApp: um manipulador de `Request` para
 * `Response`, sem framework, para poder ser montado num Worker, num Node ou
 * num teste sem reescrever nada.
 */

export type ConfiguracaoDoWebhook = {
  /** O token que o Asaas manda em `asaas-access-token`, configurado no painel deles. */
  token: string;
  envio: ConfiguracaoDeEnvio;
};

export type DependenciasDoPagamento = {
  configuracao: ConfiguracaoDoWebhook;
  /**
   * Registra o evento e diz se ele é novo.
   *
   * Separado do resto pela mesma razão que no webhook do WhatsApp: é o ponto
   * de idempotência, e idempotência espalhada é a que some. A implementação
   * real é `registrarEvento`, que insere com `on conflict do nothing` e
   * `returning` — uma ida ao banco, sem janela entre ler e escrever.
   */
  registrarEvento: (evento: EventoDePagamento) => Promise<boolean>;
  /**
   * Marca a cobrança paga. Devolve a cobrança **só quando esta chamada foi a
   * que pagou** — `undefined` quando já estava paga.
   *
   * É a segunda camada de idempotência, e ela é de propósito: dinheiro é o
   * lugar de ter duas. Se o registro de evento falhar por qualquer motivo, é
   * este `undefined` que impede o aviso sair na conversa pela segunda vez.
   */
  marcarPaga: (idNoProvedor: string, pagoEm: Date) => Promise<CobrancaLida | undefined>;
  marcarProcessado: (idDoEvento: string) => Promise<void>;
  /**
   * A cobrança pelo id do provedor, em qualquer estado — o caminho do
   * **pagamento atrasado**.
   *
   * `marcarPaga` devolver `undefined` tem duas causas opostas, e até hoje as
   * duas caíam no mesmo silêncio: ou a cobrança já estava paga (reentrega, e
   * não se faz nada), ou ela já tinha vencido — e aí o dinheiro entrou para
   * uma cobrança que não existe mais. É esta leitura que separa as duas.
   */
  lerCobranca: (idNoProvedor: string) => Promise<CobrancaLida | undefined>;
  /** Marca devolvida a cobrança vencida que recebeu pagamento. Uma vez só. */
  devolverForaDoPrazo: (idNoProvedor: string) => Promise<CobrancaLida | undefined>;
  /** O estorno no provedor. Ausente sem Asaas ligado. */
  reembolsarNoProvedor?: ((idNoProvedor: string) => Promise<void>) | undefined;
  /** Abre a exceção quando a devolução automática não dá conta. */
  aoFalharDevolucao?: ((cobranca: CobrancaLida, porque: string) => Promise<void>) | undefined;
  /** O telefone de quem recebe o aviso daquela conta. */
  telefoneDaConta: (accountId: string) => Promise<string | undefined>;
  /**
   * O pagamento de um PIX da conversa caiu: sobe a campanha da proposta (B11).
   *
   * Ausente — sem a Meta ou sem a cobrança ligadas —, o aviso de sempre sai e
   * a campanha não sobe. Presente, ele mesmo avisa a pessoa, nomeando o
   * negócio, e cuida da devolução se a campanha não subir.
   */
  aoConfirmarProposta?: ((cobranca: CobrancaLida) => Promise<void>) | undefined;
  /**
   * Para onde vai a subida da campanha, que não cabe na resposta HTTP.
   *
   * Subir na Meta são várias chamadas, e o Asaas reentrega o que demora. Em
   * produção a função só dispara; o dinheiro já está marcado como pago antes
   * dela, e a reentrega acha a cobrança paga e não faz nada. Ausente, como nos
   * testes, o webhook espera a subida terminar.
   */
  agendar?: ((trabalho: Promise<void>) => void) | undefined;
  agora?: () => Date;
};

export function criarWebhookDePagamento(deps: DependenciasDoPagamento) {
  const agora = deps.agora ?? (() => new Date());

  return async function manipular(requisicao: Request): Promise<Response> {
    if (requisicao.method !== 'POST') {
      return new Response('método não suportado', { status: 405 });
    }

    if (
      !tokenConfere({
        cabecalho: requisicao.headers.get('asaas-access-token'),
        esperado: deps.configuracao.token,
      })
    ) {
      return new Response('token recusado', { status: 401 });
    }

    const corpo: unknown = await requisicao.json().catch(() => undefined);
    const evento = eventoDe(corpo);

    /*
      Payload que não serve responde 200, não 500.

      O Asaas reentrega o que não recebeu 200, e um 500 nosso sobre um corpo
      que nunca vai melhorar produz uma fila que não drena. Registrar e seguir
      é o comportamento que deixa o canal saudável.
    */
    if (evento === undefined) {
      console.warn('[pagamento] evento ilegível, descartado');
      return new Response('ok', { status: 200 });
    }

    const novo = await deps.registrarEvento(evento);
    if (!novo) return new Response('ok', { status: 200 });

    if (evento.estado === 'paga') {
      const cobranca = await deps.marcarPaga(evento.idNoProvedor, agora());

      // `undefined` tem duas causas, e elas pedem coisas opostas: reentrega
      // de cobrança já paga (nada a fazer) ou pagamento que chegou depois do
      // prazo (dinheiro a devolver). `tratarAtrasado` separa as duas.
      if (cobranca === undefined) {
        await tratarAtrasado(deps, evento.idNoProvedor);
      } else {
        if (cobranca.propostaId !== null && deps.aoConfirmarProposta !== undefined) {
          const subida = deps.aoConfirmarProposta(cobranca).catch((erro: unknown) => {
            console.error(
              `[pagamento] pago, mas a campanha da cobrança ${cobranca.id} não subiu`,
              erro,
            );
          });
          if (deps.agendar === undefined) await subida;
          else deps.agendar(subida);
        } else {
          await avisar(deps, cobranca);
        }
      }
    }

    await deps.marcarProcessado(evento.idDoEvento);
    return new Response('ok', { status: 200 });
  };
}

/**
 * O PIX chegou depois do prazo: devolve o dinheiro e conta para a pessoa.
 *
 * **Por que isto existe.** O QR que o Asaas emite vale mais de um ano, e o
 * nosso prazo é de trinta minutos. Mesmo com a cobrança cancelada lá — o que
 * `rodarLembretes` passou a fazer —, sobra a janela entre o minuto 30 e o
 * cancelamento, e o pagamento que entrar nela encontra uma cobrança `vencida`:
 * `marcarPaga` não casa com ela, e até hoje isso virava silêncio. A pessoa
 * pagava e não acontecia nada — sem campanha, sem devolução, sem aviso.
 *
 * **A ordem é marcar, depois estornar.** Marcar primeiro é o que impede duas
 * entregas do mesmo pagamento devolverem duas vezes; o preço é que um estorno
 * que falhe deixa o banco dizendo "reembolsada" com o dinheiro ainda lá. É
 * exatamente o caso que `taxa_a_devolver` existe para mostrar, com severidade
 * alta, em vez de esconder numa linha de log.
 */
async function tratarAtrasado(deps: DependenciasDoPagamento, idNoProvedor: string): Promise<void> {
  const cobranca = await deps.lerCobranca(idNoProvedor);

  // Não é nossa, ou é reentrega de cobrança já paga: o silêncio aqui é o
  // comportamento certo, e era o único que existia antes.
  if (cobranca === undefined || cobranca.estado === 'paga') return;

  const devolvida = await deps.devolverForaDoPrazo(idNoProvedor);
  if (devolvida === undefined) return;

  console.warn(
    `[pagamento] pagamento fora do prazo na cobrança ${devolvida.id}: devolvendo ${String(devolvida.valor)} centavos`,
  );

  if (deps.reembolsarNoProvedor === undefined) {
    await deps.aoFalharDevolucao?.(devolvida, 'o provedor de pagamento não está ligado');
    await avisarAtraso(deps, devolvida, false);
    return;
  }

  try {
    await deps.reembolsarNoProvedor(idNoProvedor);
    await avisarAtraso(deps, devolvida, true);
  } catch (erro) {
    console.error(`[pagamento] estorno falhou na cobrança ${devolvida.id}`, erro);
    await deps.aoFalharDevolucao?.(devolvida, 'o estorno no provedor falhou');
    await avisarAtraso(deps, devolvida, false);
  }
}

/**
 * Conta que o pagamento chegou tarde — e o que fazer para subir a campanha.
 *
 * **A mensagem muda conforme a devolução saiu ou não.** Prometer "já
 * devolvi" quando o estorno falhou é a pior frase possível: a pessoa para de
 * procurar o dinheiro justamente quando ele precisa ser procurado.
 */
async function avisarAtraso(
  deps: DependenciasDoPagamento,
  cobranca: CobrancaLida,
  devolvido: boolean,
): Promise<void> {
  const telefone = await deps.telefoneDaConta(cobranca.accountId);
  if (telefone === undefined) {
    console.warn(`[pagamento] conta ${cobranca.accountId} sem telefone para avisar do atraso`);
    return;
  }

  const valor = (cobranca.valor / 100).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
  });

  const sobreODinheiro = devolvido
    ? `Já pedi a devolução dos ${valor} — costuma voltar para a mesma chave em alguns minutos.`
    : `Os ${valor} estão comigo e a equipe já foi avisada para devolver hoje.`;

  try {
    await enviarTexto(deps.configuracao.envio, {
      para: telefone,
      texto:
        `Seu PIX de ${valor} para ${cobranca.negocio} chegou depois dos 30 minutos, e a cobrança já tinha sido cancelada — por isso a campanha não subiu. ` +
        `${sobreODinheiro}\n\nSe ainda quiser subir, me mande *SIM* de novo que eu gero um PIX novo.`,
    });
  } catch (erro) {
    console.error('[pagamento] o aviso de pagamento fora do prazo não saiu', erro);
  }
}

/**
 * Avisa na conversa que o pagamento caiu.
 *
 * **Nomeia o negócio**, porque o invariante manda nomeá-lo em toda ação com
 * dinheiro e um usuário pode ter vários. "Confirmado!" sem dizer de qual
 * negócio é exatamente onde a pessoa confirma a campanha da conta errada.
 *
 * **É a garantia, não o conforto.** O botão "falar com o agente" no modal é o
 * caminho rápido; esta mensagem é o que faz quem fechou a aba durante o PIX
 * não ficar sem saber que pagou.
 */
async function avisar(deps: DependenciasDoPagamento, cobranca: CobrancaLida): Promise<void> {
  const telefone = await deps.telefoneDaConta(cobranca.accountId);
  if (telefone === undefined) {
    console.warn(`[pagamento] conta ${cobranca.accountId} sem telefone para avisar`);
    return;
  }

  const valor = (cobranca.valor / 100).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
  });

  const oQue =
    cobranca.plano === null ? 'a campanha que você pediu' : `a campanha "${cobranca.plano}"`;

  try {
    await enviarTexto(deps.configuracao.envio, {
      para: telefone,
      texto:
        `Pagamento confirmado: ${valor} de taxa de gestão, para ${cobranca.negocio}. ` +
        `Já estou preparando ${oQue} — te aviso aqui quando ela estiver no ar.`,
    });
  } catch (erro) {
    /*
      Falha de aviso não desfaz pagamento.

      Deixar o erro subir faria o Asaas reentregar, e a reentrega encontraria a
      cobrança já paga — então o dinheiro continuaria certo e o aviso continuaria
      sem sair, com um 500 a cada tentativa. O estado do dinheiro é o que não
      pode errar; a mensagem a pessoa alcança abrindo a conversa.
    */
    console.error('[pagamento] pago, mas o aviso não saiu', erro);
  }
}
