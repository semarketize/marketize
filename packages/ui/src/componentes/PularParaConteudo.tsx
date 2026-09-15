/**
 * WCAG 2.4.1 (Bypass Blocks, nível A).
 *
 * Toda tela do produto tem 5 ou 6 links de navegação antes do conteúdo.
 * Quem navega por teclado ou leitor de tela atravessa todos eles em cada
 * página — e no gestor, que troca de conta o dia inteiro, isso é o
 * equivalente a seis toques extras por consulta.
 *
 * Fica escondido até receber foco: aparece no primeiro Tab, some depois.
 * Quem usa mouse nunca o vê; quem usa teclado o encontra onde espera.
 */
export function PularParaConteudo({ alvo = '#conteudo' }: { alvo?: string }) {
  return (
    <a
      href={alvo}
      className="
        sr-only
        focus-visible:not-sr-only focus-visible:absolute focus-visible:top-4 focus-visible:left-4
        focus-visible:z-50 focus-visible:inline-flex focus-visible:h-11 focus-visible:items-center
        focus-visible:rounded-controle focus-visible:bg-signal-600 focus-visible:px-4
        focus-visible:text-corpo focus-visible:font-medium focus-visible:text-paper
        focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal-600
      "
    >
      Pular para o conteúdo
    </a>
  );
}
