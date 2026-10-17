import Link from 'next/link';
import { Alerta, CabecalhoDePagina, NadaPendente, elo } from '@marketize/ui';
import { pessoasDaEquipe, quantosAdmins } from '../../_dados/operadores';
import { operadorDaSessao } from '../../_dados/excecoes';
import { Equipe } from './Equipe';

export const metadata = { title: 'Usuários · Gestor' };

/**
 * Quem tem acesso ao painel — e as duas ações que faltavam.
 *
 * **A lista não é filtrada por papel.** Um operador comum vê quem mais enxerga
 * a conta dos clientes, e isso é deliberado: esconder a lista não protegeria
 * nada — quem tem acesso já lê `audit_log` e descobre lá — e tiraria da pessoa
 * a resposta de "quem mais vê isto?". O que o papel decide é poder **mexer**.
 *
 * Sem alternador de estado: vazio, carregando e erro são os reais. A lista
 * nunca vem vazia de verdade — quem abre esta tela está nela —, e por isso o
 * vazio aqui significa sessão caída, não equipe sem gente.
 */
export default async function Usuarios() {
  const [pessoas, admins, operador] = await Promise.all([
    pessoasDaEquipe(),
    quantosAdmins(),
    operadorDaSessao(),
  ]);

  if (operador === undefined || pessoas.length === 0) return <SessaoCaiu />;

  return (
    <div className="flex max-w-(--medida-largura-de-leitura) flex-col gap-10">
      <CabecalhoDePagina
        titulo="Usuários"
        descricao="Quem tem acesso ao painel de operação. Todo acesso a dado de cliente fica registrado na auditoria — inclusive esta leitura."
      />

      <Equipe
        pessoas={pessoas}
        ehAdmin={operador.papel === 'admin'}
        euSou={operador.id}
        admins={admins}
      />
    </div>
  );
}

function SessaoCaiu() {
  return (
    <div className="flex max-w-(--medida-largura-de-leitura) flex-col gap-6">
      <CabecalhoDePagina titulo="Usuários" />
      {/*
        Lista vazia aqui não é "equipe sem gente" — quem abriu a tela está
        nela. É sessão que caiu entre o portão do layout e esta consulta.
      */}
      <Alerta tom="erro">
        Não consegui ler a lista. Nenhum acesso foi alterado — se a sua sessão caiu, entre de novo.
      </Alerta>
      <NadaPendente
        titulo="Nada para mostrar"
        descricao="Se isto continuar depois de entrar de novo, o painel não está alcançando o banco."
      />
      <Link href="/" className={elo}>
        Voltar para a supervisão
      </Link>
    </div>
  );
}
