import {
  ErroDaMeta,
  TetoNaoConfere,
  chaveDaCidade,
  decifrar,
  postsDoInstagram,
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
  resumoDaProposta,
  type PedidoDeCampanha,
  type ValoresDaCampanha,
} from '@marketize/core/campanha';
import {
  aceitarProposta,
  campanhasNoAr,
  conexaoMetaDaConta,
  concluirCampanha,
  controlesDaContaDe,
  gravarProposta,
  guardarPostsMostrados,
  propostaPendente,
  registrarProgressoDaCampanha,
  type Banco,
  type ConexaoMeta,
  type PropostaPendente,
} from '@marketize/db';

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

type Contexto = {
  banco: Banco;
  meta: ConfiguracaoDaMeta;
  accountId: string;
  nomeDoNegocio: string;
  contatoId: string;
  enviar: Envio;
  /** Registra no histórico o que o sistema mandou — o modelo precisa saber. */
  registrar: (texto: string) => Promise<void>;
  /** O link de entrar no portal, já apontando para o destino. */
  linkDoPortal: (destino: '/ativar/conectar') => Promise<string>;
};

/** Os posts que entram na lista numerada. Mais que isso não cabe numa olhada no celular. */
const POSTS_NA_LISTA = 5;

/** O que o modelo precisa saber da campanha deste negócio. */
export async function campanhaNaConversa(
  banco: Banco,
  accountId: string,
): Promise<CampanhaNaConversa> {
  const [conexao, pendente, noAr] = await Promise.all([
    conexaoMetaDaConta(banco, accountId),
    propostaPendente(banco, accountId),
    campanhasNoAr(banco, accountId),
  ]);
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
    await ctx.enviar(await ctx.linkDoPortal('/ativar/conectar'));
    await ctx.registrar('[sistema: link para conectar a Meta enviado numa mensagem separada]');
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
    nome: `${ctx.nomeDoNegocio} · ${avaliado.valores.oQueAnunciar}`.slice(0, 200),
    objetivo: avaliado.valores.objetivo as Objetivo,
    verbaTotalEmCentavos: avaliado.valores.verbaTotalEmCentavos,
    idadeMinima: avaliado.valores.idadeMinima,
    idadeMaxima: avaliado.valores.idadeMaxima,
    local: local.local,
    termino: termino.toISOString(),
    postId: postEscolhido.id,
  };

  const resumo = resumoDaProposta({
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
  await ctx.enviar(texto);
  await ctx.registrar(texto);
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
 * Onde o anúncio aparece. Com a cidade da Página, o raio parte do endereço
 * dela; com outra cidade, a Meta procura a chave da cidade pelo nome.
 */
async function localDa(
  ctx: Contexto,
  conexao: ConexaoMeta,
  valores: ValoresDaCampanha,
): Promise<{ local: Local; descricao: string } | undefined> {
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

  const token = decifrar(conexao.tokenCifrado, ctx.meta.chaveDosTokens);
  const chave = await chaveDaCidade(ctx.meta.graph, token, valores.cidade);
  if (chave === undefined) return undefined;
  return {
    local: { tipo: 'cidade', chave, raioKm: valores.raioKm },
    descricao: `${valores.cidade} e até ${String(valores.raioKm)} km em volta`,
  };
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
 * O SIM a uma proposta pendente: sobe na Meta.
 *
 * As travas, na ordem em que são conferidas — cada uma para tudo antes da
 * primeira chamada de escrita:
 *
 *   1. o interruptor geral (`ESCRITA_EM_ADS`) e o da conta;
 *   2. a taxa: no beta, só a conta isenta sobe — a cobrança (B11) não existe;
 *   3. a conexão ainda aponta para a mesma conta de anúncio da proposta;
 *   4. a proposta vira `aceita` numa transação com a campanha (`unique`),
 *      e quem perde a corrida não chama a Meta;
 *   5. o teto — orçamento total da campanha — é lido de volta pela Meta antes
 *      de qualquer coisa ligar (`subirCampanha`).
 */
export async function executarSim(ctx: Contexto, proposta: PropostaPendente): Promise<void> {
  const especificacao = proposta.especificacao as unknown as EspecificacaoGravada;

  const controles = await controlesDaContaDe(ctx.banco, ctx.accountId);
  if (!ctx.meta.escritaLigada || controles.escritaPausada) {
    console.warn(
      `[campanha:pausada] SIM recebido com a escrita desligada (conta ${ctx.accountId}).`,
    );
    await dizer(
      ctx,
      'A criação de campanhas está pausada agora. A equipe já foi avisada e te chama por aqui.',
    );
    return;
  }

  if (!controles.isentaDeTaxa) {
    console.warn(`[campanha:sem-cobranca] SIM de conta não isenta (conta ${ctx.accountId}).`);
    await dizer(
      ctx,
      'Antes de subir, falta a cobrança da taxa de gestão — e ela ainda não está ligada por aqui. A equipe já foi avisada e te chama para concluir.',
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

  try {
    const token = decifrar(conexao.tokenCifrado, ctx.meta.chaveDosTokens);
    const progresso = await subirCampanha(
      ctx.meta.graph,
      token,
      {
        contaId: especificacao.contaId,
        paginaId: especificacao.paginaId,
        instagramId: especificacao.instagramId,
        nome: especificacao.nome,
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
      (atual: Progresso) => registrarProgressoDaCampanha(ctx.banco, aceita.campanhaId, atual),
    );
    await concluirCampanha(ctx.banco, { campanhaId: aceita.campanhaId, estado: 'no_ar' });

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
    console.error(
      `[campanha:falhou] conta ${ctx.accountId}, campanha ${aceita.campanhaId}: ${detalhe}`,
    );
    await concluirCampanha(ctx.banco, {
      campanhaId: aceita.campanhaId,
      estado: 'falhou',
      erro: detalhe.slice(0, 2000),
    });
    await dizer(ctx, mensagemDeFalha(erro));
  }
}

/** A falha dita para o dono do negócio: o que aconteceu e o que fazer, sem o código da Meta. */
function mensagemDeFalha(erro: unknown): string {
  if (erro instanceof ErroDaMeta && erro.tipo === 'token') {
    return 'A Meta não aceitou mais o acesso à sua conta — acontece quando a conexão vence ou é removida. Conecte o Facebook de novo pelo portal e me peça a campanha outra vez. Nada foi ligado.';
  }
  if (erro instanceof TetoNaoConfere) {
    return 'A Meta gravou um orçamento diferente do combinado, e por segurança eu parei antes de ligar. Nada foi ligado nem gasto. A equipe já foi avisada.';
  }
  return 'Não consegui subir a campanha agora, e nada foi ligado nem gasto. A equipe já foi avisada e te chama por aqui.';
}

function linkDoGerenciador(contaId: string, campanhaId: string | undefined): string {
  const url = new URL('https://adsmanager.facebook.com/adsmanager/manage/campaigns');
  url.searchParams.set('act', contaId.replace(/^act_/, ''));
  if (campanhaId !== undefined) url.searchParams.set('selected_campaign_ids', campanhaId);
  return url.toString();
}
