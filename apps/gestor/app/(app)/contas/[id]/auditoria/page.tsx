import Link from 'next/link';
import {
  Alerta,
  CabecalhoDePagina,
  NadaPendente,
  SecaoDePagina,
  Selo,
  Tabela,
  elo,
  type ColunaDeTabela,
} from '@marketize/ui';
import type { EntradaDeAuditoria } from '@marketize/core/dominio';
import { carregarConta } from '../dados';
import { auditoriaDaConta } from '../../../../_dados/auditoria';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { conta } = await carregarConta(params);
  return { title: `Auditoria · ${conta.nome} · Gestor` };
}

/**
 * Quem da **equipe** tocou nesta conta — fluxo-e-navegacao.md §3 e §9, regra 4.
 *
 * O §9 é explícito: "o `audit_log` da sessão é visível ao próprio operador
 * dentro do contexto". Não é uma tela de administrador vigiando os outros; é
 * o operador podendo ver o próprio rastro. Esconder isso dele produziria a
 * sensação de vigilância opaca, que é o oposto do que um registro de acesso
 * deveria construir.
 */
const COLUNAS: Array<ColunaDeTabela<EntradaDeAuditoria>> = [
  {
    chave: 'quando',
    rotulo: 'Quando',
    celula: (e) => <span className="tabular-nums">{e.quando}</span>,
  },
  {
    chave: 'operador',
    // "Quem", e não "Operador": a trilha de uma conta traz também o que o
    // **cliente** fez nela e o que o sistema fez sozinho. Rotular a coluna de
    // operador fazia a tela afirmar que o dono do negócio era da equipe.
    rotulo: 'Quem',
    celula: (e) => (
      <span className="inline-flex items-center gap-2">
        {e.operador}
        {e.papel === 'cliente' ? <Selo tom="pendente">Cliente</Selo> : null}
        {e.papel === 'admin' ? <Selo tom="automatico">Admin</Selo> : null}
      </span>
    ),
  },
  { chave: 'acao', rotulo: 'Ação', celula: (e) => e.acao },
  { chave: 'alvo', rotulo: 'Alvo', secundaria: true, celula: (e) => e.alvo },
];

export default async function AuditoriaDaConta({ params }: { params: Promise<{ id: string }> }) {
  const { conta } = await carregarConta(params);
  const auditoria = await auditoriaDaConta(conta.id);

  return (
    <div className="flex flex-col gap-10">
      <CabecalhoDePagina
        titulo="Auditoria"
        descricao={`Quem tocou nos dados de ${conta.nome}, com autor e horário.`}
        acao={
          <Link href="/auditoria" className={elo}>
            Ver a auditoria completa
          </Link>
        }
      />

      <Alerta tom="informacao">
        Abrir qualquer aba desta conta gera um registro aqui — inclusive esta. É o invariante do
        projeto: todo acesso de operador a dado de cliente grava em <code>audit_log</code>.
      </Alerta>

      <SecaoDePagina titulo="Registros">
        <Tabela
          rotulo={`Auditoria de ${conta.nome}`}
          colunas={COLUNAS}
          itens={auditoria}
          chaveDe={(e) => e.id}
          vazio={
            <NadaPendente
              titulo="Nenhum acesso registrado"
              descricao="Ninguém da equipe abriu os dados desta conta ainda."
            />
          }
        />
      </SecaoDePagina>
    </div>
  );
}
