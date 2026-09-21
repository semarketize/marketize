/**
 * Dados fictícios para desenvolver e revisar a interface antes do backend.
 *
 * **Andaime, não produto.** Este pacote existe porque uma tela vazia não se
 * avalia: os três estados obrigatórios do §8 — carregando, vazio, erro —
 * precisam de conteúdo para serem comparados entre si, e a densidade de uma
 * grade só aparece quando há o que colocar nela.
 *
 * Regras de uso, para que ele saia limpo quando os dados reais chegarem:
 *
 * 1. Nenhum código de produção importa daqui. Só telas, enquanto a fase de
 *    interface durar.
 * 2. Os tipos em `tipos.ts` **não são o schema**. O schema é do `packages/db`
 *    e responde à RLS, ao Drizzle e à Q6 ainda aberta.
 * 3. Quando a origem real existir, o pacote inteiro é apagado. Se algum
 *    componente quebrar nesse dia, o acoplamento estava no componente.
 */
export { imagemFicticia } from './imagem-ficticia';

export type {
  Aula,
  Campanha,
  Conta,
  Criativo,
  EntradaDeAtividade,
  EntradaDeAuditoria,
  EstadoDaCampanha,
  EstadoDaConta,
  EstadoDoProjeto,
  Marca,
  Notificacao,
  Oferta,
  Operador,
  Perfil,
  Projeto,
  Solicitacao,
  TipoDeOferta,
} from './tipos';

export { PLANO_ESTRATEGICO, PLANO_DE_MIDIA, FEE, COBRANCAS, AULA_ABERTA } from './planos';

export {
  ATIVIDADE,
  AUDITORIA,
  AULAS,
  CAMPANHAS,
  CONTAS,
  CONTA_DEMO,
  CRIATIVOS,
  MARCA,
  NOTIFICACOES,
  OFERTAS,
  OPERADORES,
  PERFIL_DEMO,
  PROJETOS,
  SOLICITACOES,
} from './dados';
