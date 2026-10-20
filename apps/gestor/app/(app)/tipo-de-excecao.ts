/**
 * O tipo de exceção em linguagem de quem opera, não de quem escreveu a
 * migration.
 *
 * **Módulo próprio, sem `'use client'` e sem `server-only`**, pela mesma razão
 * de `idade.ts`: os dois lados precisam dele. O cartão da fila é componente de
 * cliente, e a linha do tempo do histórico é de servidor — e o Next recusa
 * chamar função exportada de módulo de cliente a partir do servidor, com erro
 * que só aparece em tempo de execução e nunca no `tsc`.
 *
 * **Lista aberta de propósito:** tipo novo cai no `??` e aparece com o nome
 * técnico, feio mas visível. Um mapa fechado faria a exceção **sumir** da tela
 * no dia em que alguém acrescentasse um tipo e esquecesse daqui — e sumir é o
 * único desfecho que uma caixa de entrada não pode ter.
 */
const ROTULO_DO_TIPO: Record<string, string> = {
  pediu_pessoa: 'Pediu para falar com alguém',
  conta_suspensa: 'Escreveu com a conta suspensa',
  agente_sem_modelo: 'O agente está nas frases fixas',
  agente_afirmou_execucao: 'O agente disse ter feito algo que não fez',
  mensagem_nao_chegou: 'A Meta não entregou uma mensagem nossa',
  escrita_pausada: 'Barrado pelo interruptor',
  cobranca_desligada: 'Quer pagar e a cobrança não está ligada',
  taxa_negociada: 'Verba acima de R$ 1 milhão',
  cadastro_incompleto: 'Falta CPF ou CNPJ',
  campanha_falhou: 'A campanha não subiu',
  teto_nao_confere: 'A Meta gravou outro orçamento',
  taxa_a_devolver: 'Taxa para devolver à mão',
  plano_falhou: 'O plano estratégico não saiu',
  token_vencendo: 'O acesso à Meta está vencendo',
  token_vencido: 'O acesso à Meta venceu',
  pedido_de_ajuda: 'Pedido de ajuda pelo portal',
  conexao_travada: 'Travou na conexão com a Meta',
  anotacao: 'Anotação da equipe',
};

export function rotuloDoTipo(tipo: string): string {
  return ROTULO_DO_TIPO[tipo] ?? tipo;
}
