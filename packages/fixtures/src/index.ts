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
 *    e responde à RLS e ao Drizzle. O contrato de dinheiro não mora aqui:
 *    o cálculo da taxa é `packages/core/src/taxa/` (ADR-0009), porque tem de
 *    sobreviver ao dia em que este pacote for apagado.
 * 3. Quando a origem real existir, o pacote inteiro é apagado. Se algum
 *    componente quebrar nesse dia, o acoplamento estava no componente.
 */
export { imagemFicticia } from './imagem-ficticia';

/**
 * Seletores puros sobre métricas — sem import de valor, então saem pelo
 * índice sem abrir caminho para dado nenhum.
 */
export { diagnosticar, leiturasDe, valorEmReais } from './metricas';
export type { Diagnostico } from './metricas';

export type {
  Campanha,
  CicloDeInvestimento,
  Conta,
  Criativo,
  Curso,
  EntradaDeAtividade,
  EntradaDeAuditoria,
  EstadoDaCampanha,
  EstadoDaConta,
  EstadoDePublicacao,
  EstadoDoProjeto,
  LeiturasDaCampanha,
  Marca,
  MetricasDoPeriodo,
  Modulo,
  Notificacao,
  ObjetivoDeCampanha,
  Oferta,
  Operador,
  Perfil,
  PeriodoDeRelatorio,
  PostDoInstagram,
  ProgressoDoAluno,
  Projeto,
  Solicitacao,
  TipoDeOferta,
  VerbaSemTaxa,
} from './tipos';

export type { Aula } from './tipos';

export { PLANO_ESTRATEGICO, PLANO_DE_MIDIA, FEE, COBRANCAS } from './planos';

export {
  ATIVIDADE,
  AUDITORIA,
  CAMPANHAS,
  CICLO_DEMO,
  CONTAS,
  CONTA_DEMO,
  CRIATIVOS,
  MARCA,
  METRICAS_POR_PERIODO,
  NOTIFICACOES,
  OBJETIVOS,
  OFERTAS,
  OPERADORES,
  PERFIL_DEMO,
  POSTS_DO_INSTAGRAM,
  ROTULO_DO_PERIODO,
  PROJETOS,
  SOLICITACOES,
  VERBA_SEM_TAXA_DEMO,
} from './dados';

/**
 * Os seletores de curso.
 *
 * `CURSOS` acima é o catálogo cru, **com rascunhos**, e existe para o app
 * gestor. Quem monta tela de cliente usa `cursosPublicados` e `cursoPublicado`
 * — e nunca a partir de um componente `'use client'`, porque isso levaria o
 * texto dos rascunhos para o navegador (ADR-0002).
 */
/**
 * **Nada de curso sai por aqui, e isso é deliberado.**
 *
 * O catálogo inclui rascunhos, e um barril leva o módulo inteiro para quem
 * importa qualquer coisa dele — foi medido: com `CURSOS` alcançável pelo
 * índice, o texto de um curso não publicado aparecia no JavaScript servido ao
 * navegador, porque `Menu.tsx` importa `CONTA_DEMO` daqui.
 *
 * Os dois caminhos, portanto:
 *
 * - `@marketize/fixtures/cursos` — o catálogo e as portas de entrada. Só
 *   componente de servidor e app gestor.
 * - `@marketize/fixtures/cursos-puros` — seletores que não tocam em dado
 *   nenhum. É o que um componente `'use client'` pode importar.
 *
 * Os **tipos** continuam saindo daqui: `import type` é apagado na compilação e
 * não chega a existir em tempo de execução.
 */
export type { AulaNoCurso } from './cursos-puros';

