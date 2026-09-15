import Link from 'next/link';
import {
  Alerta,
  AreaCarregando,
  CabecalhoDePagina,
  Card,
  Esqueleto,
  Icone,
  MemoriaDeCalculo,
  Metrica,
  NadaPendente,
  SecaoDePagina,
  Selo,
  Tabela,
  TituloDeCard,
  elo,
  type ColunaDeTabela,
} from '@marketize/ui';
import { Fee, Voltar } from '@marketize/ui/icones';
import { COBRANCAS, FEE } from '@marketize/fixtures';
import { lerEstado, type PropsDePagina } from '../../../_dev/estado';

export const metadata = { title: 'Cobranças · Marketize' };

type Cobranca = (typeof COBRANCAS)[number];

/**
 * `/negocio/cobrancas` — fluxo-e-navegacao.md §3, Fase 7.
 *
 * A tela responde a pergunta que o cliente faz depois de dois meses: "quanto
 * eu já paguei a vocês, e por quê?". Por isso a faixa aplicada é uma coluna, e
 * não um detalhe escondido — o §3 (Tesler) diz que a complexidade do fee mora
 * no sistema, mas a **memória de cálculo** mora à vista.
 *
 * A coluna de faixa também mostra a mecânica funcionando: julho a 23%, agosto
 * e setembro a 20%. Quem investe mais paga proporcionalmente menos, e isso se
 * vê no histórico sem ninguém explicar.
 */
const COLUNAS: Array<ColunaDeTabela<Cobranca>> = [
  { chave: 'competencia', rotulo: 'Mês', celula: (c) => c.competencia },
  { chave: 'verba', rotulo: 'Verba investida', numerica: true, celula: (c) => c.verba },
  { chave: 'faixa', rotulo: 'Faixa', numerica: true, secundaria: true, celula: (c) => c.faixa },
  { chave: 'fee', rotulo: 'Fee', numerica: true, celula: (c) => c.fee },
  {
    chave: 'estado',
    rotulo: 'Situação',
    celula: (c) => <Selo tom="aprovado">Pago em {c.pagoEm}</Selo>,
  },
];

export default async function Cobrancas({ searchParams }: PropsDePagina) {
  const estado = lerEstado(await searchParams);

  if (estado === 'carregando') return <CobrancasCarregando />;
  if (estado === 'erro') return <CobrancasComErro />;

  const vazio = estado === 'vazio';

  return (
    <div className="flex flex-col gap-10">
      <Link
        href="/negocio"
        className="inline-flex w-fit items-center gap-2 text-apoio text-muted transition-colors duration-(--movimento-rapido) ease-out hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal-600"
      >
        <Icone de={Voltar} tamanho="acao" />
        Meu negócio
      </Link>

      <CabecalhoDePagina
        titulo="Cobranças"
        descricao="Tudo que você já pagou à Marketize, com a conta de cada mês. A verba de anúncio não entra aqui — ela vai direto para a plataforma."
      />

      {!vazio ? (
        <section aria-label="Resumo das cobranças" className="grade-de-cartoes">
          <Metrica rotulo="Fee deste mês" valor="R$ 400,00" apoio="20% sobre R$ 2.000,00" />
          <Metrica rotulo="Total pago" valor="R$ 1.036,00" apoio="em 3 meses" />
          <Metrica
            rotulo="Faixa atual"
            valor="20%"
            variacao="3 pontos"
            sentido="desceu"
            leitura="boa"
            apoio="desde julho"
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
              descricao="O primeiro fee é cobrado quando você aprovar o plano de mídia e colocar a primeira campanha no ar."
              saida={
                <Link href="/ativar" className={elo}>
                  Ver o que falta para colocar no ar
                </Link>
              }
            />
          }
        />
      </SecaoDePagina>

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
      <CabecalhoDePagina titulo="Cobranças" />
      {/* Numa tela de dinheiro, o erro precisa dizer antes de tudo se cobrou. */}
      <Alerta tom="erro">
        Não consegui carregar o histórico. Nenhuma cobrança nova foi feita — isto afeta só a leitura
        desta tela.
      </Alerta>
      <Link href="/negocio" className={elo}>
        Voltar para Meu negócio
      </Link>
    </div>
  );
}
