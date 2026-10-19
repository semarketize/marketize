import Link from 'next/link';
import {
  Alerta,
  AreaCarregando,
  Avatar,
  CabecalhoDePagina,
  Esqueleto,
  Metrica,
  NadaPendente,
  Tabela,
  elo,
  type ColunaDeTabela,
} from '@marketize/ui';
import { contas, resumoDaCarteira } from '../../_dados/contas';
import { type Conta } from '@marketize/core/dominio';
import { SeloDaConta } from './estado-da-conta';
import { lerEstado, type PropsDePagina } from '../../_dev/estado';

export const metadata = { title: 'Contas · Gestor' };

/**
 * A identidade da conta ocupa a primeira coluna inteira — avatar, nome e
 * segmento juntos. Errar de conta é o risco operacional mais caro do produto
 * (ADR-0002), e nome sozinho numa célula estreita é exatamente como se erra.
 */
const COLUNAS: Array<ColunaDeTabela<Conta>> = [
  {
    chave: 'conta',
    rotulo: 'Conta',
    celula: (conta) => (
      <Link
        href={`/contas/${conta.id}`}
        className="group flex items-center gap-3 rounded-campo foco-visivel"
      >
        <Avatar nome={conta.nome} tamanho="sm" />
        <span className="min-w-0">
          <span className="block truncate font-medium text-ink group-hover:text-signal-700">
            {conta.nome}
          </span>
          <span className="block truncate text-micro text-muted">{conta.segmento}</span>
        </span>
      </Link>
    ),
  },
  { chave: 'cidade', rotulo: 'Cidade', secundaria: true, celula: (c) => c.cidade },
  { chave: 'estado', rotulo: 'Estado', celula: (c) => <SeloDaConta estado={c.estado} /> },
  { chave: 'verba', rotulo: 'Verba mensal', numerica: true, celula: (c) => c.verbaMensal },
  { chave: 'fee', rotulo: 'Fee', numerica: true, celula: (c) => c.feeAplicado },
];

export default async function Contas({ searchParams }: PropsDePagina) {
  const estado = lerEstado(await searchParams);

  if (estado === 'carregando') return <ContasCarregando />;
  if (estado === 'erro') return <ContasComErro />;

  // `ativas` passou a sair do resumo: "estado ativa" é jornada derivada, e
  // "com campanha no ar" é o que o cartão promete. Uma conta pode estar em
  // `ativa` com todas as campanhas pausadas.
  const [CONTAS, RESUMO] = await Promise.all([contas(), resumoDaCarteira()]);

  return (
    <div className="flex flex-col gap-10">
      <CabecalhoDePagina
        titulo="Contas"
        descricao="Todas as contas de cliente. Abrir uma conta grava na auditoria."
      />

      {estado !== 'vazio' ? (
        <section aria-label="Resumo da carteira" className="grade-de-cartoes">
          <Metrica rotulo="Contas" valor={String(RESUMO.contas)} apoio="na carteira" />
          <Metrica rotulo="Ativas" valor={String(RESUMO.ativas)} apoio="com campanha no ar" />
          {/*
            Os dois de dinheiro eram literais na página — `R$ 8.550,00` e
            `R$ 1.653,50`, com o apoio dizendo "setembro". Ficavam parados
            enquanto a tabela embaixo mudava.
          */}
          <Metrica rotulo="Verba sob gestão" valor={RESUMO.verbaSobGestao} apoio={RESUMO.mes} />
          <Metrica rotulo="Fee do mês" valor={RESUMO.feeDoCiclo} apoio={RESUMO.feeMedio} />
        </section>
      ) : null}

      <Tabela
        rotulo="Contas de cliente"
        colunas={COLUNAS}
        itens={estado === 'vazio' ? [] : CONTAS}
        chaveDe={(c) => c.id}
        vazio={
          <NadaPendente
            titulo="Nenhuma conta ainda"
            descricao="A primeira conta aparece aqui assim que alguém concluir o cadastro no app do cliente."
          />
        }
      />
    </div>
  );
}

function ContasCarregando() {
  return (
    <AreaCarregando rotulo="Carregando contas">
      <div className="flex flex-col gap-10">
        <Esqueleto className="h-8 w-40" />
        <div className="grade-de-cartoes">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="flex flex-col gap-2">
              <Esqueleto className="h-4 w-28" />
              <Esqueleto className="h-8 w-24" />
            </div>
          ))}
        </div>
        {/* A forma do resultado: linhas de tabela na altura confortável. */}
        {[0, 1, 2, 3, 4].map((i) => (
          <Esqueleto key={i} className="h-(--densidade-confortavel) w-full rounded-campo" />
        ))}
      </div>
    </AreaCarregando>
  );
}

function ContasComErro() {
  return (
    <div className="flex max-w-(--medida-largura-de-leitura) flex-col gap-6">
      <CabecalhoDePagina titulo="Contas" />
      <Alerta tom="erro">
        Não consegui carregar a carteira. Nenhuma conta foi alterada — isto afeta só a leitura.
      </Alerta>
      <Link href="/" className={elo}>
        Voltar para a fila
      </Link>
    </div>
  );
}
