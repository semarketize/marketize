import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Botao, CabecalhoDePagina, Icone, Selo } from '@marketize/ui';
import { Pausar, Voltar } from '@marketize/ui/icones';
import { CAMPANHAS } from '@marketize/fixtures';
import { Detalhe } from './Detalhe';

export function generateStaticParams() {
  return CAMPANHAS.map((c) => ({ id: c.id }));
}

export default async function DetalheDaCampanha({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const campanha = CAMPANHAS.find((c) => c.id === id);

  // O §10 prevê 404 que nomeia o que não foi encontrado — o `not-found.tsx`
  // da raiz faz isso; aqui basta acioná-lo.
  if (campanha === undefined) notFound();

  return (
    <div className="flex flex-col gap-8">
      {/* Migalha, não seta solta: dizer *para onde* volta é o que a seta sozinha não faz. */}
      <Link
        href="/campanhas"
        className="inline-flex w-fit items-center gap-2 text-apoio text-muted transition-colors duration-(--movimento-rapido) ease-out hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal-600"
      >
        <Icone de={Voltar} tamanho="acao" />
        Todas as campanhas
      </Link>

      <CabecalhoDePagina
        titulo={campanha.nome}
        descricao={`${campanha.gasto} gastos de ${campanha.verba} · anúncios ${campanha.plataforma}`}
        acao={
          campanha.estado === 'ativa' ? (
            <Botao>
              <Icone de={Pausar} tamanho="acao" />
              Pausar campanha
            </Botao>
          ) : undefined
        }
      />

      <div className="flex flex-wrap items-center gap-3">
        {campanha.estado === 'ativa' ? (
          <Selo tom="aprovado">No ar</Selo>
        ) : campanha.estado === 'pausada' ? (
          <Selo tom="neutro">Pausada</Selo>
        ) : (
          <Selo tom="pendente">Em revisão</Selo>
        )}

        {campanha.criadaPorAgente ? <Selo tom="automatico">Criada pelo agente</Selo> : null}
      </div>

      <Detalhe campanha={campanha} />
    </div>
  );
}
