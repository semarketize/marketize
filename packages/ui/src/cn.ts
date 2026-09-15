import { extendTailwindMerge } from 'tailwind-merge';
import { kebab } from './kebab';
import { cor, raio, sombra, tipografia } from './tokens';

/**
 * O `tailwind-merge` precisa ser ensinado sobre a nossa escala, e a razão é
 * concreta.
 *
 * Sem configuração, ele resolve `text-corpo text-muted` para `text-muted` —
 * apaga o tamanho da fonte. Ele conhece `text-sm` (tamanho) e `text-red-500`
 * (cor), mas diante de dois nomes que não reconhece assume que pertencem ao
 * mesmo grupo e descarta o primeiro. Como praticamente todo componente aqui
 * define tamanho e cor de texto juntos, adotar o padrão teria quebrado a
 * tipografia da interface inteira sem levantar um único erro.
 *
 * As listas saem de `tokens.ts` justamente para que um token novo não precise
 * ser lembrado aqui: quem acrescenta uma cor ganha o merge correto de graça.
 */
const nomes = {
  cor: Object.keys(cor).map(kebab),
  texto: Object.keys(tipografia.escala).map(kebab),
  raio: Object.keys(raio),
  sombra: Object.keys(sombra),
};

const merge = extendTailwindMerge({
  extend: {
    classGroups: {
      'font-size': [{ text: nomes.texto }],
      'text-color': [{ text: nomes.cor }],
      'bg-color': [{ bg: nomes.cor }],
      'border-color': [{ border: nomes.cor }],
      rounded: [{ rounded: nomes.raio }],
      shadow: [{ shadow: nomes.sombra }],
    },
  },
});

/**
 * Junta classes descartando o que for falso e resolve conflitos do Tailwind.
 *
 * A versão anterior era um `join(' ')`, o que bastava enquanto os componentes
 * não aceitavam `className` de fora. Não basta mais: com `className` externo,
 * `join` produz duas classes do mesmo eixo e quem vence é a ordem no CSS
 * gerado, não a intenção de quem chamou. `<Botao variante="primaria"
 * className="bg-mist">` ficava azul.
 */
export function cn(...partes: Array<string | false | null | undefined>): string {
  return merge(partes.filter(Boolean).join(' '));
}
