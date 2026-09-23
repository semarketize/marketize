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
 * Lê o estado da URL. O padrão é `cheio` porque a pergunta que esta fase
 * precisa responder é como a interface se comporta **com** conteúdo — o vazio
 * já era o que se via antes.
 */
/**
 * O andaime só responde fora de produção.
 *
 * Esconder a barra não bastava: quem decide o que a página renderiza é a
 * leitura do parâmetro, e um `?estado=erro` colado na URL mostraria a tela de
 * erro a um operador em produção — com a barra invisível e ninguém entendendo
 * por quê. O app cliente já tinha esta trava; o gestor não, e a divergência
 * apareceu ao mapear os dois.
 */
const ANDAIME_LIGADO = process.env.NODE_ENV !== 'production';

export function lerEstado(params: Record<string, string | string[] | undefined>): EstadoDaTela {
  if (!ANDAIME_LIGADO) return 'cheio';
  const bruto = params['estado'];
  const valor = Array.isArray(bruto) ? bruto[0] : bruto;
  return ehEstado(valor) ? valor : 'cheio';
}

/** Props de página do App Router. `searchParams` é Promise no Next 15. */
export type PropsDePagina = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};
