'use client';

import { useState } from 'react';
import {
  Abas,
  Card,
  LinhaDoTempo,
  Metrica,
  Miniatura,
  SecaoDePagina,
  TituloDeCard,
  type Aba,
  type EventoDaLinha,
} from '@marketize/ui';
import { Automatico, Rejeitado } from '@marketize/ui/icones';
import { CRIATIVOS, type Campanha } from '@marketize/fixtures';
import { TrocarCriativo } from './ControlesDaCampanha';

const HISTORICO: EventoDaLinha[] = [
  {
    id: 'h1',
    titulo: 'Verba diária aumentada para R$ 32,00',
    quando: 'há 2 horas',
    tom: 'agente',
    icone: Automatico,
    detalhe:
      'Custo por resultado 12% abaixo da meta por três dias seguidos. Dentro do envelope de ajuste de ±20%, então executou sem aprovação.',
  },
  {
    id: 'h2',
    titulo: 'Sugestão de trocar o criativo',
    quando: 'ontem',
    tom: 'bloqueado',
    icone: Rejeitado,
    detalhe:
      'O agente propôs usar "Café e pão de queijo". Trocar criativo não é elegível a automático no MVP, então virou sugestão — está na sua fila de solicitações.',
  },
  {
    id: 'h3',
    titulo: 'Você aprovou o plano de mídia',
    quando: 'há 3 dias',
    tom: 'pessoa',
    detalhe: 'R$ 1.200,00 alocados nesta campanha, 60% da verba do mês.',
  },
  {
    id: 'h4',
    titulo: 'Campanha entrou no ar',
    quando: 'há 3 dias',
    tom: 'sistema',
    detalhe: 'Subiu 4 minutos depois da confirmação do pagamento do fee.',
  },
];

/**
 * Arquétipo "detalhe com métrica" (fluxo-e-navegacao.md §8).
 *
 * Abas, e não tudo empilhado: as três leituras — como vai, o que o agente fez,
 * o que está rodando — são perguntas diferentes feitas em momentos diferentes.
 * Empilhar as três obrigaria a rolar por duas para achar a terceira, e a
 * primeira é a que se consulta todo dia.
 *
 * O contador na aba de atividade existe porque ali há coisa esperando por
 * você; nas outras não há, e contador em aba sem pendência é enfeite.
 */
export function Detalhe({ campanha }: { campanha: Campanha }) {
  const [aba, setAba] = useState('desempenho');

  const abas: Aba[] = [
    { id: 'desempenho', rotulo: 'Desempenho' },
    { id: 'atividade', rotulo: 'O que o agente fez', contador: 1 },
    { id: 'criativo', rotulo: 'Criativo' },
  ];

  return (
    <Abas rotulo="Detalhes da campanha" abas={abas} ativa={aba} aoTrocar={setAba}>
      {aba === 'desempenho' ? (
        <div className="flex flex-col gap-10">
          <section aria-label="Números da campanha" className="grade-de-cartoes">
            <Metrica rotulo="Gasto" valor={campanha.gasto} apoio={`de ${campanha.verba}`} />
            <Metrica
              rotulo="Custo por resultado"
              valor={campanha.custoPorResultado}
              {...(campanha.variacao !== undefined
                ? {
                    variacao: campanha.variacao.valor,
                    sentido: campanha.variacao.sentido,
                    leitura: campanha.variacao.leitura,
                  }
                : {})}
              apoio="últimos 7 dias"
            />
            <Metrica
              rotulo="Resultados"
              valor={String(campanha.resultados)}
              apoio="desde o início"
            />
            {/*
              Sem "Plataforma" como quarta métrica: nome de plataforma em 28px
              semibold compete com os números que decidem alguma coisa, e ele
              já está no subtítulo da página. É o "data slop" que o piso de
              qualidade proíbe — número que não é número, ocupando o lugar de
              um que é.
            */}
          </section>

          <SecaoDePagina
            titulo="O que esses números querem dizer"
            descricao="Em uma frase, sem termo técnico."
          >
            <Card>
              <p className="max-w-[62ch] text-corpo text-ink">
                Cada pessoa que entrou em contato pela campanha custou{' '}
                <strong className="font-medium">{campanha.custoPorResultado}</strong>. Está{' '}
                {campanha.variacao?.leitura === 'boa' ? 'mais barato' : 'mais caro'} que na semana
                passada, e por isso o agente{' '}
                {campanha.variacao?.leitura === 'boa' ? 'aumentou' : 'reduziu'} a verba diária.
              </p>
            </Card>
          </SecaoDePagina>
        </div>
      ) : null}

      {aba === 'atividade' ? (
        <LinhaDoTempo rotulo="Histórico da campanha" eventos={HISTORICO} />
      ) : null}

      {aba === 'criativo' ? (
        <div className="flex flex-col gap-6">
          <div className="max-w-80">
            <Miniatura
              src={campanha.criativo}
              alt={`Criativo em uso na campanha ${campanha.nome}`}
              proporcao="quadrado"
            />
          </div>

          <Card className="flex flex-wrap items-center justify-between gap-4">
            <div className="max-w-[52ch]">
              {/* Direto no painel da aba, sem seção entre ele e o h1 da
                  página: o degrau que falta é o do meio. */}
              <TituloDeCard como="h2">Quer trocar este criativo?</TituloDeCard>
              <p className="mt-1 text-apoio text-muted">
                Troca de criativo nunca é automática. Você escolhe entre os aprovados e a gente
                aplica.
              </p>
            </div>
            <TrocarCriativo aprovados={CRIATIVOS.filter((c) => c.aprovado)} />
          </Card>
        </div>
      ) : null}
    </Abas>
  );
}
