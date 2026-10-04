/**
 * Dados fictícios para desenvolver e revisar a interface antes do backend.
 *
 * **Andaime, não produto.** Este pacote existe porque uma tela vazia não se
 * avalia: os três estados obrigatórios do §8 — carregando, vazio, erro —
 * precisam de conteúdo para serem comparados entre si, e a densidade de uma
 * grade só aparece quando há o que colocar nela.
 *
 * **Só dado mora aqui.** Os tipos e os seletores puros foram para
 * `@marketize/core/dominio` em 04/10/2026, e a mudança de endereço é o ponto:
 * eles são o contrato entre as telas e de onde quer que o dado venha, e não
 * podem morrer junto com o dado falso.
 *
 * Regras de uso, para que ele saia limpo quando os dados reais chegarem:
 *
 * 1. **Nenhuma tela importa daqui.** O caminho é `app/_dados/`, que é onde a
 *    troca por banco acontece. Importar fixture numa tela é o acoplamento que
 *    tornaria a integração uma edição de cinquenta arquivos.
 * 2. Os tipos **não são o schema**. O schema é do `packages/db` e responde à
 *    RLS e ao Drizzle. O contrato de dinheiro é `packages/core/src/taxa/`,
 *    porque tem de sobreviver ao dia em que este pacote for apagado.
 * 3. Quando a origem real existir, o pacote inteiro é apagado. Se algo quebrar
 *    nesse dia, o acoplamento estava em quem importava.
 */
export { imagemFicticia } from './imagem-ficticia';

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
