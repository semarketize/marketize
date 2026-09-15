/**
 * `signal600` -> `signal-600` · `lineStrong` -> `line-strong`
 *
 * Mora aqui, e não no gerador de CSS, porque dois lugares precisam da mesma
 * conversão e por motivos ligados: `scripts/gerar-css.ts` a usa para *emitir*
 * os nomes de classe, e `cn.ts` para *reconhecê-los*. Se as duas divergissem,
 * o `cn` deixaria de enxergar um token que o CSS emite — e o sintoma seria
 * uma classe descartada em silêncio, não um erro.
 */
export function kebab(nome: string): string {
  return nome.replace(/([a-z])([A-Z0-9])/g, '$1-$2').toLowerCase();
}
