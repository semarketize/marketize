import Link from 'next/link';
import {
  Alerta,
  AreaCarregando,
  CabecalhoDePagina,
  CartaoDeMidia,
  Esqueleto,
  EstadoVazio,
  GradeDeCartoes,
  elo,
} from '@marketize/ui';
import {
  CAMPANHAS,
  CRIATIVOS,
  OBJETIVOS,
  OFERTAS,
  POSTS_DO_INSTAGRAM,
} from '@marketize/fixtures';
import { lerEstado, type PropsDePagina } from '../../_dev/estado';
import { EloDeAjuda } from '../PedirAjuda';
import { CriarCampanha } from './CriarCampanha';
import { ListaDeCampanhas } from './ListaDeCampanhas';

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

export default async function Campanhas({ searchParams }: PropsDePagina) {
  const estado = lerEstado(await searchParams);

  if (estado === 'carregando') return <CampanhasCarregando />;
  if (estado === 'erro') return <CampanhasComErro />;
  if (estado === 'vazio') return <CampanhasVazio />;

  return (
    <div className="flex flex-col gap-10">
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
        Resumo, filtros e lista saem de um componente cliente: o período e o
        interruptor de cada linha mudam a tela na hora, e renderizados no
        servidor ficariam parados. A página continua servidor e só resolve o
        estado da tela.
      */}
      <ListaDeCampanhas campanhas={CAMPANHAS} />
    </div>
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

        {/* A forma do resultado (§4): quatro números e depois linhas de
            tabela — não mais uma grade de cartões. */}
        <div className="flex flex-col gap-2">
          {[0, 1, 2, 3].map((i) => (
            <Esqueleto key={i} className="h-16 w-full rounded-container" />
          ))}
        </div>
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
