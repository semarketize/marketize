'use client';

import { useState } from 'react';
import Link from 'next/link';
import { AreaDeTexto, Avatar, Botao, Card, Icone, Selo, cn, elo, useAvisos } from '@marketize/ui';
import { Prazo, Ver } from '@marketize/ui/icones';
import type { Conta, Excecao } from '@marketize/core/dominio';
import { bloquearNumeroDaFila, fecharExcecaoDaFila } from './acoes';
import { idadeLegivel } from './idade';
import { linhasDoDetalhe, rotuloDoTipo } from './tipo-de-excecao';

/**
 * Um item da caixa de entrada, com o que o operador precisa para decidir sem
 * abrir outra aba — e com o que fecha o item de verdade.
 *
 * **Os botões eram inertes.** "Aprovar" e "Recusar" não tinham `onClick`: a
 * fila era fixture e não havia o que aprovar. Os verbos também mudaram junto
 * com a política: o ADR-0010 §7 tirou da fila o pedido comum do cliente, que o
 * nível 2 resolve sozinho, e deixou só exceção. Não se "aprova" uma conta
 * suspensa nem uma campanha que falhou — se resolve, ou se reconhece que não
 * era nada.
 *
 * **Componente de cliente porque a devolutiva é digitada.** A página continua
 * de servidor e busca os dados; só este cartão desce para o navegador.
 */
export function CartaoDeExcecao({
  excecao,
  contas,
}: {
  excecao: Excecao;
  contas: ReadonlyMap<string, Conta>;
}) {
  const [devolutiva, setDevolutiva] = useState('');
  const [trabalhando, setTrabalhando] = useState(false);
  const avisar = useAvisos();

  const conta = excecao.contaId === null ? undefined : contas.get(excecao.contaId);
  const atrasada = excecao.idadeEmHoras > 4;
  const semDevolutiva = devolutiva.trim() === '';
  /*
    **O suspeito de robô tem outras duas saídas.** "Resolvi" não diz nada aqui
    — a pergunta é se do outro lado tem gente. Robô: bloquear o número.
    Gente: devolver a conversa, que o "Não era nada" já faz e ainda tira o
    silêncio na hora (`fecharExcecao`).
  */
  const suspeitoDeRobo = excecao.tipo === 'suspeito_de_robo';

  async function bloquear() {
    setTrabalhando(true);
    try {
      const resultado = await bloquearNumeroDaFila({ excecaoId: excecao.id, motivo: devolutiva });
      if (resultado.tipo === 'bloqueado') {
        avisar({
          tom: 'sucesso',
          mensagem: 'Número bloqueado',
          // A Meta só aceita bloquear quem escreveu nas últimas 24 horas. Dizer
          // que ficou só do nosso lado evita alguém achar que falhou.
          detalhe: resultado.naMeta
            ? 'A Meta também bloqueou: ele não consegue mais escrever para o agente.'
            : 'O agente ignora esse número. A Meta bloqueia na próxima vez que ele escrever.',
        });
        return;
      }
      avisar({
        tom: 'atencao',
        mensagem:
          resultado.tipo === 'ja_fechada'
            ? 'Alguém da equipe já fechou esta'
            : 'Não deu para bloquear',
        ...(resultado.tipo === 'recusada' ? { detalhe: resultado.porque } : {}),
      });
    } finally {
      setTrabalhando(false);
    }
  }

  async function fechar(como: 'resolvida' | 'dispensada') {
    setTrabalhando(true);
    try {
      const resultado = await fecharExcecaoDaFila({ excecaoId: excecao.id, como, devolutiva });
      if (resultado.tipo === 'fechada') {
        avisar({
          tom: 'sucesso',
          mensagem: como === 'resolvida' ? 'Resolvida' : 'Dispensada',
          detalhe: 'Saiu da fila e ficou registrada na auditoria.',
        });
        return;
      }
      // **Dizer o que houve, e não "feito".** Outro operador fechando primeiro
      // é o caso comum numa fila com mais de uma pessoa, e fingir sucesso
      // faria duas pessoas acharem que trataram o mesmo item.
      avisar({
        tom: 'atencao',
        mensagem:
          resultado.tipo === 'ja_fechada'
            ? 'Alguém da equipe já fechou esta'
            : 'Não deu para fechar',
        ...(resultado.tipo === 'recusada' ? { detalhe: resultado.porque } : {}),
      });
    } finally {
      setTrabalhando(false);
    }
  }

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        {/*
          **A conta vem antes do texto, com avatar e segmento.** O operador
          salta de conta em conta o dia inteiro, e errar de conta é o risco
          operacional mais caro do produto (ADR-0002). Sem conta — contato que
          ainda não se cadastrou — a identificação diz isso, e não some.
        */}
        <Avatar nome={conta?.nome ?? 'Quem ainda não se cadastrou'} tamanho="sm" />
        <div className="min-w-0">
          <p className="truncate text-corpo font-medium text-ink">
            {conta?.nome ?? 'Ainda não é cliente'}
          </p>
          <p className="truncate text-micro text-muted">
            {conta === undefined
              ? 'Conversou com o agente e não concluiu o cadastro'
              : `${conta.segmento} · ${conta.cidade}`}
          </p>
        </div>

        <div className="ml-auto flex items-center gap-3">
          {/*
            Severidade por texto, nunca por cor sozinha (`design-system.md` §2).
          */}
          <Selo tom={excecao.severidade === 'alta' ? 'rejeitado' : 'pendente'}>
            {excecao.severidade === 'alta'
              ? 'Urgente'
              : excecao.severidade === 'media'
                ? 'Normal'
                : 'Pode esperar'}
          </Selo>
          {atrasada ? <Selo tom="rejeitado">Fora da promessa</Selo> : null}
          <span className="inline-flex items-center gap-1.5 text-apoio text-muted tabular-nums">
            <Icone de={Prazo} tamanho="inline" />
            {idadeLegivel(excecao.idadeEmHoras)}
          </span>
        </div>
      </div>

      <div className="border-l-2 border-line pl-4">
        <p className="text-micro font-medium text-muted">
          {rotuloDoTipo(excecao.tipo)}
          {/*
            `vezes` é informação de prioridade, não enfeite: a mesma falha
            batendo onze vezes é outra conversa que a mesma falha batendo uma.
          */}
          {excecao.vezes > 1 ? ` · aconteceu ${String(excecao.vezes)} vezes` : null}
        </p>
        <p className="mt-1 max-w-[68ch] text-corpo text-ink">{excecao.resumo}</p>

        {/*
          **Todo o detalhe, com rótulo, numa lista.** Antes o cartão mostrava
          **uma** chave entre três que ele sabia ler — e o motivo que a Meta
          deu, o que o agente afirmou e o porquê de um estorno falhar ficavam
          invisíveis. A exceção chegava na fila sem o que ela existe para
          carregar, e o operador ia abrir outra aba: exatamente o que o cartão
          existe para evitar.
        */}
        {linhasDoDetalhe(excecao.detalhe).map((linha) => (
          <div key={linha.chave} className="mt-2 max-w-[68ch]">
            <p className="text-micro text-muted">{linha.rotulo}</p>
            {/*
              `whitespace-pre-wrap` porque a mensagem perdida e a resposta do
              agente têm parágrafos, e colapsá-los junta frases que a pessoa
              leu separadas.
            */}
            <p className="whitespace-pre-wrap text-apoio text-ink tabular-nums">{linha.valor}</p>
          </div>
        ))}
      </div>

      {/*
        **A devolutiva é obrigatória, e está à vista — não atrás de um modal.**
        RF-15 não abre exceção, e o motor exige motivo escrito para toda ação
        de operador. Escondê-la atrás de um clique ensinaria que ela é opcional
        até a pessoa descobrir que não é.
      */}
      {/*
        `required` não é enfeite aqui: sem ele o campo se anuncia como
        "(opcional)", e a devolutiva da RF-15 não é opcional em lugar nenhum —
        nem no `check` da migration, nem no motor.
      */}
      <AreaDeTexto
        rotulo={
          suspeitoDeRobo
            ? 'Por que é robô, ou por que é gente'
            : 'O que você fez, ou por que não era nada'
        }
        apoio="Vai para a auditoria junto com o seu nome."
        required
        value={devolutiva}
        onChange={(evento) => {
          setDevolutiva(evento.target.value);
        }}
        rows={2}
        placeholder={
          suspeitoDeRobo
            ? 'Menu numerado e a mesma mensagem a cada poucos segundos — é robô de operadora.'
            : 'Liguei para o cliente e reconectei a conta de anúncio.'
        }
      />

      <div className="flex flex-wrap items-center gap-3">
        {suspeitoDeRobo ? (
          <Botao
            variante="perigo"
            carregando={trabalhando}
            disabled={semDevolutiva}
            onClick={() => void bloquear()}
          >
            Bloquear este número
          </Botao>
        ) : (
          <Botao
            variante="primaria"
            carregando={trabalhando}
            disabled={semDevolutiva}
            onClick={() => void fechar('resolvida')}
          >
            Resolvi
          </Botao>
        )}
        {/*
          **Leva à conversa, não à visão geral da conta.** O cartão diz que
          alguém precisa de gente; o lugar onde se responde é a conversa, e
          mandar para a visão geral obrigava a mais um clique para chegar
          exatamente onde a ação está. A visão geral continua a um clique dali,
          pelo menu da conta.
        */}
        {excecao.contaId !== null ? (
          <Link href={`/contas/${excecao.contaId}/conversa`} className={elo}>
            <span className="inline-flex items-center gap-1.5">
              <Icone de={Ver} tamanho="acao" />
              Abrir a conversa
            </span>
          </Link>
        ) : suspeitoDeRobo ? null : (
          /*
            Contato que ainda não se cadastrou **não tem conta**, e por isso não
            tem tela. Dizer isso é melhor que não mostrar link nenhum e deixar o
            operador procurando: o caminho existe, e é o WhatsApp.
          */
          <span className="text-apoio text-muted">
            Sem conta ainda — responda pelo WhatsApp do número no detalhe.
          </span>
        )}

        {/* O vão empurra a destrutiva para longe da primária (§3, Fitts). */}
        <div className={cn('ml-auto')}>
          <Botao
            variante={suspeitoDeRobo ? 'secundaria' : 'perigo'}
            carregando={trabalhando}
            disabled={semDevolutiva}
            onClick={() => void fechar('dispensada')}
          >
            {suspeitoDeRobo ? 'É gente — voltar a responder' : 'Não era nada'}
          </Botao>
        </div>
      </div>
    </Card>
  );
}
