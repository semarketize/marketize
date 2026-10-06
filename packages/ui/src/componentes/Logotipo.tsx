/*
  A referência traz a declaração de `*.png` junto com este arquivo.

  Sem ela, `imagens.d.ts` só entra quando o próprio pacote `ui` é verificado.
  Quando um app verifica, quem ensinava o `.png` ao TypeScript era o
  `next-env.d.ts` — que o Next gera ao rodar e que fica fora do Git. Na sua
  máquina ele sempre existia; no CI, nunca, e os dois apps quebravam aqui.

  A regra de lint prefere `import`, mas `imagens.d.ts` é declaração global, não
  módulo — não há o que importar. É o caso que a própria regra deixa para a
  referência. As alternativas eram piores: incluir o arquivo no `tsconfig` de
  cada app (o próximo app esquece), ou versionar o `next-env.d.ts`, que o Next
  regenera e pede para ficar fora do Git.
*/
// eslint-disable-next-line @typescript-eslint/triple-slash-reference -- declaração global, sem import possível
/// <reference path="../imagens.d.ts" />
import Image, { type StaticImageData } from 'next/image';
import logotipoAzul from '../marca/logotipo-azul.png';
import logotipoBranco from '../marca/logotipo-branco.png';
import marcaAzul from '../marca/marca-azul.png';
import marcaBranca from '../marca/marca-branca.png';

/**
 * A marca, nas duas versões que o produto usa.
 *
 * O arquivo original do ícone vinha em `#2153DD`, divergente do `#2727FA` do
 * sistema — a pendência registrada no CLAUDE.md. Corrigido na origem
 * recolorindo, não redesenhando: a geometria da marca é dela, o matiz é do
 * sistema.
 *
 * A altura é o que se pede, e a largura acompanha. Logotipo é objeto de
 * proporção fixa; deixar a largura livre é como se deforma marca.
 */
type Tom = 'azul' | 'branco';

const LOGOTIPO: Record<Tom, StaticImageData> = { azul: logotipoAzul, branco: logotipoBranco };
const MARCA: Record<Tom, StaticImageData> = { azul: marcaAzul, branco: marcaBranca };

function proporcional(fonte: StaticImageData, altura: number): number {
  return Math.round((fonte.width / fonte.height) * altura);
}

/** Marca por extenso. É o que aparece na moldura e nas telas de entrada. */
export function Logotipo({
  tom = 'azul',
  altura = 22,
  className,
}: {
  tom?: Tom;
  altura?: number;
  className?: string;
}) {
  const fonte = LOGOTIPO[tom];

  return (
    <Image
      src={fonte}
      alt="Marketize"
      height={altura}
      width={proporcional(fonte, altura)}
      priority
      className={className}
    />
  );
}

/**
 * Só o símbolo. Usado onde o nome já está dito por perto — senão a marca
 * aparece duas vezes na mesma tela, que é como logotipo vira papel de parede.
 */
export function Marca({
  tom = 'azul',
  altura = 32,
  className,
}: {
  tom?: Tom;
  altura?: number;
  className?: string;
}) {
  const fonte = MARCA[tom];

  return (
    <Image
      src={fonte}
      alt=""
      aria-hidden
      height={altura}
      width={proporcional(fonte, altura)}
      priority
      className={className}
    />
  );
}
