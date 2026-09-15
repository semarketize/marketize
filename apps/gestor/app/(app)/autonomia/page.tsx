import Link from 'next/link';
import type { ReactNode } from 'react';
import { CabecalhoDePagina, Card, Icone, Selo, elo } from '@marketize/ui';
import { Automatico, Pendente, Rejeitado, Seguranca } from '@marketize/ui/icones';

export const metadata = { title: 'Autonomia · Gestor' };

/**
 * A configuração mais perigosa do produto, e a menos frequente.
 *
 * As seis ações não são seis coisas iguais: são três níveis de confiança
 * (SPEC.md §5.3). A regra que governa cada nível é dita uma vez, no nível —
 * repeti-la em cada linha faria a mais importante delas, "o motor recusa a
 * configuração", virar ruído de rodapé.
 *
 * Linhas divididas em vez de cards: raio 0 é o que o design system reserva
 * para estrutura (§1.5), e é exatamente o que isto é — uma tabela de regras,
 * não seis objetos independentes.
 */
export default function Autonomia() {
  return (
    <div className="flex max-w-(--medida-largura-de-leitura) flex-col gap-10">
      <CabecalhoDePagina
        titulo="Autonomia"
        descricao="O que os agentes fazem sozinhos, por padrão. Cada conta pode ter regra própria, dentro destes limites."
      />

      {/*
        Esta tela **não liga nada**. O ADR-0006 fixa que `auto` é opt-in por
        conta e nunca global; um interruptor aqui alteraria o comportamento de
        toda a carteira de uma vez, que é exatamente o que a decisão proíbe. O
        aviso existe para que a próxima pessoa não tente "melhorar" a tela
        acrescentando os controles.
      */}
      <Card className="flex items-start gap-4 border-signal-200 bg-signal-50">
        <Icone de={Seguranca} tamanho="destaque" className="text-signal-600" />
        <div>
          <p className="text-titulo-de-card font-medium text-ink">Esta página é só de leitura</p>
          <p className="mt-1 max-w-[62ch] text-corpo text-ink">
            São os limites que valem para toda a carteira. Ligar a execução automática é decisão por
            conta, e mora dentro de cada uma —{' '}
            <Link href="/contas" className={elo}>
              abra a conta
            </Link>{' '}
            para mudar a regra dela.
          </p>
        </div>
      </Card>

      <div className="flex flex-col gap-10">
        <Nivel
          titulo="Executa sozinho"
          icone={Automatico}
          cor="text-signal-600"
          selo={<Selo tom="automatico">Sem aprovação</Selo>}
          regra="Ação reversível e de efeito imediato. O agente executa e registra; ninguém precisa estar acordado."
        >
          <Acao nome="Pausar campanha" />
          <Acao nome="Retomar campanha" />
        </Nivel>

        <Nivel
          titulo="Precisa de aprovação"
          icone={Pendente}
          cor="text-pendente"
          selo={<Selo tom="pendente">Cai na fila</Selo>}
          regra="O agente emite a intenção e ela cai na fila. Pode virar automático por conta, e só dentro do envelope descrito em cada uma."
        >
          <Acao
            nome="Ajustar orçamento"
            envelope={['Variação de no máximo ±20%', 'Teto absoluto em reais, definido por conta']}
          />
          <Acao
            nome="Criar campanha"
            envelope={[
              'No máximo 20% da verba mensal por campanha',
              'No máximo 40% da verba somando as auto-criadas do mês',
              'No máximo 2 por semana e 5 por mês',
              'Data de término obrigatória, teto de 14 dias',
              'Exige criativo já aprovado na conta',
            ]}
          />
        </Nivel>

        <Nivel
          titulo="Bloqueado no MVP"
          icone={Rejeitado}
          cor="text-rejeitado"
          selo={<Selo tom="rejeitado">Recusado pelo motor</Selo>}
          regra="Não é uma configuração desligada: o motor recusa a configuração que tente ligá-la. Mexer no banco não muda isso — a recusa está no código que avalia a política."
        >
          <Acao nome="Alterar público" />
          <Acao nome="Trocar criativo" />
        </Nivel>
      </div>
    </div>
  );
}

function Nivel({
  titulo,
  icone,
  cor,
  selo,
  regra,
  children,
}: {
  titulo: string;
  icone: Parameters<typeof Icone>[0]['de'];
  cor: string;
  selo: ReactNode;
  regra: string;
  children: ReactNode;
}) {
  return (
    <section>
      {/*
        Ícone, selo e texto — três sinais para o mesmo nível (§1.3 e §4). O
        ícone é decorativo: o título ao lado já diz o que ele repete.
      */}
      <div className="flex flex-wrap items-center gap-3">
        <Icone de={icone} tamanho="destaque" className={cor} />
        <h2 className="text-secao font-semibold text-ink">{titulo}</h2>
        {selo}
      </div>

      <p className="mt-2 max-w-[62ch] text-corpo text-muted">{regra}</p>

      <ul className="mt-5 border-t border-line">{children}</ul>
    </section>
  );
}

function Acao({ nome, envelope }: { nome: string; envelope?: string[] }) {
  return (
    <li className="border-b border-line py-4">
      <p className="text-corpo font-medium text-ink">{nome}</p>
      {envelope !== undefined ? (
        <ul className="mt-2 flex flex-col gap-1 text-apoio text-muted">
          {/* Sem marcador: o recuo e o peso menor já agrupam. Barra ou ponto
              na frente de cada linha é enfeite fingindo de estrutura. */}
          {envelope.map((limite) => (
            <li key={limite} className="tabular-nums">
              {limite}
            </li>
          ))}
        </ul>
      ) : null}
    </li>
  );
}
