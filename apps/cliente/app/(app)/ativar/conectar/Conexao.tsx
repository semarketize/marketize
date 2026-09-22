'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Alerta, Botao, Icone, Modal, elo } from '@marketize/ui';
import { Conexao as IconeDeConexao, Seguranca } from '@marketize/ui/icones';
import { BotaoDeAjuda } from '../../PedirAjuda';

type Desfecho = 'inicio' | 'conectando' | 'sucesso' | 'sem_permissao' | 'sem_conta' | 'recusado';

/**
 * Os quatro desfechos nomeados do ADR-0003 §8, exigidos pelo §7.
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
  Exclude<Desfecho, 'inicio' | 'conectando' | 'sucesso'>,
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
};

export function Conexao() {
  const [desfecho, setDesfecho] = useState<Desfecho>('inicio');
  const [tentativas, setTentativas] = useState(0);
  const [modalAberto, setModalAberto] = useState(false);

  const falha = desfecho === 'sem_permissao' || desfecho === 'sem_conta' || desfecho === 'recusado';
  const mostrarEscape = tentativas >= 2;

  const abrir = () => {
    setModalAberto(true);
    setDesfecho('conectando');
  };

  const responder = (proximo: Desfecho) => {
    setModalAberto(false);
    setDesfecho(proximo);
    if (proximo !== 'sucesso') setTentativas((n) => n + 1);
  };

  return (
    <div className="flex flex-col gap-6">
      {desfecho === 'sucesso' ? (
        <Alerta tom="informacao">
          Conta conectada. Você pode revogar o acesso quando quiser, direto na Meta ou em{' '}
          <Link href="/configuracoes/conta-de-anuncios" className={elo}>
            Meu negócio
          </Link>
          .
        </Alerta>
      ) : null}

      {falha ? (
        <div className="rounded-container border border-line bg-paper p-6">
          <h2 className="text-titulo-de-card font-medium text-ink">{DESFECHOS[desfecho].titulo}</h2>
          <p className="mt-2 max-w-[62ch] text-corpo text-muted">{DESFECHOS[desfecho].corpo}</p>

          <div className="mt-5 flex flex-wrap items-center gap-4">
            <Botao variante="primaria" onClick={abrir}>
              {DESFECHOS[desfecho].acao}
            </Botao>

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

      {desfecho !== 'sucesso' ? (
        <div>
          <Botao variante="primaria" tamanho="lg" onClick={abrir}>
            <Icone de={IconeDeConexao} tamanho="acao" />
            {tentativas === 0 ? 'Conectar com a Meta' : 'Tentar novamente'}
          </Botao>
        </div>
      ) : null}

      {/*
        O modal representa a janela da Meta. Aqui ele é um dublê que deixa
        escolher o desfecho — é o que permite revisar as quatro saídas sem
        depender do OAuth real, que só existe na Fase 6.
      */}
      <Modal
        aberto={modalAberto}
        titulo="Conectar com a Meta"
        descricao="Esta é a janela que a Meta abre. Enquanto o OAuth real não existe, escolha um desfecho para ver como a tela responde."
        // A janela real da Meta não fecha por clique fora, e aqui fechar
        // significa "recusado" — um desfecho que consome a tentativa e empurra
        // a pessoa para mais perto do escape humano. Desistir continua possível
        // pelo Esc e pelo X, que são gestos deliberados.
        fecharNoBackdrop={false}
        aoFechar={() => responder('recusado')}
        acoes={
          <>
            <Botao variante="primaria" onClick={() => responder('sucesso')}>
              Conectou
            </Botao>
            <Botao onClick={() => responder('sem_permissao')}>Faltou permissão</Botao>
            <Botao onClick={() => responder('sem_conta')}>Sem conta de anúncios</Botao>
          </>
        }
      />
    </div>
  );
}
