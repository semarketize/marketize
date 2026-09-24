import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { Icone } from '@marketize/ui';
import { SairDaConta, Voltar } from '@marketize/ui/icones';
import { CONTAS } from '@marketize/fixtures';
import { SeloDaConta } from '../estado-da-conta';

/**
 * A casca do contexto de conta — fluxo-e-navegacao.md §5.3 e §9.
 *
 * **Read-through, nunca impersonação** (ADR-0007 §5). O operador vê os dados
 * do cliente identificado como ele mesmo; em nenhum momento o produto finge
 * ser o cliente. As quatro regras do §9 se dividem assim:
 *
 * 1. **Barra de contexto permanente**, aqui, com o nome por extenso e em
 *    texto — não só uma cor de fundo diferente. Quem entra numa conta por um
 *    link recebido no chat precisa saber de quem são os números antes de ler
 *    qualquer um deles.
 * 2. **Trocar de conta volta sempre para a visão geral** — o item "Contas" na
 *    migalha leva à lista, e de lá qualquer conta abre na raiz. Nunca na
 *    página equivalente da conta anterior.
 * 3. **Sair é explícito e nomeado.** "Sair da conta de {nome}", não um ícone
 *    de casa nem o logotipo. Saída implícita é como se sai sem perceber.
 * 4. O registro da sessão fica visível em `auditoria`, dentro do próprio
 *    contexto.
 *
 * A navegação global é substituída pela da conta na sidebar — isso acontece em
 * `Menu.tsx`, que detecta a rota. Aqui fica só o que é conteúdo.
 */
export default async function LayoutDaConta({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const conta = CONTAS.find((c) => c.id === id);

  if (conta === undefined) notFound();

  return (
    <div className="flex flex-col gap-8">
      {/*
        Migalha e barra de contexto são coisas diferentes e estão ambas aqui
        de propósito: a migalha responde "como volto", a barra responde "de
        quem é isto". Juntar as duas numa linha só faria a segunda pergunta
        parecer navegação, e ela é aviso.
      */}
      <Link
        href="/contas"
        className="inline-flex w-fit items-center gap-2 text-apoio text-muted transition-colors duration-(--movimento-rapido) ease-out hover:text-ink foco-visivel"
      >
        <Icone de={Voltar} tamanho="acao" />
        Contas
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-container border border-line bg-mist px-5 py-4">
        <p className="text-corpo text-ink">
          Você está vendo dados de{' '}
          <strong className="font-medium">{conta.nome}</strong>.{' '}
          <span className="text-muted">Tudo que você abrir aqui fica registrado na auditoria.</span>
        </p>

        <div className="flex items-center gap-3">
          {/* O estado da conta viaja com a barra: uma conta bloqueada muda o
              que faz sentido fazer em todas as sete telas, e descobrir isso
              só ao tentar agir é tarde. */}
          {conta.estado !== 'ativa' ? <SeloDaConta estado={conta.estado} /> : null}

          <Link
            href="/contas"
            className="inline-flex items-center gap-2 rounded-controle border border-line-strong bg-paper px-3 py-1.5 text-apoio font-medium text-ink transition-colors duration-(--movimento-rapido) ease-out hover:bg-mist foco-visivel"
          >
            <Icone de={SairDaConta} tamanho="acao" />
            Sair da conta de {conta.nome}
          </Link>
        </div>
      </div>

      {children}
    </div>
  );
}
