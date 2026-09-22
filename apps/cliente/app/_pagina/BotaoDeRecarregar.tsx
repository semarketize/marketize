'use client';

import { Botao, Icone } from '@marketize/ui';
import { Seguir } from '@marketize/ui/icones';

/**
 * O "Tentar de novo" das telas de erro que **não** são fronteira de erro.
 *
 * Existe uma diferença que vale marcar: o `error.tsx` recebe `reset()` do
 * próprio Next e remonta só o segmento que quebrou, preservando o resto da
 * árvore e a posição de rolagem. Estas telas aqui são outra coisa — são o
 * estado de erro que a página desenha quando a busca de dados falha, e nelas
 * não há `reset` nenhum para chamar: a única saída honesta é refazer o
 * pedido ao servidor.
 *
 * Eram botões sem `onClick`. Um botão de "tentar de novo" que não tenta é
 * pior que nenhum: a pessoa clica, nada muda, e conclui que o problema é
 * permanente.
 */
export function BotaoDeRecarregar({ children = 'Tentar de novo' }: { children?: string }) {
  return (
    <Botao variante="primaria" onClick={() => window.location.reload()}>
      <Icone de={Seguir} tamanho="acao" />
      {children}
    </Botao>
  );
}
