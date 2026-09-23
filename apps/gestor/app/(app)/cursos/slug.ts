/**
 * Título para endereço.
 *
 * O `kebab.ts` do design system converte camelCase para kebab — outro
 * problema. Aqui a entrada é texto humano com acento, pontuação e espaço, e o
 * que sai precisa ser seguro numa URL.
 *
 * A normalização `NFD` separa a letra do acento, e o intervalo `̀-ͯ`
 * remove só os acentos — "ação" vira "acao" e não "aao", que é o que um
 * `replace` ingênuo de não-ASCII produziria.
 */
export function paraSlug(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}
