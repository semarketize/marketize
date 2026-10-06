import Link from 'next/link';
import {
  Alerta,
  AreaCarregando,
  CabecalhoDePagina,
  Card,
  Esqueleto,
  Icone,
  MemoriaDeCalculo,
  NadaPendente,
  PainelDeNumeros,
  SecaoDePagina,
  Selo,
  Tabela,
  TituloDeCard,
  VoltarPara,
  elo,
  type ColunaDeTabela,
} from '@marketize/ui';
import { Fee } from '@marketize/ui/icones';
import { cobrancas, memoriaDaTaxa } from '../../../_dados/cobrancas';
import { verbaSemTaxa } from '../../../_dados/campanhas';
import { lerEstado, type PropsDePagina } from '../../../_dev/estado';

export const metadata = { title: 'Cobranças · Marketize' };

type Cobranca = Awaited<ReturnType<typeof cobrancas>>[number];

/**
 * `/configuracoes/cobrancas` — fluxo-e-navegacao.md §3, Fase 6.
 *
 * A tela responde a pergunta que o cliente faz depois de dois meses: "quanto
 * eu já paguei a vocês, e por quê?". Por isso a faixa aplicada é uma coluna, e
 * não um detalhe escondido — o §3 (Tesler) diz que a complexidade do fee mora
 * no sistema, mas a **memória de cálculo** mora à vista.
 *
 * A coluna de faixa é onde a mecânica do ADR-0009 fica visível sem ninguém
 * explicar: os três meses a 30% porque nenhum deles passou de R$ 2.000. É
 * também o que dá sentido ao aviso de faixa no assistente — quem olha aqui
 * entende por que a tela insiste que investir mais custaria menos.
 */
const emReais = (centavos: number) =>
  (centavos / 100).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
  });

const COLUNAS: Array<ColunaDeTabela<Cobranca>> = [
  { chave: 'competencia', rotulo: 'Mês', celula: (c) => c.competencia },
  { chave: 'verba', rotulo: 'Verba declarada', numerica: true, celula: (c) => c.verba },
  { chave: 'faixa', rotulo: 'Faixa', numerica: true, secundaria: true, celula: (c) => c.faixa },
  { chave: 'fee', rotulo: 'Taxa de gestão', numerica: true, celula: (c) => c.fee },
  {
    chave: 'estado',
    rotulo: 'Situação',
    celula: (c) => <Selo tom="aprovado">Pago em {c.pagoEm}</Selo>,
  },
];

export default async function Cobrancas({ searchParams }: PropsDePagina) {
  const [COBRANCAS, FEE, SOBRA] = await Promise.all([cobrancas(), memoriaDaTaxa(), verbaSemTaxa()]);
  const estado = lerEstado(await searchParams);

  if (estado === 'carregando') return <CobrancasCarregando />;
  if (estado === 'erro') return <CobrancasComErro />;

  const vazio = estado === 'vazio';

  return (
    <div className="flex flex-col gap-10">
      <VoltarPara href="/configuracoes/negocio" Link={Link}>
        Meu negócio
      </VoltarPara>

      <CabecalhoDePagina
        titulo="Cobranças"
        descricao="Tudo que você já pagou à Marketize, com a conta de cada mês. A verba de anúncio não entra aqui — ela vai direto para a plataforma."
      />

      {!vazio ? (
        <section aria-label="Resumo das cobranças">
          {/*
            Mesma forma da home e do gerenciador: um número herói e o resto
            como contexto. A taxa do mês é o que a pessoa veio ver; o total
            pago e a verba guardada explicam o entorno dele.

            Sem variação de faixa, aqui como antes: os três meses fecharam em
            30%, e uma seta de queda afirmaria uma melhora que não houve.
            Número de dinheiro é onde a variação decorativa custa mais caro.
          */}
          <PainelDeNumeros
            destaque={{
              valor: 'R$ 510,00',
              rotulo: 'de taxa neste mês',
              bruto: 510,
              formato: 'dinheiro',
            }}
            apoio={
              <>
                São <strong className="font-medium tabular-nums">30%</strong> sobre os{' '}
                <strong className="font-medium tabular-nums">R$ 1.700,00</strong> que você investiu.
                No total, <strong className="font-medium tabular-nums">R$ 1.410,00</strong> em 3
                meses.
              </>
            }
            {...(SOBRA === undefined
              ? {}
              : {
                  // Conta sem sobra não ganha uma linha dizendo "R$ 0,00": ela
                  // responde "quanto eu tenho guardado", e zero não é a
                  // resposta — é a ausência da pergunta. Quando
                  // `verbaSemTaxa()` vier do banco, a maioria cai aqui.
                  rodape: (
                    <p className="border-t border-line pt-4 text-apoio text-muted">
                      Você tem{' '}
                      <strong className="font-medium text-ink tabular-nums">
                        {emReais(SOBRA.valor)}
                      </strong>{' '}
                      de crédito de verba, com a gestão já paga. Vale até {SOBRA.validoAte}, é usado
                      antes de qualquer cobrança nova, e não vira dinheiro.
                    </p>
                  ),
                })}
          />
        </section>
      ) : null}

      <SecaoDePagina titulo="Histórico">
        <Tabela
          rotulo="Histórico de cobranças"
          colunas={COLUNAS}
          itens={vazio ? [] : COBRANCAS}
          chaveDe={(c) => c.id}
          vazio={
            <NadaPendente
              titulo="Nenhuma cobrança ainda"
              descricao="A primeira taxa é cobrada quando você aprovar o plano de mídia e colocar a primeira campanha no ar."
              saida={
                <Link href="/ativar" className={elo}>
                  Ver o que falta para colocar no ar
                </Link>
              }
            />
          }
        />
      </SecaoDePagina>

      {!vazio && SOBRA !== undefined && SOBRA.valor > 0 ? (
        <SecaoDePagina
          titulo="Seu crédito de verba"
          descricao="Verba que você já pagou para gerenciar e que ainda não rodou."
        >
          <Card className="flex flex-col gap-4">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <TituloDeCard>{SOBRA.origem}</TituloDeCard>
              <p className="text-titulo-de-pagina font-semibold text-ink tabular-nums">
                {emReais(SOBRA.valor)}
              </p>
            </div>

            <p className="max-w-[62ch] text-corpo text-ink">
              Em agosto você declarou R$ 1.800,00 e rodaram R$ 1.560,00. A gestão dos R$ 240,00 que
              sobraram já está paga, então eles voltam como verba: a próxima campanha até esse valor{' '}
              <strong className="font-medium">não gera taxa nenhuma</strong>.
            </p>

            {/*
              A validade em data e não em "90 dias", e dita sem rodeio. É a
              única regra desta tela que tira algo do cliente — escondê-la no
              rodapé seria o jeito mais rápido de transformá-la em reclamação.
            */}
            <p className="max-w-[62ch] text-apoio text-muted">
              Vale até {SOBRA.validoAte}. Depois dessa data o valor não pode mais ser usado, e ele
              também não é convertido em dinheiro.
            </p>
          </Card>
        </SecaoDePagina>
      ) : null}

      {!vazio ? (
        <SecaoDePagina
          titulo="Como a conta deste mês foi feita"
          descricao="O mesmo cálculo que você viu antes de aprovar."
        >
          <Card className="flex flex-col gap-5">
            <div className="flex items-center gap-3">
              <Icone de={Fee} tamanho="destaque" className="text-signal-600" />
              <TituloDeCard>Setembro de 2026</TituloDeCard>
            </div>
            <MemoriaDeCalculo linhas={FEE.linhas} total={FEE.total} rodape={FEE.rodape} />
          </Card>
        </SecaoDePagina>
      ) : null}
    </div>
  );
}

function CobrancasCarregando() {
  return (
    <AreaCarregando rotulo="Carregando cobranças">
      <div className="flex flex-col gap-10">
        <Esqueleto className="h-8 w-44" />
        <div className="grade-de-cartoes">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex flex-col gap-2">
              <Esqueleto className="h-4 w-32" />
              <Esqueleto className="h-8 w-28" />
            </div>
          ))}
        </div>
        {[0, 1, 2].map((i) => (
          <Esqueleto key={i} className="h-(--densidade-confortavel) w-full rounded-campo" />
        ))}
      </div>
    </AreaCarregando>
  );
}

function CobrancasComErro() {
  return (
    <div className="flex max-w-(--medida-largura-de-leitura) flex-col gap-6">
      <VoltarPara href="/configuracoes" Link={Link}>
        Configurações
      </VoltarPara>

      <CabecalhoDePagina titulo="Cobranças" />
      {/* Numa tela de dinheiro, o erro precisa dizer antes de tudo se cobrou. */}
      <Alerta tom="erro">
        Não consegui carregar o histórico. Nenhuma cobrança nova foi feita — isto afeta só a leitura
        desta tela.
      </Alerta>
      <Link href="/configuracoes/negocio" className={elo}>
        Voltar para Meu negócio
      </Link>
    </div>
  );
}
