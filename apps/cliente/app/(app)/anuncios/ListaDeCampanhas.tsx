'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import {
  BarraDeFiltros,
  Interruptor,
  Metrica,
  Miniatura,
  NadaPendente,
  SeletorDePeriodo,
  Selo,
  Tabela,
  useAvisos,
  type ColunaDeTabela,
} from '@marketize/ui';
import {
  METRICAS_POR_PERIODO,
  ROTULO_DO_PERIODO,
  type Campanha,
  type EstadoDaCampanha,
  type PeriodoDeRelatorio,
} from '@marketize/fixtures';

/**
 * As campanhas em linhas, com abas de estado e período — o formato que quem
 * tem loja já conhece de outro lugar.
 *
 * **Lei de Jakob, e ela decidiu quatro coisas aqui.** A pessoa passa o dia em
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
 * 4. **Interruptor na linha.** Pausar é o gesto mais frequente da tela, e
 *    exigir abrir a campanha para isso é dois cliques a mais em cima do que
 *    mais se repete.
 *
 * O que **não** veio junto do padrão: coluna de alcance, de impressões e de
 * CPM. Um gerenciador profissional mostra tudo porque quem o usa sabe o que
 * cada número significa; aqui as quatro colunas são as que respondem "está
 * valendo a pena?", e as outras só empurrariam essas para fora da tela.
 */
const PERIODOS = [
  { valor: 'hoje', rotulo: 'Hoje' },
  { valor: '7dias', rotulo: '7 dias' },
  { valor: '30dias', rotulo: '30 dias' },
  { valor: 'mes', rotulo: 'Este mês' },
];

/** O selo e seu texto. Estado nunca chega só por cor (§1.3). */
function seloDe(campanha: Campanha) {
  if (campanha.criadaPorAgente && campanha.estado === 'em_revisao')
    return <Selo tom="pendente">Criada pelo agente</Selo>;
  if (campanha.estado === 'ativa') return <Selo tom="aprovado">No ar</Selo>;
  if (campanha.estado === 'pausada') return <Selo tom="neutro">Pausada</Selo>;
  return <Selo tom="pendente">Em revisão</Selo>;
}

export function ListaDeCampanhas({ campanhas }: { campanhas: Campanha[] }) {
  const [periodo, setPeriodo] = useState<PeriodoDeRelatorio>('7dias');
  const [filtro, setFiltro] = useState('todas');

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

  const metricas = METRICAS_POR_PERIODO[periodo];

  const contagem = {
    todas: comEstado.length,
    ativa: comEstado.filter((c) => c.estado === 'ativa').length,
    pausada: comEstado.filter((c) => c.estado === 'pausada').length,
    em_revisao: comEstado.filter((c) => c.estado === 'em_revisao').length,
  };

  const visiveis =
    filtro === 'todas' ? comEstado : comEstado.filter((c) => c.estado === filtro);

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
      mensagem: ligar ? `“${campanha.nome}” voltou ao ar` : `“${campanha.nome}” pausada`,
      detalhe: ligar
        ? 'Ela volta a gastar verba a partir de agora.'
        : 'Ela para de gastar agora. O que já foi investido continua contando nos resultados.',
      acao: {
        rotulo: 'Desfazer',
        aoAcionar: () => setEstados((atual) => ({ ...atual, [campanha.id]: anterior })),
      },
    });
  };

  const colunas: Array<ColunaDeTabela<Campanha>> = [
    {
      chave: 'campanha',
      rotulo: 'Campanha',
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
    { chave: 'estado', rotulo: 'Estado', celula: (c) => seloDe(c) },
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
      celula: (c) => {
        const n = metricas[c.id]?.resultados ?? 0;
        return n > 0 ? String(n) : '—';
      },
    },
    {
      chave: 'custo',
      rotulo: 'Custo por resultado',
      numerica: true,
      celula: (c) => metricas[c.id]?.custoPorResultado ?? '—',
    },
    {
      chave: 'ligado',
      rotulo: 'No ar',
      celula: (campanha) =>
        // Em revisão não tem interruptor: não há o que pausar numa campanha
        // que ainda não subiu, e um controle que não faz nada é pior que
        // controle nenhum.
        campanha.estado === 'em_revisao' ? (
          <span className="text-micro text-muted">Aguardando</span>
        ) : (
          <Interruptor
            rotulo={`Manter “${campanha.nome}” no ar`}
            // O cabeçalho da coluna já diz "No ar"; o rótulo por extenso
            // ocuparia três linhas e dominaria a célula.
            rotuloOculto
            ligado={campanha.estado === 'ativa'}
            aoAlternar={(ligar) => alternar(campanha, ligar)}
            textoLigado="No ar"
            textoDesligado="Pausada"
          />
        ),
    },
  ];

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
            aoEscolher={(v) => setPeriodo(v as PeriodoDeRelatorio)}
          />
        </div>

        <Resumo campanhas={comEstado} periodo={periodo} />
      </div>

      <div className="flex flex-col gap-4">
        <BarraDeFiltros
          rotulo="Filtrar campanhas por estado"
          opcoes={[
            { valor: 'todas', rotulo: 'Todas', contagem: contagem.todas },
            { valor: 'ativa', rotulo: 'No ar', contagem: contagem.ativa },
            { valor: 'pausada', rotulo: 'Pausadas', contagem: contagem.pausada },
            { valor: 'em_revisao', rotulo: 'Em revisão', contagem: contagem.em_revisao },
          ]}
          ativo={filtro}
          aoEscolher={setFiltro}
        />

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
                    : 'Nenhuma campanha no ar'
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
 */
function Resumo({
  campanhas,
  periodo,
}: {
  campanhas: Campanha[];
  periodo: PeriodoDeRelatorio;
}) {
  const metricas = METRICAS_POR_PERIODO[periodo];
  const janela = ROTULO_DO_PERIODO[periodo];

  const numero = (texto: string) =>
    Number.parseFloat(texto.replace(/[^\d,]/g, '').replace(',', '.')) || 0;

  const gasto = campanhas.reduce((soma, c) => soma + numero(metricas[c.id]?.gasto ?? ''), 0);
  const resultados = campanhas.reduce((soma, c) => soma + (metricas[c.id]?.resultados ?? 0), 0);
  const noAr = campanhas.filter((c) => c.estado === 'ativa').length;

  const custo = resultados > 0 ? gasto / resultados : 0;

  // A variação vem da campanha de maior gasto no período: é a que domina o
  // custo médio, e inventar uma variação do agregado seria afirmar uma
  // tendência que ninguém calculou.
  const dominante = [...campanhas].sort(
    (a, b) => numero(metricas[b.id]?.gasto ?? '') - numero(metricas[a.id]?.gasto ?? ''),
  )[0];
  const variacao = dominante === undefined ? undefined : metricas[dominante.id]?.variacao;

  const reais = (v: number) =>
    v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2 });

  return (
    <section aria-label={`Resumo das campanhas — ${janela}`} className="grade-de-cartoes">
      <Metrica rotulo="Gasto" valor={reais(gasto)} apoio={janela} />
      <Metrica
        rotulo="Custo por resultado"
        valor={resultados > 0 ? reais(custo) : '—'}
        apoio={janela}
        {...(variacao !== undefined
          ? { variacao: variacao.valor, sentido: variacao.sentido, leitura: variacao.leitura }
          : {})}
      />
      <Metrica rotulo="Resultados" valor={String(resultados)} apoio={janela} />
      <Metrica rotulo="No ar" valor={String(noAr)} apoio={`de ${String(campanhas.length)}`} />
    </section>
  );
}
