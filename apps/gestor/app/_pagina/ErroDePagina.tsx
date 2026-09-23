'use client';

import { useEffect } from 'react';
import { Alerta, Botao, CabecalhoDePagina, Icone } from '@marketize/ui';
import { Seguir } from '@marketize/ui/icones';

/**
 * A fronteira de erro do painel de operação.
 *
 * Espelha a do app cliente (`apps/cliente/app/_pagina/ErroDePagina.tsx`) — não
 * é reuso porque os dois apps têm builds independentes (ADR-0002) e o pacote
 * de UI não conhece rota.
 *
 * **Hoje só as rotas de `/cursos` a usam.** As outras seis do gestor não têm
 * fronteira de erro nenhuma, e caem na tela genérica do Next — dívida da Bloco
 * F, registrada aqui para não passar por esquecimento.
 *
 * O texto muda em relação ao cliente porque quem lê é outra pessoa: um
 * operador quer saber se a falha afetou algum cliente, e essa é a primeira
 * frase.
 */
export function ErroDePagina({
  titulo,
  children,
  erro,
  reset,
}: {
  titulo: string;
  children: React.ReactNode;
  erro: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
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

      {erro.digest !== undefined ? (
        <p className="text-apoio text-muted">
          Código para o registro do servidor:{' '}
          <span className="font-medium text-ink tabular-nums">{erro.digest}</span>
        </p>
      ) : null}
    </div>
  );
}
