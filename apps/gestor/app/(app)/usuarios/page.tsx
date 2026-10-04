import Link from 'next/link';
import {
  Alerta,
  AreaCarregando,
  Avatar,
  Botao,
  CabecalhoDePagina,
  Esqueleto,
  Icone,
  NadaPendente,
  Selo,
  Tabela,
  elo,
  type ColunaDeTabela,
} from '@marketize/ui';
import { Adicionar } from '@marketize/ui/icones';
import { operadores } from '../../_dados/operadores';
import { type Operador } from '@marketize/core/dominio';
import { lerEstado, type PropsDePagina } from '../../_dev/estado';

export const metadata = { title: 'Usuários · Gestor' };

const COLUNAS: Array<ColunaDeTabela<Operador>> = [
  {
    chave: 'pessoa',
    rotulo: 'Pessoa',
    celula: (operador) => (
      <span className="flex items-center gap-3">
        <Avatar nome={operador.nome} tamanho="sm" />
        <span className="min-w-0">
          <span className="block truncate font-medium text-ink">{operador.nome}</span>
          <span className="block truncate text-micro text-muted">{operador.email}</span>
        </span>
      </span>
    ),
  },
  {
    chave: 'papel',
    rotulo: 'Papel',
    celula: (o) =>
      o.papel === 'Administrador' ? (
        <Selo tom="automatico">Administrador</Selo>
      ) : (
        <Selo tom="neutro">Operador</Selo>
      ),
  },
  { chave: 'acesso', rotulo: 'Último acesso', secundaria: true, celula: (o) => o.ultimoAcesso },
];

export default async function Usuarios({ searchParams }: PropsDePagina) {
  const estado = lerEstado(await searchParams);

  if (estado === 'carregando') return <UsuariosCarregando />;
  if (estado === 'erro') return <UsuariosComErro />;

  const OPERADORES = await operadores();

  return (
    <div className="flex max-w-(--medida-largura-de-leitura) flex-col gap-10">
      <CabecalhoDePagina
        titulo="Usuários"
        descricao="Quem tem acesso ao painel de operação. Todo acesso a dado de cliente fica registrado na auditoria."
        acao={
          <Botao variante="primaria">
            <Icone de={Adicionar} tamanho="acao" />
            Convidar pessoa
          </Botao>
        }
      />

      <Tabela
        rotulo="Usuários do painel"
        colunas={COLUNAS}
        itens={estado === 'vazio' ? [] : OPERADORES}
        chaveDe={(o) => o.id}
        vazio={
          <NadaPendente
            titulo="Nenhum usuário além de você"
            descricao="Convide quem vai operar a fila. Cada pessoa recebe credencial própria — credencial compartilhada quebra a auditoria."
          />
        }
      />
    </div>
  );
}

function UsuariosCarregando() {
  return (
    <AreaCarregando rotulo="Carregando usuários">
      <div className="flex max-w-(--medida-largura-de-leitura) flex-col gap-8">
        <Esqueleto className="h-8 w-40" />
        {[0, 1, 2].map((i) => (
          <Esqueleto key={i} className="h-(--densidade-confortavel) w-full rounded-campo" />
        ))}
      </div>
    </AreaCarregando>
  );
}

function UsuariosComErro() {
  return (
    <div className="flex max-w-(--medida-largura-de-leitura) flex-col gap-6">
      <CabecalhoDePagina titulo="Usuários" />
      <Alerta tom="erro">Não consegui carregar a lista. Nenhum acesso foi alterado.</Alerta>
      <Link href="/" className={elo}>
        Voltar para a fila
      </Link>
    </div>
  );
}
