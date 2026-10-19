import { OBJETIVOS, type Objetivo } from './objetivos';

/**
 * Como se chama, na Meta, uma campanha que o agente subiu — ADR-0020, emenda
 * de 19/10/2026.
 *
 * **O nome é a única marca que sobrevive dentro da conta do cliente.** A
 * campanha nasce na conta de anúncio *dele*, ao lado do que ele ou uma agência
 * anterior já subiu à mão, e a Meta não tem campo de "criado por". Sem um
 * padrão no nome, descobrir o que é nosso vira conferir campanha por campanha
 * — e é por isso que o padrão mora aqui, numa função só, e não na mão de quem
 * chama.
 *
 * O formato:
 *
 * ```
 * MKTZE - ENGAGEMENT | WHATSAPP | 2026-10-14 a 2026-10-31 | bolo de pote
 * ```
 *
 * Quatro campos, separados por ` | `:
 *
 *  1. **a marca e o objetivo**, como a Meta o nomeia (`OUTCOME_ENGAGEMENT`),
 *     sem o prefixo `OUTCOME_`, que é igual nos três e não informa nada;
 *  2. **para onde manda** — o `destination_type` da Meta (`WHATSAPP`,
 *     `INSTAGRAM_PROFILE`). Alcance não manda para lugar nenhum, e nesse caso
 *     o campo diz o que a campanha otimiza (`REACH`);
 *  3. **o período**, em ano-mês-dia, que é a única grafia que ordena certo
 *     quando o Gerenciador ordena por nome;
 *  4. **sobre o que é** a campanha, nas palavras do cliente.
 *
 * Os dois primeiros campos saem do mapa `OBJETIVOS`, não de uma tabela nova:
 * quando o teste contra a conta real (T0.2) corrigir um objetivo, o nome
 * acompanha sozinho.
 *
 * **Este nome não é o que o cliente lê.** Na conversa e no portal a campanha
 * se chama só pelo assunto ("a campanha *bolo de pote* da *Padaria Souza*") —
 * quem precisa do nome estruturado é quem opera o Gerenciador de Anúncios.
 */
export const MARCA = 'MKTZE';

const SEPARADOR = ' | ';

/**
 * O assunto cortado em 60 caracteres. O que vem antes dele no nome é fixo e
 * curto (uns 60 caracteres), então o nome inteiro nunca passa de 130 — bem
 * abaixo do limite da Meta, e ainda legível na coluna do Gerenciador, que
 * mostra bem menos que isso.
 */
const MAXIMO_DO_ASSUNTO = 60;

const DATA_EM_BRASILIA = new Intl.DateTimeFormat('en-CA', {
  // O nome é lido por gente que vive em Brasília. Sem o fuso, uma campanha
  // criada às 22h sai com a data de amanhã — o mesmo erro que o PIX teve.
  timeZone: 'America/Sao_Paulo',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export type DadosDoNome = {
  objetivo: Objetivo;
  inicio: Date;
  termino: Date;
  /** Sobre o que é a campanha, nas palavras do cliente. */
  assunto: string;
};

export function nomeNaMeta({ objetivo, inicio, termino, assunto }: DadosDoNome): string {
  const mapa = OBJETIVOS[objetivo];
  return [
    `${MARCA} - ${mapa.campanha.replace(/^OUTCOME_/, '')}`,
    mapa.destino ?? mapa.otimizacao,
    `${DATA_EM_BRASILIA.format(inicio)} a ${DATA_EM_BRASILIA.format(termino)}`,
    assuntoLimpo(assunto),
  ].join(SEPARADOR);
}

/**
 * O conjunto, o anúncio e o criativo herdam o nome da campanha.
 *
 * No Gerenciador cada nível tem a sua própria aba, com a sua própria busca.
 * Repetir o nome inteiro é o que faz a busca por `MKTZE` achar os três.
 */
export function nomeDoNivel(nomeDaCampanha: string, nivel: string): string {
  return `${nomeDaCampanha}${SEPARADOR}${nivel}`;
}

/**
 * O assunto vem de texto livre que o modelo extraiu da conversa, então pode
 * trazer quebra de linha, espaço dobrado e o próprio ` | ` — que confundiria o
 * separador dos campos. Tudo isso vira espaço antes de entrar no nome.
 */
function assuntoLimpo(assunto: string): string {
  const limpo = assunto
    .replace(/[|\r\n]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (limpo === '') return 'campanha';
  return limpo.length <= MAXIMO_DO_ASSUNTO
    ? limpo
    : `${limpo.slice(0, MAXIMO_DO_ASSUNTO - 1).trimEnd()}…`;
}
