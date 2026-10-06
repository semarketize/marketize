'use client';

import Link from 'next/link';
import { Descendo, Subindo } from '@marketize/ui/icones';
import { useEffect, useMemo, useState } from 'react';
import {
  BarraDeFiltros,
  Icone,
  Interruptor,
  Miniatura,
  NadaPendente,
  PERIODO_PERSONALIZADO,
  PainelDeNumeros,
  SeletorDeColunas,
  SeletorDePeriodo,
  Selo,
  Tabela,
  cn,
  useAvisos,
  type ColunaDeTabela,
  type FaixaDeDatas,
} from '@marketize/ui';
import {
  ROTULO_DO_PERIODO,
  emJanela,
  valorEmReais,
  type MetricasPorPeriodo,
  type Campanha,
  type EstadoDaCampanha,
  type PeriodoDeRelatorio,
} from '@marketize/core/dominio';

/**
 * As campanhas em linhas, com abas de estado e período — o formato que quem
 * tem loja já conhece de outro lugar.
 *
 * **Lei de Jakob, e ela decidiu cinco coisas aqui.** A pessoa passa o dia em
 * outros aplicativos e espera que este funcione como eles; quanto menos
 * vocabulário novo ela precisar aprender, mais cedo consegue fazer o que veio
 * fazer. Gerenciador de anúncios — Meta, Google, Mercado Livre — converge num
 * mesmo desenho, e fugir dele sem motivo cobra da pessoa um aprendizado que
 * não devolve nada:
 *
 * 1. **Linha, não cartão.** A grade de foto grande é o padrão de *galeria*
 *    (Netflix, Google Fotos). Ela também torna a comparação de números pior:
 *    números alinhados em coluna se comparam de relance, e números espalhados
 *    em cartões exigem varredura em zigue-zague.
 * 2. **Mas com miniatura.** É o que a Meta faz de verdade, e resolve o custo
 *    da tabela pura: o dono da padaria pensa "aquela do pão", não "Pão na
 *    chapa — bairro Savassi".
 * 3. **Uma lista com abas, não duas seções.** Separar "no ar" de "paradas"
 *    obriga a procurar em dois lugares e impede a comparação que mais
 *    importa — por que aquela está pausada e esta não.
 * 4. **Interruptor na linha, na própria coluna de status.** Pausar é o gesto
 *    mais frequente da tela, e exigir abrir a campanha para isso é dois
 *    cliques a mais em cima do que mais se repete. O interruptor **é** o
 *    status: ele mostra o estado e o muda no mesmo lugar, e uma coluna de
 *    selo ao lado seria a mesma informação duas vezes.
 * 5. **As colunas extras existem, escondidas por padrão.** Alcance,
 *    impressões e cliques ficam atrás do seletor de colunas — o mesmo lugar
 *    onde todo gerenciador as guarda. As cinco que abrem respondem "está
 *    valendo a pena?" e cabem num celular; as outras três respondem "por
 *    quê?", que é pergunta que se faz depois, e não todo dia.
 */
const PERIODOS = [
  { valor: 'hoje', rotulo: 'Hoje' },
  { valor: '7dias', rotulo: '7 dias' },
  { valor: '30dias', rotulo: '30 dias' },
  { valor: 'mes', rotulo: 'Este mês' },
];

/**
 * As colunas que a tabela abre mostrando.
 *
 * Não é "todas menos as que incomodam": é o conjunto que responde à pergunta
 * de todo dia. Abrir com as oito faria a primeira visita começar por uma
 * tabela que rola lateralmente — e a primeira impressão de uma tela de
 * números é o que decide se a pessoa volta a ela.
 */
const COLUNAS_PADRAO = ['campanha', 'status', 'gasto', 'resultados', 'custo'];

/**
 * A escolha de colunas sobrevive à navegação, guardada no navegador.
 *
 * Preferência que se perde ao trocar de tela é preferência que ninguém usa
 * duas vezes — a pessoa liga "Alcance", entra numa campanha, volta, e a
 * coluna sumiu. No dia do backend isto vira preferência da conta e passa a
 * valer em qualquer aparelho; até lá, o navegador é o lugar honesto.
 *
 * Leitura e escrita vão em `try`: em aba anônima, ou com dados de site
 * bloqueados, `localStorage` **lança** em vez de devolver vazio, e uma tela de
 * campanhas não pode deixar de renderizar por causa de uma preferência.
 */
const CHAVE_DE_COLUNAS = 'marketize:anuncios:colunas';

function lerColunasSalvas(): string[] | undefined {
  try {
    const cru = window.localStorage.getItem(CHAVE_DE_COLUNAS);
    if (cru === null) return undefined;

    const lido: unknown = JSON.parse(cru);
    if (!Array.isArray(lido) || !lido.every((item) => typeof item === 'string')) return undefined;

    return lido;
  } catch {
    return undefined;
  }
}

/** `AAAA-MM-DD` para `DD/MM`, que é como a data aparece ao lado de um número. */
function formatarData(iso: string): string {
  const [, mes, dia] = iso.split('-');
  return mes !== undefined && dia !== undefined ? `${dia}/${mes}` : iso;
}

/** Contagem com separador de milhar. Zero vira travessão, não "0". */
function contagem(n: number): string {
  return n > 0 ? n.toLocaleString('pt-BR') : '—';
}

const reais = (v: number) =>
  v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2 });

/**
 * O selo de quem **não** tem interruptor.
 *
 * Campanha em revisão não pode ser ligada nem desligada — não há o que pausar
 * no que ainda não subiu —, então a coluna de status mostra o estado em selo.
 * Para as demais, quem mostra o status é o próprio interruptor: ele já traz o
 * texto ao lado, e duas representações do mesmo estado na mesma linha é
 * redundância que ocupa coluna e faz a pessoa procurar qual das duas vale.
 */
/**
 * A variação na frase, com seta e sinal — nunca só a cor (§4, WCAG 1.4.1).
 *
 * Sobe nem sempre é bom: custo por resultado em alta é má notícia. Quem passa
 * a variação diz o que ela significa, como em `Metrica`; aqui o componente só
 * não repete o rótulo, porque a frase já o deu.
 */
function SinalDeVariacao({
  variacao,
}: {
  variacao: { valor: string; sentido: 'subiu' | 'desceu'; leitura: 'boa' | 'ruim' };
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 font-medium tabular-nums',
        variacao.leitura === 'boa' ? 'text-aprovado' : 'text-rejeitado',
      )}
    >
      <Icone de={variacao.sentido === 'subiu' ? Subindo : Descendo} tamanho="inline" />
      {variacao.sentido === 'subiu' ? '+' : '−'}
      {variacao.valor}
    </span>
  );
}

function seloDe(campanha: Campanha) {
  if (campanha.criadaPorAgente) return <Selo tom="pendente">Criada pelo agente</Selo>;
  return <Selo tom="pendente">Em revisão</Selo>;
}

/*
  As métricas chegam por prop e não por importação: este é um componente de
  cliente, e puxar a fonte daqui a arrastaria para o bundle do navegador. A
  página busca em `_dados/` e passa para baixo — a terceira das três regras do
  `_dados/README-fontes.md`.
*/
export function ListaDeCampanhas({
  campanhas,
  metricasPorPeriodo,
}: {
  campanhas: Campanha[];
  metricasPorPeriodo: MetricasPorPeriodo;
}) {
  const [periodo, setPeriodo] = useState<string>('7dias');
  const [faixa, setFaixa] = useState<FaixaDeDatas>({ de: '', ate: '' });
  const [filtro, setFiltro] = useState('todas');
  const [colunasVisiveis, setColunasVisiveis] = useState<string[]>(COLUNAS_PADRAO);

  // Lido depois da montagem, não na inicialização do estado: o servidor não
  // tem `localStorage`, e um estado inicial diferente entre servidor e
  // navegador é exatamente o que o React acusa como erro de hidratação.
  useEffect(() => {
    const salvas = lerColunasSalvas();
    if (salvas !== undefined) setColunasVisiveis(salvas);
  }, []);

  const mudarColunas = (chaves: string[]) => {
    setColunasVisiveis(chaves);
    try {
      window.localStorage.setItem(CHAVE_DE_COLUNAS, JSON.stringify(chaves));
    } catch {
      // Preferência não guardada é um incômodo; tela que não renderiza é um
      // defeito. A escolha continua valendo nesta sessão.
    }
  };

  // O estado vive aqui e não no fixture porque o interruptor precisa mudar a
  // tela na hora. Quando o backend chegar, isto vira cache do servidor.
  const [estados, setEstados] = useState<Record<string, EstadoDaCampanha>>(() =>
    Object.fromEntries(campanhas.map((c) => [c.id, c.estado])),
  );

  const avisar = useAvisos();

  const comEstado = useMemo(
    () => campanhas.map((c) => ({ ...c, estado: estados[c.id] ?? c.estado })),
    [campanhas, estados],
  );

  /**
   * A faixa personalizada cai nos números de 30 dias enquanto não há backend.
   *
   * É a aproximação honesta possível sobre fixtures — com dado real, a janela
   * vira um `where` sobre a data e cada faixa produz o próprio total. O que
   * **não** dá para fazer é a faixa não mudar nada: seletor que não altera
   * número é controle que mente, e foi por isso que as métricas passaram a
   * existir por período.
   */
  const chaveDoPeriodo: PeriodoDeRelatorio =
    periodo === PERIODO_PERSONALIZADO ? '30dias' : (periodo as PeriodoDeRelatorio);

  const metricas = metricasPorPeriodo[chaveDoPeriodo];

  /** O rótulo que acompanha cada número. A faixa à mão vira "de X até Y". */
  const janela =
    periodo === PERIODO_PERSONALIZADO && faixa.de !== '' && faixa.ate !== ''
      ? `de ${formatarData(faixa.de)} até ${formatarData(faixa.ate)}`
      : periodo === PERIODO_PERSONALIZADO
        ? 'escolha as datas'
        : ROTULO_DO_PERIODO[chaveDoPeriodo];

  const contagens = {
    todas: comEstado.length,
    ativa: comEstado.filter((c) => c.estado === 'ativa').length,
    pausada: comEstado.filter((c) => c.estado === 'pausada').length,
    em_revisao: comEstado.filter((c) => c.estado === 'em_revisao').length,
  };

  const visiveis = filtro === 'todas' ? comEstado : comEstado.filter((c) => c.estado === filtro);

  /**
   * Pausar e retomar direto da linha, sem confirmação.
   *
   * Pausar é reversível e é o gesto mais repetido da tela; perguntar "tem
   * certeza?" aqui é como se ensina alguém a clicar em sim sem ler, e isso
   * estraga a confirmação nas telas onde ela importa. A rede é o desfazer no
   * aviso, que é o padrão do próprio Gerenciador da Meta.
   */
  const alternar = (campanha: Campanha, ligar: boolean) => {
    const anterior = campanha.estado;
    const proximo: EstadoDaCampanha = ligar ? 'ativa' : 'pausada';

    setEstados((atual) => ({ ...atual, [campanha.id]: proximo }));

    avisar({
      tom: ligar ? 'sucesso' : 'atencao',
      mensagem: ligar ? `“${campanha.nome}” ativada` : `“${campanha.nome}” pausada`,
      detalhe: ligar
        ? 'Ela volta a gastar verba a partir de agora.'
        : 'Ela para de gastar agora. O que já foi investido continua contando nos resultados.',
      acao: {
        rotulo: 'Desfazer',
        aoAcionar: () => setEstados((atual) => ({ ...atual, [campanha.id]: anterior })),
      },
    });
  };

  const todasAsColunas: Array<ColunaDeTabela<Campanha>> = [
    {
      chave: 'campanha',
      rotulo: 'Campanha',
      fixa: true,
      celula: (campanha) => (
        <Link
          href={`/anuncios/${campanha.id}`}
          className="group flex items-center gap-3 rounded-campo foco-visivel"
        >
          {/* A miniatura é a pista que a tabela pura perderia: numa lista de
              nomes parecidos, a foto é como a pessoa reconhece a campanha. */}
          <span className="w-12 shrink-0">
            <Miniatura
              src={campanha.criativo}
              alt={`Criativo de ${campanha.nome}`}
              proporcao="quadrado"
            />
          </span>
          <span className="min-w-0">
            <span className="block truncate font-medium text-ink group-hover:underline">
              {campanha.nome}
            </span>
            <span className="block truncate text-micro text-muted">
              anúncios {campanha.plataforma}
            </span>
          </span>
        </Link>
      ),
    },
    {
      chave: 'status',
      rotulo: 'Status',
      // Fixa junto do nome: é o controle que governa a linha, e escondê-lo
      // tiraria da tabela o gesto mais usado dela.
      fixa: true,
      celula: (campanha) =>
        campanha.estado === 'em_revisao' ? (
          seloDe(campanha)
        ) : (
          <Interruptor
            rotulo={`Manter “${campanha.nome}” ativa`}
            rotuloOculto
            ligado={campanha.estado === 'ativa'}
            aoAlternar={(ligar) => alternar(campanha, ligar)}
            textoLigado="Ativo"
            textoDesligado="Pausada"
          />
        ),
    },
    {
      chave: 'gasto',
      rotulo: 'Gasto',
      numerica: true,
      celula: (c) => metricas[c.id]?.gasto ?? '—',
    },
    {
      chave: 'resultados',
      rotulo: 'Resultados',
      numerica: true,
      secundaria: true,
      celula: (c) => contagem(metricas[c.id]?.resultados ?? 0),
    },
    {
      chave: 'custo',
      rotulo: 'Custo por resultado',
      numerica: true,
      celula: (c) => metricas[c.id]?.custoPorResultado ?? '—',
    },
    {
      chave: 'alcance',
      rotulo: 'Alcance',
      numerica: true,
      secundaria: true,
      celula: (c) => contagem(metricas[c.id]?.alcance ?? 0),
    },
    {
      chave: 'impressoes',
      rotulo: 'Impressões',
      numerica: true,
      secundaria: true,
      celula: (c) => contagem(metricas[c.id]?.impressoes ?? 0),
    },
    {
      chave: 'cliques',
      rotulo: 'Cliques',
      numerica: true,
      secundaria: true,
      celula: (c) => contagem(metricas[c.id]?.cliques ?? 0),
    },
  ];

  const colunas = todasAsColunas.filter(
    (coluna) => coluna.fixa === true || colunasVisiveis.includes(coluna.chave),
  );

  return (
    <div className="flex flex-col gap-8">
      {/*
        O seletor de período abre a tela, junto do resumo, porque é ele que dá
        significado aos números: "232 resultados" sem janela declarada não
        responde nada.
      */}
      <div className="flex flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="text-secao font-semibold text-ink">Resumo</h2>
          <SeletorDePeriodo
            opcoes={PERIODOS}
            ativo={periodo}
            aoEscolher={setPeriodo}
            faixa={faixa}
            aoMudarFaixa={setFaixa}
          />
        </div>

        <Resumo
          campanhas={comEstado}
          periodo={chaveDoPeriodo}
          janela={janela}
          metricasPorPeriodo={metricasPorPeriodo}
        />
      </div>

      <div className="flex flex-col gap-4">
        {/*
          Filtro e colunas na mesma linha, nas duas pontas: os dois governam a
          tabela logo abaixo, e separá-los faria procurar em dois cantos da
          tela pelo mesmo tipo de ajuste. A ponta direita é a convenção — é
          onde o controle de colunas mora em todo gerenciador.
        */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <BarraDeFiltros
            rotulo="Filtrar campanhas por estado"
            opcoes={[
              { valor: 'todas', rotulo: 'Todas', contagem: contagens.todas },
              { valor: 'ativa', rotulo: 'Ativas', contagem: contagens.ativa },
              { valor: 'pausada', rotulo: 'Pausadas', contagem: contagens.pausada },
              { valor: 'em_revisao', rotulo: 'Em revisão', contagem: contagens.em_revisao },
            ]}
            ativo={filtro}
            aoEscolher={setFiltro}
          />

          <SeletorDeColunas
            colunas={todasAsColunas}
            visiveis={colunasVisiveis}
            aoMudar={mudarColunas}
            padrao={COLUNAS_PADRAO}
          />
        </div>

        <Tabela
          rotulo="Campanhas"
          colunas={colunas}
          itens={visiveis}
          chaveDe={(c) => c.id}
          vazio={
            <NadaPendente
              titulo={
                filtro === 'pausada'
                  ? 'Nenhuma campanha pausada'
                  : filtro === 'em_revisao'
                    ? 'Nada em revisão'
                    : 'Nenhuma campanha ativa'
              }
              descricao="Use as abas acima para ver as campanhas nos outros estados."
            />
          }
        />
      </div>
    </div>
  );
}

/**
 * Os quatro números do topo, somados no período escolhido.
 *
 * Somados aqui e não guardados no fixture: um total que não bate com a soma
 * das linhas é o defeito mais difícil de perceber numa tela de dinheiro, e
 * derivar é a única forma de os dois não divergirem.
 *
 * **Por que estes quatro.** Alcance responde "quanta gente viu"; gasto
 * responde "quanto saiu", com o previsto logo ao lado — é a comparação que o
 * dono do negócio faz de cabeça e que nenhuma outra tela mostrava junto;
 * resultados responde "o que voltou"; custo por resultado é a divisão que
 * decide se vale continuar.
 *
 * **Sem "Ativas".** A barra de filtros logo abaixo já traz "Ativas 2" na aba,
 * e pela mesma razão que fez o selo de status sair da tabela quando o
 * interruptor passou a dizer o mesmo: contar duas vezes na mesma tela obriga a
 * pessoa a conferir se os dois números batem.
 */
function Resumo({
  campanhas,
  periodo,
  janela,
  metricasPorPeriodo,
}: {
  campanhas: Campanha[];
  periodo: PeriodoDeRelatorio;
  /** O rótulo da janela, já montado — inclui a faixa escolhida à mão. */
  janela: string;
  metricasPorPeriodo: MetricasPorPeriodo;
}) {
  const metricas = metricasPorPeriodo[periodo];

  const gasto = campanhas.reduce((soma, c) => soma + valorEmReais(metricas[c.id]?.gasto ?? ''), 0);
  const resultados = campanhas.reduce((soma, c) => soma + (metricas[c.id]?.resultados ?? 0), 0);

  /**
   * O alcance somado é aproximação, e é assim que toda plataforma reporta
   * soma de alcance entre campanhas: quem viu duas campanhas conta duas
   * vezes. Deduplicar pessoa só a plataforma consegue. O rótulo "pessoas" no
   * apoio é o que segura a leitura no lugar certo.
   */
  const alcance = campanhas.reduce((soma, c) => soma + (metricas[c.id]?.alcance ?? 0), 0);

  /**
   * O previsto vem da verba de cada campanha — configuração, não relatório.
   * Só entram as que estão rodando ou paradas: somar a verba de uma campanha
   * em revisão prometeria um teto que ainda não foi aprovado.
   */
  const previsto = campanhas
    .filter((c) => c.estado === 'ativa' || c.estado === 'pausada')
    .reduce((soma, c) => soma + valorEmReais(c.verba), 0);

  const custo = resultados > 0 ? gasto / resultados : 0;

  // A variação vem da campanha de maior gasto no período: é a que domina o
  // custo médio, e inventar uma variação do agregado seria afirmar uma
  // tendência que ninguém calculou.
  const dominante = [...campanhas].sort(
    (a, b) => valorEmReais(metricas[b.id]?.gasto ?? '') - valorEmReais(metricas[a.id]?.gasto ?? ''),
  )[0];
  const variacao = dominante === undefined ? undefined : metricas[dominante.id]?.variacao;

  return (
    <section aria-label={`Resumo das campanhas — ${janela}`}>
      {/*
        Mesma forma da home: um número herói e o resto como contexto dele.
        Quatro métricas de peso igual não diziam qual olhar primeiro, e aqui o
        gasto é o que a pessoa sente — os outros três explicam o que ele
        comprou.

        O alcance sai do painel e vira linha da tabela, abaixo: ele é o número
        mais fraco dos quatro para decidir, e ocupava um quarto da faixa.
      */}
      <PainelDeNumeros
        destaque={{
          valor: reais(gasto),
          rotulo: `gastos ${emJanela(janela)}`,
          bruto: gasto,
          formato: 'dinheiro',
        }}
        apoio={
          resultados > 0 ? (
            <>
              Viraram <strong className="font-medium tabular-nums">{resultados} resultados</strong>,
              a <strong className="font-medium tabular-nums">{reais(custo)}</strong> cada
              {variacao === undefined ? null : (
                <>
                  {' '}
                  — <SinalDeVariacao variacao={variacao} />
                </>
              )}
              .
            </>
          ) : (
            <>Ainda sem resultados nesta janela.</>
          )
        }
        {...(previsto > 0
          ? {
              medidor: {
                de: Math.round(gasto),
                ate: Math.round(previsto),
                rotulo: 'Do previsto',
                descricao: `${reais(gasto)} de ${reais(previsto)} previstos`,
              },
            }
          : {})}
        {...(alcance > 0
          ? {
              rodape: (
                <p className="border-t border-line pt-4 text-apoio text-muted">
                  Alcançou{' '}
                  <strong className="font-medium text-ink tabular-nums">
                    {alcance.toLocaleString('pt-BR')} pessoas
                  </strong>{' '}
                  — somando as campanhas, então quem viu duas conta duas vezes.
                </p>
              ),
            }
          : {})}
      />
    </section>
  );
}
