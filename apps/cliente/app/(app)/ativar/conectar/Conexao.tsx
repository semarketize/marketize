'use client';

import { useActionState, useEffect, useState, useTransition } from 'react';
import Link from 'next/link';
import {
  Alerta,
  Botao,
  Confirmacao,
  GrupoDeOpcoes,
  Icone,
  aparenciaDeBotao,
  elo,
} from '@marketize/ui';
import {
  Conexao as IconeDeConexao,
  Gerenciagram,
  LinkExterno,
  Seguranca,
} from '@marketize/ui/icones';
import { BotaoDeAjuda } from '../../_componentes/PedirAjuda';
import { desconectarDaMeta, escolherAtivos, type EstadoDaEscolha } from './acoes';

/** O que o retorno da Meta (`/conectar/meta/retorno`) devolve na URL. */
export type Resultado =
  | 'sucesso'
  | 'escolher'
  | 'sem_permissao'
  | 'sem_conta'
  | 'sem_pagina'
  | 'recusado'
  | 'falhou'
  | 'indisponivel'
  | 'desconectado';

type Desfecho = 'inicio' | 'revogada' | Resultado;

/**
 * Os cinco desfechos nomeados do ADR-0003 §8, exigidos pelo §7.
 *
 * "Nenhum cai em erro genérico." Cada saída diz o que aconteceu e qual é o
 * próximo movimento — porque "algo deu errado" numa tela de conexão OAuth é
 * onde a pessoa desiste e liga para a concorrência.
 *
 * O escape humano aparece **a partir da segunda falha** (§7, quarto ataque).
 * Antes disso ele seria ruído; depois disso, insistir sozinho é o que faz a
 * pessoa abandonar.
 */
const DESFECHOS: Record<
  'sem_permissao' | 'sem_conta' | 'recusado' | 'falhou',
  { titulo: string; corpo: string; acao: string }
> = {
  sem_permissao: {
    titulo: 'Faltou uma permissão',
    corpo:
      'Você entrou, mas a Meta não liberou o acesso à conta de anúncios. Costuma ser porque a caixa de permissões apareceu desmarcada — é preciso marcar todas para a gente conseguir ler os resultados.',
    acao: 'Tentar de novo marcando tudo',
  },
  sem_conta: {
    titulo: 'Esse perfil não tem conta de anúncios',
    corpo:
      'O perfil que você usou não administra nenhuma conta de anúncios. Se você tem uma página do negócio, costuma ser o perfil que a administra. Podemos também criar uma conta nova no seu nome.',
    acao: 'Entrar com outro perfil',
  },
  recusado: {
    titulo: 'A conexão foi cancelada',
    corpo:
      'A janela da Meta foi fechada antes de terminar. Nada foi alterado na sua conta e nenhum dado foi lido.',
    acao: 'Abrir a Meta de novo',
  },
  falhou: {
    titulo: 'A Meta não respondeu como esperado',
    corpo:
      'A conexão não terminou do nosso lado. Nada foi alterado na sua conta. Tentar de novo costuma resolver; se repetir, a equipe faz junto com você.',
    acao: 'Tentar de novo',
  },
};

/** Quantas vezes a conexão falhou neste navegador — o escape humano aparece na segunda. */
const CHAVE_DAS_TENTATIVAS = 'marketize:tentativas-de-conexao';

function lerTentativas(): number {
  try {
    return Number(window.sessionStorage.getItem(CHAVE_DAS_TENTATIVAS) ?? '0');
  } catch {
    return 0;
  }
}

function gravarTentativas(valor: number): void {
  try {
    window.sessionStorage.setItem(CHAVE_DAS_TENTATIVAS, String(valor));
  } catch {
    // Sem armazenamento, o escape só aparece mais tarde. Nada quebra.
  }
}

type Opcao = { id: string; nome: string };

export function Conexao({
  resultado,
  disponivel,
  revogada,
  campanhasPausadas,
  conectada,
  contas,
  paginas,
}: {
  resultado: Resultado | undefined;
  /** O servidor tem as chaves do app de login e a dos tokens. */
  disponivel: boolean;
  /** A Meta não reconhece mais o nosso token: a pessoa nos removeu lá. */
  revogada: boolean;
  /** Quantas campanhas o "desconectar" acabou de pausar. */
  campanhasPausadas: number;
  /** O que já está escolhido, quando está. */
  conectada: { conta: string; pagina: string; instagram: string } | undefined;
  contas: Opcao[];
  paginas: (Opcao & { instagram: string })[];
}) {
  // `revogada` ganha de tudo menos do desfecho de desconectar: a conexão que a
  // Meta não reconhece mais não é "escolher a conta" nem "conectada", e um
  // `?resultado=sucesso` que ficou na barra de endereço não pode ressuscitá-la.
  const desfecho: Desfecho =
    resultado === 'desconectado'
      ? 'desconectado'
      : revogada
        ? 'revogada'
        : (resultado ??
          (conectada !== undefined ? 'sucesso' : contas.length > 0 ? 'escolher' : 'inicio'));
  const [tentativas, setTentativas] = useState(0);

  const falha =
    desfecho === 'sem_permissao' ||
    desfecho === 'sem_conta' ||
    desfecho === 'recusado' ||
    desfecho === 'falhou';

  const semConexaoViva =
    desfecho === 'inicio' ||
    desfecho === 'desconectado' ||
    (desfecho === 'sucesso' && conectada === undefined);
  const mostrarEscape = tentativas >= 2;

  // `sem_pagina` não conta tentativa: a conexão deu certo. Contá-la empurraria
  // para o escape humano quem não falhou em nada — e o escape existe para
  // quem tentou duas vezes e não conseguiu.
  useEffect(() => {
    if (desfecho === 'sucesso') gravarTentativas(0);
    const atual = lerTentativas() + (falha ? 1 : 0);
    if (falha) gravarTentativas(atual);
    setTentativas(atual);
  }, [desfecho, falha]);

  if (!disponivel) {
    return (
      <Alerta tom="atencao">
        A conexão com a Meta ainda não está ligada por aqui. A equipe está terminando a configuração
        — se quiser, fale com o agente no WhatsApp que ele te avisa quando estiver pronta.
      </Alerta>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {desfecho === 'sucesso' && conectada !== undefined ? (
        <Alerta tom="informacao">
          Conta conectada: <strong className="font-medium">{conectada.conta}</strong>, com a Página{' '}
          <strong className="font-medium">{conectada.pagina}</strong> e o Instagram{' '}
          <strong className="font-medium">@{conectada.instagram}</strong>. Agora é só pedir a
          campanha ao agente no WhatsApp. Você pode revogar o acesso quando quiser, direto na Meta
          ou em{' '}
          <Link href="/configuracoes/conta-de-anuncios" className={elo}>
            Meu negócio
          </Link>
          .
        </Alerta>
      ) : null}

      {desfecho === 'desconectado' ? (
        <Alerta tom="atencao">
          Pronto: a Marketize não tem mais acesso à sua conta de anúncios.{' '}
          {campanhasPausadas > 0
            ? `${String(campanhasPausadas)} ${campanhasPausadas === 1 ? 'campanha foi pausada' : 'campanhas foram pausadas'} antes de desconectar, e continua na sua conta — nada foi apagado.`
            : 'Nada foi apagado: o que estava na sua conta de anúncios continua lá.'}{' '}
          Para voltar a anunciar com a gente, é só conectar de novo.
        </Alerta>
      ) : null}

      {/*
        O estado que faltava, e que fazia a tela mentir: a pessoa removeu a
        Marketize na Meta (ou a autorização venceu), e aqui a linha do banco
        continuava — então a tela dizia "conectada" para uma conexão que não
        existia mais. Agora a validade é conferida com a Meta a cada visita.
      */}
      {desfecho === 'revogada' ? (
        <div className="rounded-container border border-line bg-paper p-6">
          <h2 className="text-titulo-de-card font-medium text-ink">
            O acesso à sua conta de anúncios foi removido
          </h2>
          <p className="mt-2 max-w-[62ch] text-corpo text-muted">
            A Meta não reconhece mais a nossa autorização — ou você nos removeu da sua lista de
            aplicativos, ou ela venceu. Enquanto estiver assim, o agente não consegue ler resultados
            nem subir campanha. O que já está na sua conta de anúncios continua lá, intacto.
          </p>
          <div className="mt-5">
            <a href="/conectar/meta" className={aparenciaDeBotao({ variante: 'primaria' })}>
              Conectar com a Meta de novo
            </a>
          </div>
        </div>
      ) : null}

      {desfecho === 'escolher' ? <Escolha contas={contas} paginas={paginas} /> : null}

      {/*
        O quinto estado (ADR-0012). Ele não entra em `DESFECHOS` nem conta
        tentativa, e os dois são de propósito: **a conexão deu certo.** O que
        falta é uma Página, e a Meta exige `page_id` junto do `instagram_user_id`
        para montar o anúncio. Tentar de novo não produz Página nenhuma — tratar
        isto como falha ofereceria à pessoa exatamente o botão que não resolve.

        E ele aparece aqui, não na hora de subir a campanha, porque a ordem da
        descoberta é o problema: sem esta tela, a pessoa conecta, aprova o
        plano, **paga a taxa de gestão** e só então descobre que não sobe.
      */}
      {desfecho === 'sem_pagina' ? (
        <div className="flex flex-col gap-5 rounded-container border border-line bg-paper p-6">
          <div className="flex items-start gap-3">
            <Icone de={Gerenciagram} tamanho="destaque" className="mt-0.5 shrink-0 text-ink" />
            <div className="max-w-[62ch]">
              <h2 className="text-titulo-de-card font-medium text-ink">
                Seu Instagram conectou. Falta uma Página do Facebook
              </h2>
              <p className="mt-2 text-corpo text-muted">
                Leva cerca de dois minutos, é feito no Facebook com o mesmo login que você acabou de
                usar, e depois é só voltar aqui.
              </p>
            </div>
          </div>

          <Alerta tom="atencao">
            A Meta exige uma Página ligada ao perfil para veicular anúncios — mesmo os que só
            aparecem no Instagram. Ela pode ficar vazia, sem nenhuma publicação: serve para a Meta
            ter em nome de quem o anúncio é veiculado, não é uma segunda rede para você cuidar.
          </Alerta>

          <div className="flex flex-wrap items-center gap-4">
            <a
              href="https://www.facebook.com/pages/create"
              target="_blank"
              rel="noreferrer noopener"
              className={aparenciaDeBotao({ variante: 'primaria' })}
            >
              <Icone de={LinkExterno} tamanho="acao" />
              Criar a Página no Facebook
            </a>

            <a href="/conectar/meta" className={aparenciaDeBotao({ variante: 'secundaria' })}>
              Já criei, verificar de novo
            </a>

            <BotaoDeAjuda
              variante="fantasma"
              sobre="Instagram conectado, mas sem Página do Facebook"
              tipo="conexao"
            >
              Prefiro que a equipe faça
            </BotaoDeAjuda>
          </div>
        </div>
      ) : null}

      {falha ? (
        <div className="rounded-container border border-line bg-paper p-6">
          <h2 className="text-titulo-de-card font-medium text-ink">{DESFECHOS[desfecho].titulo}</h2>
          <p className="mt-2 max-w-[62ch] text-corpo text-muted">{DESFECHOS[desfecho].corpo}</p>

          <div className="mt-5 flex flex-wrap items-center gap-4">
            <a href="/conectar/meta" className={aparenciaDeBotao({ variante: 'primaria' })}>
              {DESFECHOS[desfecho].acao}
            </a>

            {desfecho === 'sem_conta' ? (
              <BotaoDeAjuda
                variante="secundaria"
                sobre="Conectar conta de anúncios — não tem conta Meta"
                tipo="conexao"
              >
                Criar conta no meu nome
              </BotaoDeAjuda>
            ) : null}
          </div>
        </div>
      ) : null}

      {/*
        O escape humano do §7. Só depois de duas tentativas: oferecer antes
        ensinaria que o caminho normal não funciona, e oferecer nunca faria a
        pessoa desistir em silêncio — que é o desfecho que o §7 existe para
        evitar.
      */}
      {mostrarEscape ? (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-container border border-signal-200 bg-signal-50 p-6">
          <div className="flex items-start gap-3">
            <Icone de={Seguranca} tamanho="destaque" className="mt-0.5 shrink-0 text-signal-600" />
            <div className="max-w-[52ch]">
              <p className="text-corpo font-medium text-ink">Deixa com a gente</p>
              <p className="mt-1 text-corpo text-ink">
                Duas tentativas já é o bastante para não ser você. Abrimos uma solicitação e alguém
                da equipe faz a conexão junto com você, por telefone ou WhatsApp.
              </p>
            </div>
          </div>

          <BotaoDeAjuda sobre="Conexão da conta de anúncios falhou duas vezes" tipo="conexao">
            Pedir que a equipe conecte
          </BotaoDeAjuda>
        </div>
      ) : null}

      {/*
        A regra é uma só: **o botão de conectar aparece sempre que não há
        conexão viva e nenhum cartão acima já ofereceu o gesto certo.**

        Escrita como lista de desfechos, ela esquecia um. Foi o que aconteceu
        com `desconectado`: a pessoa desconectava, lia a confirmação e ficava
        sem caminho de volta na própria tela — só recarregando sem a busca na
        barra de endereço o botão voltava. Desconectar sem poder reconectar na
        mesma tela não é uma liberdade, é um beco.

        Os que ficam de fora têm um botão melhor logo acima: `escolher` tem o
        formulário, `sem_pagina` tem "Já criei, verificar de novo" (repetir o
        OAuth não produz Página nenhuma), `revogada` tem "Conectar de novo" no
        cartão dela, e as falhas têm o botão da falha.
      */}
      {semConexaoViva ? (
        <div>
          {/*
            Um link, e não um botão com JavaScript: abrir a Meta é navegar.
            A rota grava o state contra falsificação e redireciona.
          */}
          <a
            href="/conectar/meta"
            className={aparenciaDeBotao({ variante: 'primaria', tamanho: 'lg' })}
          >
            <Icone de={IconeDeConexao} tamanho="acao" />
            Conectar com a Meta
          </a>
        </div>
      ) : null}

      {desfecho === 'sucesso' && conectada !== undefined ? (
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <p className="text-apoio text-muted">
            Conectou com o perfil errado?{' '}
            <a href="/conectar/meta" className={elo}>
              Conectar de novo
            </a>
            .
          </p>
          <Desconectar conta={conectada.conta} />
        </div>
      ) : null}
    </div>
  );
}

/**
 * Mais de uma conta de anúncio ou mais de uma Página: a pessoa escolhe. Só
 * aparecem as contas ativas e as Páginas com Instagram — as outras não
 * conseguem veicular, e oferecê-las seria oferecer o que não funciona.
 */
function Escolha({
  contas,
  paginas,
}: {
  contas: Opcao[];
  paginas: (Opcao & { instagram: string })[];
}) {
  const [estado, agir, enviando] = useActionState<EstadoDaEscolha, FormData>(escolherAtivos, {});
  const [conta, setConta] = useState(contas.length === 1 ? (contas[0]?.id ?? '') : '');
  const [pagina, setPagina] = useState(paginas.length === 1 ? (paginas[0]?.id ?? '') : '');

  return (
    <form
      action={agir}
      className="flex flex-col gap-6 rounded-container border border-line bg-paper p-6"
    >
      <div>
        <h2 className="text-titulo-de-card font-medium text-ink">Qual conta e qual Página usar?</h2>
        <p className="mt-2 max-w-[62ch] text-corpo text-muted">
          Seu perfil tem acesso a mais de uma. Escolha as do negócio — é nelas que as campanhas vão
          subir.
        </p>
      </div>
      <GrupoDeOpcoes
        rotulo="Conta de anúncios"
        opcoes={contas.map((c) => ({ valor: c.id, rotulo: c.nome, descricao: c.id }))}
        valor={conta}
        aoEscolher={setConta}
      />
      <GrupoDeOpcoes
        rotulo="Página e Instagram"
        opcoes={paginas.map((p) => ({ valor: p.id, rotulo: p.nome, descricao: `@${p.instagram}` }))}
        valor={pagina}
        aoEscolher={setPagina}
      />
      <input type="hidden" name="conta" value={conta} />
      <input type="hidden" name="pagina" value={pagina} />
      {estado.erro !== undefined ? <Alerta tom="erro">{estado.erro}</Alerta> : null}
      <div>
        <Botao
          type="submit"
          variante="primaria"
          carregando={enviando}
          disabled={conta === '' || pagina === ''}
        >
          Usar estas
        </Botao>
      </div>
    </form>
  );
}

/**
 * O "sem falar com ninguém" da primeira garantia desta tela, cumprido.
 *
 * Era texto sem botão: a página prometia que a pessoa nos remove do acesso
 * quando quiser, e o único caminho era ir à Meta à mão. A confirmação nomeia a
 * conta (§4) porque é a conta de anúncio dela que para de ser gerenciada.
 */
function Desconectar({ conta }: { conta: string }) {
  const [perguntando, setPerguntando] = useState(false);
  const [saindo, iniciar] = useTransition();

  return (
    <>
      <button type="button" onClick={() => setPerguntando(true)} className={`${elo} text-apoio`}>
        Desconectar a Meta
      </button>

      <Confirmacao
        aberto={perguntando}
        acao="Desconectar"
        objeto={`a conta ${conta}`}
        descricao="As campanhas no ar são pausadas antes, para não gastarem sem ninguém acompanhando, e a autorização é devolvida na Meta. Nada é apagado: tudo continua na sua conta de anúncios, e dá para conectar de novo quando quiser."
        aoConfirmar={() => {
          iniciar(async () => {
            await desconectarDaMeta();
          });
        }}
        aoFechar={() => setPerguntando(false)}
        carregando={saindo}
      />
    </>
  );
}
