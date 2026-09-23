import Link from 'next/link';
import {
  Alerta,
  AreaCarregando,
  CabecalhoDePagina,
  CartaoDeMidia,
  Esqueleto,
  EstadoVazio,
  GradeDeCartoes,
  Metrica,
  SecaoDePagina,
  Selo,
  elo,
} from '@marketize/ui';
import {
  CAMPANHAS,
  CRIATIVOS,
  OBJETIVOS,
  OFERTAS,
  POSTS_DO_INSTAGRAM,
  type Campanha,
} from '@marketize/fixtures';
import { lerEstado, type PropsDePagina } from '../../_dev/estado';
import { EloDeAjuda } from '../PedirAjuda';
import { CriarCampanha } from './CriarCampanha';

/**
 * A verba do mês e o quanto dela já está comprometido.
 *
 * Em número, não na string formatada que o fixture entrega: o passo da verba
 * no assistente precisa **somar** e **comparar** para mostrar quanto sobra e
 * onde está o teto de 20% do ADR-0006. Somar `"R$ 2.000,00"` é impossível.
 *
 * Quando o backend chegar, os dois vêm da API — e o invariante do projeto diz
 * que o valor que alimenta o fee é sempre verificado por API, nunca informado
 * pelo cliente.
 */
const VERBA_MENSAL = 2000;

/**
 * A faixa do fee sobre a verba.
 *
 * **A base de cálculo é a Q6, ainda aberta no `CLAUDE.md`**: verba aportada,
 * orçamento planejado ou gasto realizado. Aqui o fee incide sobre a verba que
 * a pessoa declara no assistente, que é a leitura mais simples das três. Se a
 * decisão for gasto realizado, este número vira estimativa e o texto do resumo
 * precisa dizer isso — a linha da memória de cálculo é o lugar.
 */
const FAIXA_DE_FEE = 0.2;
const COMPROMETIDO = CAMPANHAS.filter((c) => c.estado === 'ativa').reduce((soma, c) => {
  const valor = Number.parseFloat(c.verba.replace(/[^\d,]/g, '').replace(',', '.'));
  return soma + (Number.isFinite(valor) ? valor : 0);
}, 0);

export const metadata = { title: 'Gerenciador de anúncios · Marketize' };

/** O selo e seu texto. Estado nunca chega só por cor (§1.3). */
function seloDe(campanha: Campanha) {
  if (campanha.criadaPorAgente && campanha.estado === 'em_revisao')
    return <Selo tom="pendente">Criada pelo agente · aguarda você</Selo>;
  if (campanha.estado === 'ativa') return <Selo tom="aprovado">No ar</Selo>;
  if (campanha.estado === 'pausada') return <Selo tom="neutro">Pausada</Selo>;
  return <Selo tom="pendente">Em revisão</Selo>;
}

export default async function Campanhas({ searchParams }: PropsDePagina) {
  const estado = lerEstado(await searchParams);

  if (estado === 'carregando') return <CampanhasCarregando />;
  if (estado === 'erro') return <CampanhasComErro />;
  if (estado === 'vazio') return <CampanhasVazio />;

  const noAr = CAMPANHAS.filter((c) => c.estado === 'ativa');
  const resto = CAMPANHAS.filter((c) => c.estado !== 'ativa');

  return (
    <div className="flex flex-col gap-12">
      <CabecalhoDePagina
        titulo="Gerenciador de anúncios"
        descricao="O que está no ar, quanto custou e o que trouxe de retorno."
        acao={
          <CriarCampanha
            objetivos={OBJETIVOS}
            ofertas={OFERTAS}
            // Só os aprovados: oferecer um criativo não aprovado é oferecer
            // algo que a plataforma pode recusar depois, e a recusa chegaria
            // como erro sem causa aparente.
            criativos={CRIATIVOS.filter((c) => c.aprovado)}
            posts={POSTS_DO_INSTAGRAM}
            verbaMensal={VERBA_MENSAL}
            comprometido={COMPROMETIDO}
            faixaDeFee={FAIXA_DE_FEE}
          />
        }
      />

      {/*
        O resumo abre a tela porque a pergunta que traz alguém aqui é "está
        indo bem?", não "quais existem". A lista responde a segunda.
      */}
      <section aria-label="Resumo das campanhas" className="grade-de-cartoes">
        <Metrica rotulo="Gasto no mês" valor="R$ 1.231,30" apoio="de R$ 2.000,00" />
        <Metrica
          rotulo="Custo por resultado"
          valor="R$ 4,14"
          variacao="12%"
          sentido="desceu"
          leitura="boa"
          apoio="últimos 7 dias"
        />
        <Metrica rotulo="Resultados" valor="232" apoio="desde 01/09" />
        <Metrica rotulo="No ar" valor={String(noAr.length)} apoio={`de ${CAMPANHAS.length}`} />
      </section>

      {/*
        Duas seções em vez de uma lista filtrável: com quatro campanhas, um
        filtro é mais clique para o mesmo resultado. A barra de filtros entra
        quando a conta tiver volume que justifique.
      */}
      <SecaoDePagina titulo="No ar" descricao="Rodando agora, com verba sendo consumida.">
        <GradeDeCartoes>
          {noAr.map((campanha) => (
            <CartaoDeCampanha key={campanha.id} campanha={campanha} />
          ))}
        </GradeDeCartoes>
      </SecaoDePagina>

      <SecaoDePagina titulo="Paradas e em revisão" descricao="Não consomem verba no momento.">
        <GradeDeCartoes>
          {resto.map((campanha) => (
            <CartaoDeCampanha key={campanha.id} campanha={campanha} />
          ))}
        </GradeDeCartoes>
      </SecaoDePagina>
    </div>
  );
}

function CartaoDeCampanha({ campanha }: { campanha: Campanha }) {
  return (
    <CartaoDeMidia
      titulo={campanha.nome}
      descricao={`${campanha.gasto} gastos de ${campanha.verba}`}
      imagem={campanha.criativo}
      alt={`Criativo da campanha ${campanha.nome}`}
      // Apontava para `/anuncios` — o cartão levava de volta à própria lista,
      // e a rota de detalhe só era alcançável digitando a URL.
      href={`/anuncios/${campanha.id}`}
      Link={Link}
      selo={seloDe(campanha)}
      rodape={
        <p className="text-apoio text-muted tabular-nums">
          {campanha.resultados > 0
            ? `${campanha.resultados} resultados · ${campanha.custoPorResultado} cada`
            : 'Ainda sem resultados'}{' '}
          · anúncios {campanha.plataforma}
        </p>
      }
    />
  );
}

function CampanhasVazio() {
  return (
    <div className="flex flex-col gap-8">
      {/*
        Sem "Criar campanha" aqui, de propósito. O vazio desta tela significa
        que a conta ainda não foi ativada — não há conta de anúncios conectada
        nem plano de mídia aprovado. Oferecer o assistente seria oferecer um
        caminho que termina em erro três passos adiante.
      */}
      <CabecalhoDePagina
        titulo="Gerenciador de anúncios"
        descricao="O que está no ar, quanto custou e o que trouxe de retorno."
      />

      {/* A ação é um link de verdade para o passo que destrava a tela, não um
          botão desabilitado. Botão que não faz nada ensina a desconfiar dos
          botões. A prévia mostra a forma do que vai chegar (§1.10). */}
      <EstadoVazio
        titulo="Nenhuma campanha ainda"
        descricao="Quando você aprovar o plano de mídia e conectar sua conta de anúncios, a primeira campanha aparece aqui — com gasto do dia, alcance e o que chegou de contato."
        acao={
          <Link href="/" className={elo}>
            Ver o que falta para colocar no ar
          </Link>
        }
        previa={
          <GradeDeCartoes>
            {[0, 1, 2, 3].map((i) => (
              <CartaoDeMidia key={i} titulo="" carregando />
            ))}
          </GradeDeCartoes>
        }
      />
    </div>
  );
}

function CampanhasCarregando() {
  return (
    <AreaCarregando rotulo="Carregando campanhas">
      <div className="flex flex-col gap-12">
        <div className="flex flex-col gap-3">
          <Esqueleto className="h-8 w-48" />
          <Esqueleto className="h-4 w-96 max-w-full" />
        </div>

        <div className="grade-de-cartoes">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="flex flex-col gap-2">
              <Esqueleto className="h-4 w-28" />
              <Esqueleto className="h-8 w-32" />
            </div>
          ))}
        </div>

        <GradeDeCartoes>
          {[0, 1, 2].map((i) => (
            <CartaoDeMidia key={i} titulo="" carregando />
          ))}
        </GradeDeCartoes>
      </div>
    </AreaCarregando>
  );
}

function CampanhasComErro() {
  return (
    <div className="flex max-w-(--medida-largura-de-leitura) flex-col gap-6">
      <CabecalhoDePagina titulo="Gerenciador de anúncios" />

      <Alerta tom="erro">
        Não consegui buscar os números na plataforma de anúncios. As campanhas continuam rodando
        normalmente — só o relatório desta tela está atrasado.
      </Alerta>

      <p className="text-corpo text-muted">
        Costuma se resolver sozinho em alguns minutos. Se continuar,{' '}
        <EloDeAjuda sobre="Erro ao carregar o relatório de anúncios" tipo="outro">
          avise a equipe
        </EloDeAjuda>
        .
      </p>
    </div>
  );
}
