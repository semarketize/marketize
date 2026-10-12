/**
 * Alternador de estado de tela — só existe enquanto não há backend.
 *
 * Os três estados obrigatórios do §8 (carregando, vazio, erro) não se avaliam
 * um por vez em telas diferentes: avaliam-se comparados. Este módulo deixa
 * qualquer rota trocar de estado por query param.
 *
 * Query param, e não contexto de React, por três razões: o link é
 * compartilhável ("olha a tela de erro aqui"), sobrevive à recarga, e some
 * inteiro quando o pacote de fixtures sair — nenhum componente depende dele.
 */
export const ESTADOS = ['cheio', 'vazio', 'carregando', 'erro'] as const;

export type EstadoDaTela = (typeof ESTADOS)[number];

export const ROTULO_DO_ESTADO: Record<EstadoDaTela, string> = {
  cheio: 'Com dados',
  vazio: 'Vazio',
  carregando: 'Carregando',
  erro: 'Erro',
};

function ehEstado(valor: unknown): valor is EstadoDaTela {
  return typeof valor === 'string' && (ESTADOS as readonly string[]).includes(valor);
}

/**
 * O andaime só responde fora de produção.
 *
 * Esconder a barra de desenvolvimento não bastava: a leitura do parâmetro é
 * que decide o que a página renderiza, e sem esta trava um `?estado=erro`
 * colado na URL mostraria a tela de erro a um cliente em produção — com a
 * barra invisível, ninguém entenderia por quê. Gatear a barra e não a leitura
 * é esconder o interruptor deixando o fio ligado.
 */
const ANDAIME_LIGADO = process.env.NODE_ENV !== 'production';

/**
 * Lê o estado da URL. O padrão é `cheio` porque a pergunta que esta fase
 * precisa responder é como a interface se comporta **com** conteúdo — o vazio
 * já era o que se via antes.
 */
/**
 * Em produção, **o padrão é vazio** (12/10/2026). Antes era "cheio" — e o
 * cheio é o dado de exemplo de `packages/fixtures`: um cliente de verdade
 * entrava pela primeira vez e via a Padaria Souza com números que não eram
 * dele. O vazio de cada tela é o desenho de quem está começando, e é o certo
 * enquanto a tela não lê o dado real da pessoa.
 *
 * `padraoEmProducao: 'cheio'` só para o que é conteúdo do produto, e não dado
 * da pessoa — as aulas do Aprender.
 */
export function lerEstado(
  params: Record<string, string | string[] | undefined>,
  padraoEmProducao: EstadoDaTela = 'vazio',
): EstadoDaTela {
  if (!ANDAIME_LIGADO) return padraoEmProducao;
  const bruto = params['estado'];
  const valor = Array.isArray(bruto) ? bruto[0] : bruto;
  return ehEstado(valor) ? valor : 'cheio';
}

/** Props de página do App Router. `searchParams` é Promise no Next 15. */
export type PropsDePagina = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/* ───────────────────── Estados só da geração do plano ───────────────────── */

/**
 * Os dois modos de falha do §10 que só existem onde há agente escrevendo:
 * streaming que cai no meio e modelo indisponível.
 *
 * Param próprio, e não mais valores em `ESTADOS`, porque eles não se aplicam a
 * nenhuma outra tela — pôr "falha de streaming" na barra de `/anuncios`
 * ofereceria um estado que aquela página não tem como renderizar, e barra de
 * desenvolvimento que mente é pior que barra nenhuma.
 */
export const GERACOES = ['pronto', 'gerando', 'falhou', 'indisponivel'] as const;

export type EstadoDaGeracaoDoPlano = (typeof GERACOES)[number];

export const ROTULO_DA_GERACAO: Record<EstadoDaGeracaoDoPlano, string> = {
  pronto: 'Plano pronto',
  gerando: 'Escrevendo',
  falhou: 'Conexão caiu',
  indisponivel: 'Agente indisponível',
};

export function lerGeracao(
  params: Record<string, string | string[] | undefined>,
): EstadoDaGeracaoDoPlano {
  if (!ANDAIME_LIGADO) return 'pronto';
  const bruto = params['geracao'];
  const valor = Array.isArray(bruto) ? bruto[0] : bruto;
  return typeof valor === 'string' && (GERACOES as readonly string[]).includes(valor)
    ? (valor as EstadoDaGeracaoDoPlano)
    : 'pronto';
}

/**
 * O estado de geração pedido na URL, **só quando foi pedido** — e só com o
 * andaime ligado.
 *
 * `lerGeracao` devolve `'pronto'` quando não há parâmetro, que era o certo
 * enquanto a tela só tinha fixture. Com o plano vindo do banco, a tela
 * precisa saber a diferença entre "mostre o estado pronto de demonstração" e
 * "mostre o plano real desta conta" — e é esta função que diz.
 */
export function geracaoForcada(
  params: Record<string, string | string[] | undefined>,
): EstadoDaGeracaoDoPlano | undefined {
  if (!ANDAIME_LIGADO || params['geracao'] === undefined) return undefined;
  return lerGeracao(params);
}
