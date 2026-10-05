'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Card, EstadoVazio, Icone, SecaoDePagina, Selo, cn, elo } from '@marketize/ui';
import { Confirmar } from '@marketize/ui/icones';
import type { Notificacao } from '@marketize/core/dominio';
import { LeitorDeNotificacao } from '../_componentes/LeitorDeNotificacao';

/**
 * A quarta faixa do painel único (ADR-0016 §6): "o que mudou?".
 *
 * Era um `Popover` ancorado no rodapé da barra lateral. Sem barra, vira faixa
 * — e a troca é de forma, não de conteúdo: o `LeitorDeNotificacao` continua
 * sendo o mesmo, com as três formas de atribuição por origem.
 *
 * **O que esta faixa substituiu de verdade.** A home antiga tinha uma seção
 * "O que os agentes fizeram", montada sobre `ATIVIDADE`. Isso é a mesma
 * informação numa forma mais pobre: uma notificação de `origem: 'agente'` já
 * é a ação do agente, com a mensagem inteira, o nome de quem agiu e o motivo.
 * `EntradaDeAtividade` segue servindo o painel do gestor, que é onde ela
 * nasceu.
 *
 * **Abrir para ler é ter lido** — exigir os dois cliques deixaria o contador
 * mentindo sobre o que a pessoa já viu.
 */
export function NovidadesDoPainel({ iniciais }: { iniciais: Notificacao[] }) {
  const [notificacoes, setNotificacoes] = useState<Notificacao[]>(iniciais);
  const [lendo, setLendo] = useState<Notificacao | null>(null);

  function marcarComoLida(id: string): void {
    setNotificacoes((atual) => atual.map((n) => (n.id === id ? { ...n, lida: true } : n)));
  }

  function abrir(notificacao: Notificacao): void {
    marcarComoLida(notificacao.id);
    setLendo(notificacao);
  }

  const naoLidas = notificacoes.filter((n) => !n.lida).length;

  return (
    <SecaoDePagina
      titulo="O que tem de novo"
      descricao="Toda ação dos agentes fica registrada, inclusive a que eles decidiram não tomar."
      acao={
        naoLidas > 0 ? (
          <span className="text-apoio text-muted">
            {naoLidas} não {naoLidas === 1 ? 'lida' : 'lidas'}
          </span>
        ) : undefined
      }
    >
      {notificacoes.length === 0 ? (
        <EstadoVazio
          titulo="Nada aconteceu ainda"
          descricao="Quando os agentes mexerem em alguma coisa, ou a equipe te responder, aparece aqui."
          acao={
            <Link href="/anuncios" className={elo}>
              Ver suas campanhas
            </Link>
          }
        />
      ) : (
        <ul className="flex flex-col gap-3">
          {notificacoes.map((n) => (
            <li key={n.id}>
              <LinhaDeNovidade notificacao={n} aoAbrir={() => abrir(n)} />
            </li>
          ))}
        </ul>
      )}

      <LeitorDeNotificacao notificacao={lendo} aoFechar={() => setLendo(null)} />
    </SecaoDePagina>
  );
}

/**
 * Botão, não link: clicar abre a leitura aqui mesmo, e só de dentro dela se
 * decide ir para o objeto. A notificação pode ser uma mensagem inteira da
 * equipe — mandar direto para uma campanha pularia o texto que motivou avisar.
 */
function LinhaDeNovidade({
  notificacao,
  aoAbrir,
}: {
  notificacao: Notificacao;
  aoAbrir: () => void;
}) {
  const { titulo, resumo, quando, lida, origem } = notificacao;

  return (
    <Card className="relative flex flex-wrap items-start gap-3 transition-colors duration-(--movimento-rapido) ease-out hover:border-line-strong focus-within:border-signal-600">
      {/*
        Quem falou, em selo: o §4 pede atribuição explícita, e aqui ela também
        separa "a equipe te escreveu" de "o agente mexeu sozinho" — duas
        notícias com urgências diferentes.
      */}
      {origem === 'equipe' ? (
        <Selo tom="aprovado">Equipe</Selo>
      ) : origem === 'agente' ? (
        <Selo tom="automatico">Agente</Selo>
      ) : (
        <Selo tom="neutro">Sistema</Selo>
      )}

      <div className="min-w-0 flex-1">
        <button
          type="button"
          onClick={aoAbrir}
          className={cn(
            'rounded-campo text-left foco-visivel [--foco-offset-local:4px]',
            'before:absolute before:inset-0 before:rounded-container before:content-[""]',
          )}
        >
          {/*
            Não lida é peso **e** texto, nunca só a cor (§4, WCAG 1.4.1): quem
            usa leitor de tela ouve "não lida" antes do título.
          */}
          <span className={cn('text-corpo text-ink', !lida && 'font-medium')}>
            {!lida ? <span className="sr-only">Não lida: </span> : null}
            {titulo}
          </span>
        </button>

        <p className="mt-1 text-apoio text-muted">{resumo}</p>
      </div>

      <span className="ml-auto flex shrink-0 items-center gap-2 text-micro text-muted">
        {lida ? <Icone de={Confirmar} tamanho="inline" rotulo="Lida" /> : null}
        {quando}
      </span>
    </Card>
  );
}
