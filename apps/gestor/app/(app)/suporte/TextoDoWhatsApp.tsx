import { Fragment, type ReactNode } from 'react';

/**
 * O texto como o WhatsApp mostra: `*negrito*`, `_itálico_` e `~riscado~`.
 *
 * Sem isto o operador lê "Digite o *CPF* do titular" com os asteriscos crus —
 * e o agente, a Ana e os robôs de atendimento escrevem assim o tempo todo.
 *
 * **Só as três marcas, e só dentro de uma linha**, como o WhatsApp faz. Não é
 * Markdown: um asterisco solto ("2 * 3") continua asterisco.
 *
 * Sem `'use client'` e sem `server-only`: a lista (servidor) usa `semMarcas` e
 * a conversa (cliente) usa o componente.
 */

const MARCA = /([*_~])(?=\S)([^\n]*?\S)\1/g;

const ELEMENTO: Record<string, (filho: ReactNode, chave: number) => ReactNode> = {
  '*': (filho, chave) => <strong key={chave}>{filho}</strong>,
  _: (filho, chave) => <em key={chave}>{filho}</em>,
  '~': (filho, chave) => <s key={chave}>{filho}</s>,
};

export function TextoDoWhatsApp({ texto }: { texto: string }) {
  const pedacos: ReactNode[] = [];
  let desde = 0;
  let chave = 0;
  for (const achado of texto.matchAll(MARCA)) {
    const [inteiro, marca, dentro] = achado;
    const onde = achado.index;
    if (onde > desde) pedacos.push(<Fragment key={chave++}>{texto.slice(desde, onde)}</Fragment>);
    const criar = ELEMENTO[marca ?? ''];
    pedacos.push(criar === undefined ? inteiro : criar(dentro, chave++));
    desde = onde + inteiro.length;
  }
  if (desde < texto.length) pedacos.push(<Fragment key={chave++}>{texto.slice(desde)}</Fragment>);
  return <>{pedacos}</>;
}

/** O texto sem as marcas, para a prévia de uma linha na lista. */
export function semMarcas(texto: string): string {
  return texto.replace(MARCA, '$2');
}
