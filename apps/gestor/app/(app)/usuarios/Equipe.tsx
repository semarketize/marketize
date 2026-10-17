'use client';

import { useState } from 'react';
import {
  Alerta,
  AreaDeTexto,
  Avatar,
  Botao,
  Campo,
  Card,
  Icone,
  Modal,
  Selo,
  Seletor,
  cn,
  useAvisos,
} from '@marketize/ui';
import { Adicionar, Copiar, Prazo, Seguranca } from '@marketize/ui/icones';
import type { PessoaDaEquipe } from '../../_dados/operadores';
import { alternarAcesso, convidarPessoa } from './acoes';

/**
 * A equipe do painel, com as duas ações que faltavam.
 *
 * **Componente de cliente porque o motivo é digitado.** A página continua de
 * servidor e busca os dados; só isto desce para o navegador — mesmo arranjo do
 * cartão da fila.
 *
 * As duas ações exigem `admin`, e a tela **mostra isso antes do clique**: quem
 * não é admin vê os controles desabilitados com o porquê, em vez de descobrir
 * na recusa. A guarda de verdade continua no motor e no banco; isto é cortesia.
 */
export function Equipe({
  pessoas,
  ehAdmin,
  euSou,
  admins,
}: {
  pessoas: PessoaDaEquipe[];
  ehAdmin: boolean;
  /** O id de quem está olhando, para a tela dizer "você" e não oferecer o próprio bloqueio. */
  euSou: string;
  /** Quantos admins ativos existem. Com um só, bloquear admin não é oferecido. */
  admins: number;
}) {
  const [convidando, setConvidando] = useState(false);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-apoio text-muted">
          {pessoas.length === 1 ? '1 pessoa com acesso' : `${pessoas.length} pessoas com acesso`}
        </p>

        <Botao
          variante="primaria"
          disabled={!ehAdmin}
          onClick={() => {
            setConvidando(true);
          }}
        >
          <Icone de={Adicionar} tamanho="acao" />
          Convidar pessoa
        </Botao>
      </div>

      {!ehAdmin ? (
        <Alerta tom="informacao">
          Dar e tirar acesso ao painel é de administrador. Você continua vendo quem tem acesso —
          esconder a lista não protegeria nada e tiraria de você a resposta de &ldquo;quem mais
          enxerga esta conta?&rdquo;.
        </Alerta>
      ) : null}

      <div className="flex flex-col gap-4">
        {pessoas.map((pessoa) => (
          <LinhaDaPessoa
            key={pessoa.id}
            pessoa={pessoa}
            ehAdmin={ehAdmin}
            souEu={pessoa.id === euSou}
            ultimoAdmin={pessoa.papel === 'admin' && admins <= 1}
          />
        ))}
      </div>

      {convidando ? (
        <ModalDeConvite
          aoFechar={() => {
            setConvidando(false);
          }}
        />
      ) : null}
    </div>
  );
}

function LinhaDaPessoa({
  pessoa,
  ehAdmin,
  souEu,
  ultimoAdmin,
}: {
  pessoa: PessoaDaEquipe;
  ehAdmin: boolean;
  souEu: boolean;
  ultimoAdmin: boolean;
}) {
  const [motivo, setMotivo] = useState('');
  const [abrindo, setAbrindo] = useState(false);
  const [trabalhando, setTrabalhando] = useState(false);
  const avisar = useAvisos();

  // Três razões para não oferecer o controle, e cada uma diz a sua.
  const porQueNao = !ehAdmin
    ? 'Só administrador mexe em acesso.'
    : souEu
      ? 'Ninguém tira o próprio acesso — é assim que a equipe fica sem quem desbloqueie.'
      : ultimoAdmin && !pessoa.bloqueado
        ? 'É o último administrador ativo. Promova outra pessoa antes.'
        : undefined;

  async function alternar() {
    setTrabalhando(true);
    try {
      const r = await alternarAcesso({
        userId: pessoa.id,
        bloquear: !pessoa.bloqueado,
        motivo,
      });
      if (r.tipo === 'feito') {
        avisar({
          tom: 'sucesso',
          mensagem: pessoa.bloqueado ? 'Acesso devolvido' : 'Acesso retirado',
          detalhe: 'Ficou registrado na auditoria, com o seu nome e o motivo.',
        });
        setMotivo('');
        setAbrindo(false);
        return;
      }
      avisar({ tom: 'atencao', mensagem: 'Não deu', detalhe: EXPLICACAO[r.tipo] ?? '' });
    } finally {
      setTrabalhando(false);
    }
  }

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <Avatar nome={pessoa.nome} tamanho="sm" />
        <div className="min-w-0">
          <p className="truncate text-corpo font-medium text-ink">
            {pessoa.nome}
            {souEu ? <span className="ml-2 text-micro text-muted">você</span> : null}
          </p>
          <p className="truncate text-micro text-muted">{pessoa.email}</p>
        </div>

        <div className="ml-auto flex flex-wrap items-center gap-2">
          {pessoa.papel === 'admin' ? (
            <Selo tom="automatico">Administrador</Selo>
          ) : (
            <Selo tom="neutro">Operador</Selo>
          )}
          {pessoa.bloqueado ? <Selo tom="rejeitado">Sem acesso</Selo> : null}
          {/*
            O estado que a tela precisa gritar: senha de provisionamento ainda
            valendo é senha que alguém mandou por mensagem e que continua
            abrindo o painel.
          */}
          {pessoa.senhaPorTrocar && !pessoa.bloqueado ? (
            <Selo tom="pendente">Senha inicial ainda valendo</Selo>
          ) : null}
          {pessoa.travadaAte !== undefined ? <Selo tom="pendente">Travada por erro</Selo> : null}
        </div>
      </div>

      <p className="inline-flex items-center gap-1.5 text-micro text-muted tabular-nums">
        <Icone de={Prazo} tamanho="inline" />
        {pessoa.ultimoAcesso === undefined
          ? 'Nunca entrou no painel'
          : `Último acesso em ${quando(pessoa.ultimoAcesso)}`}
      </p>

      {porQueNao !== undefined ? (
        <p className="text-apoio text-muted">{porQueNao}</p>
      ) : !abrindo ? (
        <div>
          <Botao
            variante={pessoa.bloqueado ? 'secundaria' : 'perigo'}
            onClick={() => {
              setAbrindo(true);
            }}
          >
            {pessoa.bloqueado ? 'Devolver o acesso' : 'Tirar o acesso'}
          </Botao>
        </div>
      ) : (
        <div className="flex flex-col gap-3 rounded-campo bg-mist px-4 py-3">
          <AreaDeTexto
            rotulo={pessoa.bloqueado ? 'Por que está devolvendo' : 'Por que está tirando'}
            apoio="Vai para a auditoria junto com o seu nome."
            required
            rows={2}
            value={motivo}
            onChange={(e) => {
              setMotivo(e.target.value);
            }}
            placeholder={
              pessoa.bloqueado ? 'Voltou da licença hoje.' : 'Saiu da empresa no dia 20.'
            }
          />
          <div className="flex flex-wrap items-center gap-3">
            <Botao
              variante={pessoa.bloqueado ? 'primaria' : 'perigo'}
              carregando={trabalhando}
              disabled={motivo.trim() === ''}
              onClick={() => void alternar()}
            >
              {pessoa.bloqueado
                ? `Devolver o acesso de ${pessoa.nome}`
                : `Tirar o acesso de ${pessoa.nome}`}
            </Botao>
            <Botao
              variante="secundaria"
              onClick={() => {
                setAbrindo(false);
                setMotivo('');
              }}
            >
              Cancelar
            </Botao>
          </div>
        </div>
      )}
    </Card>
  );
}

const EXPLICACAO: Record<string, string> = {
  nao_pode_a_si: 'Ninguém tira o próprio acesso.',
  ultimo_admin: 'É o último administrador ativo. Promova outra pessoa antes.',
  nao_encontrado: 'Essa pessoa não está mais na equipe.',
};

function ModalDeConvite({ aoFechar }: { aoFechar: () => void }) {
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [papel, setPapel] = useState<'operador' | 'admin'>('operador');
  const [motivo, setMotivo] = useState('');
  const [trabalhando, setTrabalhando] = useState(false);
  const [senha, setSenha] = useState<string | undefined>(undefined);
  const avisar = useAvisos();

  const faltaAlgo = nome.trim() === '' || email.trim() === '' || motivo.trim() === '';

  async function convidar() {
    setTrabalhando(true);
    try {
      const r = await convidarPessoa({ nome, email, papel, motivo });
      if (r.tipo === 'convidado') {
        setSenha(r.senhaInicial);
        return;
      }
      avisar({
        tom: 'atencao',
        mensagem: 'Não deu para convidar',
        detalhe: r.tipo === 'recusada' ? r.porque : (RECUSA_DO_CONVITE[r.tipo] ?? ''),
      });
    } finally {
      setTrabalhando(false);
    }
  }

  /*
    **A senha aparece uma vez, e a tela diz isso antes de mostrar.** Ela não
    está gravada em claro em lugar nenhum e não foi para a auditoria. Fechar
    sem copiar significa convidar de novo.
  */
  if (senha !== undefined) {
    return (
      <Modal
        aberto
        titulo={`${nome} tem acesso ao painel`}
        aoFechar={aoFechar}
        fecharNoBackdrop={false}
        acoes={<Botao onClick={aoFechar}>Já copiei</Botao>}
      >
        <div className="flex flex-col gap-4">
          <Alerta tom="atencao">
            Esta senha aparece <strong>uma vez</strong>. Ela não ficou gravada em lugar nenhum e não
            está na auditoria — se fechar sem copiar, convide de novo.
          </Alerta>

          <div className="flex items-center gap-3 rounded-campo border border-line-strong bg-mist px-4 py-3">
            <code className="min-w-0 flex-1 break-all text-corpo text-ink tabular-nums">
              {senha}
            </code>
            <Botao
              variante="secundaria"
              onClick={() => {
                void navigator.clipboard.writeText(senha).then(
                  () => {
                    avisar({ tom: 'sucesso', mensagem: 'Copiada' });
                  },
                  () => {
                    avisar({ tom: 'atencao', mensagem: 'Copie à mão' });
                  },
                );
              }}
            >
              <Icone de={Copiar} tamanho="acao" />
              Copiar
            </Botao>
          </div>

          <p className="text-apoio text-muted">
            Mande por um canal que só {nome.split(' ')[0]} abre. No primeiro acesso o painel exige a
            troca, e a partir daí esta senha deixa de valer.
          </p>
        </div>
      </Modal>
    );
  }

  return (
    <Modal
      aberto
      titulo="Convidar pessoa para o painel"
      aoFechar={aoFechar}
      // Há um formulário preenchido aqui: fechar sem perguntar perderia o que
      // a pessoa escreveu.
      fecharNoBackdrop={false}
      acoes={
        <>
          <Botao variante="secundaria" onClick={aoFechar}>
            Cancelar
          </Botao>
          <Botao
            variante="primaria"
            carregando={trabalhando}
            disabled={faltaAlgo}
            onClick={() => void convidar()}
          >
            Convidar
          </Botao>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Campo
          rotulo="Nome"
          required
          value={nome}
          onChange={(e) => {
            setNome(e.target.value);
          }}
          placeholder="Bruno Lima"
        />
        <Campo
          rotulo="E-mail"
          type="email"
          required
          apoio="Precisa ser diferente do e-mail de qualquer cliente — as duas superfícies são separadas."
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
          }}
          placeholder="bruno@semarketize.com"
        />
        <Seletor
          rotulo="Papel"
          apoio="Administrador mexe em dinheiro, em acesso e no interruptor geral. Operador atende a fila."
          value={papel}
          onChange={(e) => {
            setPapel(e.target.value === 'admin' ? 'admin' : 'operador');
          }}
          opcoes={[
            { valor: 'operador', rotulo: 'Operador' },
            { valor: 'admin', rotulo: 'Administrador' },
          ]}
        />
        <AreaDeTexto
          rotulo="Por que esta pessoa precisa de acesso"
          apoio="Vai para a auditoria junto com o seu nome."
          required
          rows={2}
          value={motivo}
          onChange={(e) => {
            setMotivo(e.target.value);
          }}
          placeholder="Entrou para o time de operação hoje."
        />

        <p className={cn('inline-flex items-start gap-2 text-apoio text-muted')}>
          <Icone de={Seguranca} tamanho="inline" className="mt-0.5 shrink-0" />
          <span>
            A senha inicial é sorteada aqui e mostrada uma vez. Credencial compartilhada quebra a
            auditoria — cada pessoa entra com a dela.
          </span>
        </p>
      </div>
    </Modal>
  );
}

const RECUSA_DO_CONVITE: Record<string, string> = {
  email_de_cliente:
    'Esse e-mail já é de um cliente. Promover cliente a operador misturaria as duas superfícies — use outro.',
  ja_existe: 'Essa pessoa já tem acesso ao painel.',
};

function quando(iso: string): string {
  return new Date(iso).toLocaleString('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
