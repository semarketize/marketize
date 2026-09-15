/**
 * Gera `src/tokens.css` a partir de `src/tokens.ts`.
 *
 * Um valor, um lugar. O TypeScript é a fonte porque é onde os testes de
 * contraste leem; o CSS é derivado porque é o que o Tailwind consome.
 * `test/tokens-css.test.ts` falha se os dois saírem de sincronia — sem isso,
 * a duplicação vira divergência silenciosa na primeira mudança de cor.
 */
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { hexParaRgb } from '../src/contraste';
import { kebab } from '../src/kebab';
import {
  cor,
  densidade,
  espaco,
  foco,
  grade,
  icone,
  layout,
  midia,
  movimento,
  raio,
  sombra,
  tipografia,
} from '../src/tokens';

const DESTINO = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'tokens.css');

function bloco(titulo: string, linhas: string[]): string {
  return `  /* ${titulo} */\n${linhas.join('\n')}\n`;
}

/**
 * Hex mais alfa na sintaxe que o CSS entende.
 *
 * `hexParaRgb` vem de `src/contraste.ts` de propósito: é a mesma função que os
 * testes de contraste usam para decompor a cor. Uma segunda implementação aqui
 * poderia discordar dela em silêncio, e o número que o teste garante deixaria
 * de ser o número que o navegador pinta.
 */
function rgba(hex: string, alfa: number): string {
  const { r, g, b } = hexParaRgb(hex);
  return `rgb(${r} ${g} ${b} / ${alfa})`;
}

export function gerarCss(): string {
  const cores = Object.entries(cor).map(([nome, valor]) => `  --color-${kebab(nome)}: ${valor};`);

  const raios = Object.entries(raio).map(([nome, valor]) => `  --radius-${nome}: ${valor};`);

  const espacos = Object.entries(espaco).map(([nome, valor]) => `  --spacing-${nome}: ${valor};`);

  // `breakpoint` sai da lista de medidas: no Tailwind ele não é um valor que
  // se lê, é uma variante que se usa. Emitido separadamente, abaixo.
  const medidas = Object.entries(layout)
    .filter(([nome]) => nome !== 'breakpoint')
    .map(([nome, valor]) => `  --medida-${kebab(nome)}: ${valor};`);

  /**
   * "Breakpoint único em 860px" (§1.6) — e único de verdade.
   *
   * `--breakpoint-*: initial` apaga os cinco breakpoints padrão do Tailwind.
   * Sem isso, `md:` continua valendo 768px e alguém o usaria por hábito,
   * colocando um iPad em retrato no layout de desktop — foi exatamente o bug
   * encontrado na auditoria. A regra do design system passa a ser imposta
   * pela ferramenta em vez de depender de memória: `sm:`, `md:` e `lg:`
   * deixam de existir.
   *
   * As grades de mídia, que seriam o caso óbvio para um segundo ponto, não
   * precisam dele: dimensionam-se por `minmax()` sobre a largura mínima de
   * cartão (§1.11). Responder ao contêiner é mais preciso do que responder à
   * janela, porque a mesma grade ocupa larguras diferentes com e sem sidebar.
   */
  const breakpoints = ['  --breakpoint-*: initial;', `  --breakpoint-amplo: ${layout.breakpoint};`];

  const texto = Object.entries(tipografia.escala).flatMap(([nome, papel]) => [
    `  --text-${kebab(nome)}: ${papel.tamanho};`,
    `  --text-${kebab(nome)}--line-height: ${papel.entrelinha};`,
    `  --text-${kebab(nome)}--font-weight: ${papel.peso};`,
  ]);

  const sombras = Object.entries(sombra).map(([nome, valor]) => `  --shadow-${nome}: ${valor};`);

  const movimentos = Object.entries(movimento).map(
    ([nome, valor]) => `  --movimento-${nome}: ${valor};`,
  );

  const focos = Object.entries(foco).map(([nome, valor]) => `  --foco-${nome}: ${valor};`);

  const icones = [
    `  --icone-traco: ${icone.traco};`,
    ...Object.entries(icone.escala).map(([nome, valor]) => `  --icone-${kebab(nome)}: ${valor};`),
  ];

  /**
   * `--aspect-*` é namespace do Tailwind v4: emitir aqui gera `aspect-retrato`
   * e companhia como utilitário de verdade, em vez de obrigar a escrever a
   * proporção à mão em cada miniatura — que é como proporções divergem.
   */
  const midias = [
    ...Object.entries(midia.proporcao).map(
      ([nome, valor]) => `  --aspect-${kebab(nome)}: ${valor};`,
    ),
    `  --midia-superficie-de-espera: ${midia.superficieDeEspera};`,
    // Emitido já composto em vez de como par cor/opacidade: quem usa o véu
    // escreve `bg-(--midia-veu)` e pronto. Dois tokens obrigariam cada
    // consumidor a remontar a cor à mão, que é como uma opacidade vira 0,6
    // numa tela e 0,65 na outra — e aí o pior caso calculado no teste deixa
    // de descrever o que está na tela.
    `  --midia-veu: ${rgba(midia.veu.cor, midia.veu.opacidade)};`,
  ];

  const grades = Object.entries(grade).map(
    ([nome, valor]) => `  --grade-${kebab(nome)}: ${valor};`,
  );

  const densidades = Object.entries(densidade).map(
    ([nome, valor]) => `  --densidade-${kebab(nome)}: ${valor};`,
  );

  return `/* GERADO por scripts/gerar-css.ts a partir de src/tokens.ts. Não edite à mão. */
@import 'tailwindcss';

@theme {
${bloco('Cor — docs/design-system.md §1.1 a §1.3 e §6', cores)}
${bloco('Raio — §1.5, codifica o que a coisa é', raios)}
${bloco('Espaço — §1.6, base de 8px', espacos)}
${bloco('Breakpoint — §1.6, único, e os padrões do Tailwind apagados', breakpoints)}
${bloco('Medidas de layout — §1.6', medidas)}
${bloco('Tipografia — §1.4, Geist como família única', [`  --font-sans: ${tipografia.familia};`, ...texto])}
${bloco('Sombra — §1.7, só onde há altura real. Card não entra.', sombras)}
${bloco('Movimento — §1.8', movimentos)}
${bloco('Foco — §4, sempre visível', focos)}
${bloco('Ícone — §1.9, Lucide com traço 1.5. Nunca sozinho: sempre com rótulo.', icones)}
${bloco('Mídia — §1.10, proporção fixa para o conteúdo do cliente não virar escada', midias)}
${bloco('Grade — §1.11, minmax sobre a largura mínima dispensa segundo breakpoint', grades)}
${bloco('Densidade — §1.11, a compacta é o alvo de toque mínimo', densidades)}}
`;
}

const url = process.argv[1];
if (url !== undefined && import.meta.url === `file://${url}`) {
  writeFileSync(DESTINO, gerarCss());
  console.log(`gerado: ${DESTINO}`);
}
