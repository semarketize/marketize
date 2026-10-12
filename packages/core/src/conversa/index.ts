/**
 * Como qualquer tela leva alguém para a conversa com o agente — ADR-0013.
 *
 * Mora no `core` e não em `app/_dados/` por uma razão de fronteira: montar a
 * URL é cálculo puro, e quem precisa dela é **componente de cliente** — o
 * modal de subir campanha, o botão de cada campanha prevista no plano. Um
 * módulo `server-only` não pode ser alcançado de lá, e passar a função por
 * prop não funciona: o React recusa função atravessando de servidor para
 * cliente.
 *
 * O que continua `server-only` é **o número**, que vem do ambiente. Ele desce
 * por prop, como string, para quem precisa montar o endereço.
 */

/**
 * O endereço da conversa, com a primeira mensagem já escrita.
 *
 * `wa.me` e não `api.whatsapp.com`: o primeiro abre o app instalado no celular
 * e cai no WhatsApp Web no computador, que é exatamente a divisão do público —
 * o dono do negócio no celular, quem está olhando relatório no computador.
 *
 * **A mensagem vai pronta, e isso não é conveniência.** Um link sem texto
 * entrega ao agente uma conversa que começa do zero e obriga a pessoa a
 * redigir o que acabou de escolher com o dedo na tela. Com o texto escrito, o
 * portal faz o que faz bem — mostrar opções lado a lado com o porquê de cada
 * uma — e a conversa recebe a decisão já tomada.
 */
export function conversaCom(numero: string, mensagem: string): string {
  return `https://wa.me/${somenteDigitos(numero)}?text=${encodeURIComponent(mensagem)}`;
}

/**
 * O que o `wa.me` aceita: dígitos, com código do país, sem `+` nem pontuação.
 *
 * Limpar aqui e não em quem configura: o número chega de variável de ambiente
 * escrita à mão, e `+55 (31) 99999-0000` é uma forma legítima de escrever que
 * produziria um link quebrado.
 */
function somenteDigitos(numero: string): string {
  return numero.replace(/\D/g, '');
}

/**
 * As telas para onde um link do agente pode levar (RF-64).
 *
 * **Lista fechada, e não "qualquer caminho que comece com barra".** O destino
 * viaja na URL do link (`/entrar/<código>?para=/plano/estrategico`), e quem
 * tem o link pode trocá-lo. Sem lista, `?para=//outro-site.com` viraria um
 * redirecionamento para fora logo depois de a pessoa entrar — o formato
 * clássico de golpe que usa o domínio de confiança como isca.
 */
const DESTINOS_DO_AGENTE = [
  '/plano/estrategico',
  '/plano/midia',
  '/comecar',
  '/ativar',
  '/ativar/conectar',
  '/anuncios',
  '/configuracoes/negocio',
] as const;

/** O destino pedido, se for um dos permitidos; senão a raiz do portal. */
export function destinoDoLink(pedido: string | null | undefined): string {
  return (DESTINOS_DO_AGENTE as readonly string[]).includes(pedido ?? '')
    ? (pedido as string)
    : '/';
}
