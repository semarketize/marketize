/**
 * A recusa da Meta traduzida em próximo movimento.
 *
 * **Nenhuma falha termina em "a equipe vai entrar em contato".** Até
 * 20/10/2026 era o que acontecia: a Meta recusava, o cliente lia "não
 * consegui subir a campanha, a equipe já foi avisada", e a conversa parava.
 * Quem está do outro lado tem uma loja para encher hoje, não um protocolo
 * aberto.
 *
 * As recusas que a gente conhece caem em três destinos, e cada um devolve a
 * decisão a quem pode tomá-la:
 *
 *  - **`ajuste`** — a gente sabe o que mudar e monta a proposta nova. O
 *    cliente lê "do jeito que você pediu a Meta não aceita; posso subir
 *    assim?" e responde SIM. É o caminho que existe para a mudança nunca ser
 *    silenciosa: raio maior é público maior, e público maior é outra campanha.
 *  - **`me_diga`** — a gente sabe o que está errado mas não qual é o valor
 *    certo, porque é escolha de quem paga: a verba, qual outro post. O agente
 *    pergunta e a conversa monta a proposta nova por onde já monta.
 *  - **`sua_vez`** — é do lado dele na Meta, e ninguém aqui consegue fazer:
 *    cartão na conta de anúncio, permissão na Página. Diz o que fazer e onde.
 *
 * Só o que não cai em nenhum dos três é `nao_sei`, e mesmo ali a conversa segue
 * aberta: o cliente é convidado a mudar a verba, o raio ou o post. Exceção
 * para a fila do operador sai só nesse caso: recusa que o cliente resolve em
 * duas mensagens não é trabalho de operador, é conversa (ADR-0010).
 *
 * **O que a Meta disse viaja em `nao_sei`, e é para o operador.** A primeira
 * versão mandava a frase crua ao cliente, com o argumento de que ela é
 * específica. Está errado: a Meta responde em inglês com frequência, e
 * "Invalid parameter (#100), subcode 1815946" chegando ao dono de uma clínica
 * não informa — assusta, e faz parecer que o problema é ele. Quem decide o que
 * o cliente lê é `mensagemDeFalha`; este módulo só não joga a evidência fora.
 */

/** O que mudar na especificação para a Meta aceitar. Dado, não função: quem aplica é o worker. */
export type Remedio = {
  /**
   * Mirar a cidade inteira, no menor raio que a Meta aceita ali.
   *
   * Atende duas recusas diferentes com o mesmo conserto: raio fora dos
   * limites, e endereço que a Meta não conseguiu localizar. Nos dois casos o
   * que sobra de verdadeiro é a cidade.
   */
  tipo: 'mira_na_cidade';
  raioKm: number;
};

export type Diagnostico =
  | { destino: 'ajuste'; porque: string; oQueMuda: string; remedio: Remedio }
  | { destino: 'me_diga'; porque: string; oQuePedir: string }
  | { destino: 'sua_vez'; porque: string; oQueFazer: string }
  /** `oQueAMetaDisse` é para o log e para a fila do operador, nunca para o cliente. */
  | { destino: 'nao_sei'; oQueAMetaDisse: string };

/**
 * O piso do raio em volta de uma cidade, repetido aqui como número.
 *
 * O `@marketize/ads` é quem manda nele, mas `@marketize/core` não depende de
 * `@marketize/ads` — e inverter isso para compartilhar uma constante colocaria
 * o domínio atrás do adaptador. O teste guarda os dois juntos.
 */
const RAIO_DA_CIDADE_KM = 17;

/**
 * O que a Meta recusou, lido pela mensagem dela.
 *
 * **Casa por assunto, não por código.** Os códigos da Graph API são quase
 * todos `100` ("Invalid parameter") com subcódigos que mudam entre versões; o
 * que vem específico e estável é a frase, e ela chega em português quando o
 * token é de uma conta brasileira. Então o reconhecimento é por palavra, nos
 * dois idiomas, e o que não casar cai em `nao_sei` — que é o único destino que
 * acorda um humano.
 */
export function diagnosticar(mensagemDaMeta: string): Diagnostico {
  const m = mensagemDaMeta.toLowerCase();

  // Visto em 20/10/2026, nas duas primeiras campanhas recusadas de verdade.
  if (/\braio\b|\bradius\b/.test(m)) {
    return {
      destino: 'ajuste',
      porque:
        'a Meta não aceita um raio tão curto em volta de uma cidade — ali o mínimo dela é 17 km',
      oQueMuda: `o anúncio passa a aparecer em até ${String(RAIO_DA_CIDADE_KM)} km do centro da cidade, em vez do raio menor que você pediu`,
      remedio: { tipo: 'mira_na_cidade', raioKm: RAIO_DA_CIDADE_KM },
    };
  }

  if (/endere|address|localiza|location|n[ãa]o encontr|not found|geocod/.test(m)) {
    return {
      destino: 'ajuste',
      porque: 'a Meta não reconheceu o endereço que eu usei para centrar o anúncio',
      oQueMuda: `o anúncio passa a aparecer na cidade inteira, em até ${String(RAIO_DA_CIDADE_KM)} km do centro`,
      remedio: { tipo: 'mira_na_cidade', raioKm: RAIO_DA_CIDADE_KM },
    };
  }

  if (/or[çc]amento|budget/.test(m)) {
    return {
      destino: 'me_diga',
      porque: 'a Meta recusou a verba — para esse público e esse prazo, ela pede mais',
      oQuePedir: 'me diga uma verba diária maior e eu monto a proposta de novo',
    };
  }

  if (
    /forma de pagamento|m[ée]todo de pagamento|payment method|cart[ãa]o|billing|funding/.test(m)
  ) {
    return {
      destino: 'sua_vez',
      porque: 'a sua conta de anúncios na Meta está sem forma de pagamento ativa',
      oQueFazer:
        'abra o Gerenciador de Anúncios, vá em Configurações de pagamento e cadastre um cartão. Depois me peça a campanha de novo que eu subo na hora',
    };
  }

  if (/publica[çc]|\bpost\b|criativo|creative|\bm[íi]dia\b|\bmedia\b/.test(m)) {
    return {
      destino: 'me_diga',
      porque: 'a Meta não aceitou essa publicação como anúncio',
      oQuePedir: 'me diga qual outra publicação você quer usar e eu monto a proposta de novo',
    };
  }

  if (
    /permiss|permission|n[ãa]o (est[áa]|tem) (apto|autoriza)|not (able|authorized|allowed)/.test(m)
  ) {
    return {
      destino: 'sua_vez',
      porque: 'a Meta diz que falta permissão nessa conta ou nessa Página',
      oQueFazer:
        'confira no Gerenciador de Negócios se você é administrador da conta de anúncios e da Página. Depois me peça a campanha de novo',
    };
  }

  return { destino: 'nao_sei', oQueAMetaDisse: mensagemDaMeta };
}
