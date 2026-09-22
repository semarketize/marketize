'use client';

import { useEffect } from 'react';
import { Alerta, Botao, CabecalhoDePagina, Icone } from '@marketize/ui';
import { Seguir } from '@marketize/ui/icones';

/**
 * A fronteira de erro que faltava no app inteiro.
 *
 * **O que ela pega que os estados de página não pegam.** Cada tela já trata o
 * erro *que ela espera* — a busca de métricas que falhou, a conexão que caiu.
 * Isto é para o que ninguém esperava: uma exceção em tempo de execução dentro
 * do componente. Sem um `error.tsx`, o Next mostra a tela de erro genérica
 * dele, em inglês, sem moldura e sem caminho de volta.
 *
 * **Por que não pede desculpa.** O §4 é direto: "erro é direção". A pessoa
 * precisa saber o que aconteceu, o que continua garantido e qual é o próximo
 * movimento. "Desculpe, algo deu errado" não responde nenhuma das três.
 *
 * **`reset` antes de recarregar a página.** Ele remonta só o segmento que
 * quebrou, preservando o resto da árvore e a posição de rolagem. Recarregar a
 * página inteira é o martelo, e custa à pessoa tudo que estava na tela.
 */
export function ErroDePagina({
  titulo,
  children,
  erro,
  reset,
}: {
  /** O nome da tela que quebrou. Erro sem lugar é erro sem direção. */
  titulo: string;
  /** O que continua garantido, apesar da falha. */
  children: React.ReactNode;
  erro: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Sem backend ainda não há para onde mandar. O `console.error` é o mínimo
    // que faz o erro existir em algum lugar — hoje no navegador de quem
    // desenvolve, e o dia em que houver observabilidade, esta é a linha que
    // vira a chamada de verdade.
    console.error(erro);
  }, [erro]);

  return (
    <div className="flex max-w-(--medida-largura-de-leitura) flex-col gap-6">
      <CabecalhoDePagina titulo={titulo} />

      <Alerta tom="erro">{children}</Alerta>

      <div className="flex flex-wrap items-center gap-4">
        <Botao variante="primaria" onClick={reset}>
          <Icone de={Seguir} tamanho="acao" />
          Tentar de novo
        </Botao>
      </div>

      {/*
        O `digest` é o identificador que o Next gera para casar este erro com o
        registro do servidor. Só aparece quando existe, e serve para a pessoa
        colar no pedido de ajuda — é a diferença entre "deu erro" e um chamado
        que a equipe consegue rastrear.
      */}
      {erro.digest !== undefined ? (
        <p className="text-apoio text-muted">
          Se precisar falar com a equipe, mencione este código:{' '}
          <span className="font-medium text-ink tabular-nums">{erro.digest}</span>
        </p>
      ) : null}
    </div>
  );
}
