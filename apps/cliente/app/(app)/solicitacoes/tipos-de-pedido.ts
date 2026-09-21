/**
 * A taxonomia de solicitação — RF-10 e docs/design-system.md §5.
 *
 * Mora num módulo próprio porque agora tem dois consumidores: a página
 * `/solicitacoes/nova` e o botão de ajuda que flutua em cima de toda tela.
 * Duplicada, ela divergiria no primeiro ajuste de texto — e duas listas com os
 * mesmos rótulos e valores diferentes significam pedido classificado errado,
 * que custa mais para a operação do que pedido sem classificação nenhuma.
 *
 * Os rótulos são em linguagem de cliente, não de sistema: "Trocar a foto do
 * anúncio", nunca "alterar_criativo". O §5 é explícito — a pessoa não precisa
 * saber o nome técnico de nada, e obrigá-la a escolher entre termos que ela
 * não usa é onde o pedido deixa de ser aberto.
 *
 * "Outra coisa" fecha a lista de propósito. Uma taxonomia sem escape empurra a
 * pessoa a escolher errado.
 */
export const TIPOS_DE_PEDIDO = [
  { valor: '', rotulo: 'Escolha o que mais se parece' },
  { valor: 'criativo', rotulo: 'Trocar a foto ou o vídeo do anúncio' },
  { valor: 'verba', rotulo: 'Mudar quanto estou investindo' },
  { valor: 'pausar', rotulo: 'Pausar ou retomar uma campanha' },
  { valor: 'publico', rotulo: 'Mudar quem vê o anúncio' },
  { valor: 'conexao', rotulo: 'Problema com a conta de anúncios' },
  { valor: 'outro', rotulo: 'Outra coisa' },
] as const;

/** A promessa de prazo, num lugar só — ela aparece em três telas. */
export const PRAZO_DE_RESPOSTA = 'Resposta em menos de 4 horas úteis.';
