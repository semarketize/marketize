import Link from 'next/link';
import {
  Alerta,
  AreaCarregando,
  Avatar,
  Botao,
  CabecalhoDePagina,
  Card,
  CartaoDeAcao,
  CartaoDeMidia,
  Esqueleto,
  EstadoVazio,
  GradeDeCartoes,
  Icone,
  Medidor,
  SecaoDePagina,
  Selo,
  elo,
} from '@marketize/ui';
import { Conexao, Fee, Imagem, Seguir } from '@marketize/ui/icones';
import { CONTA_DEMO, CRIATIVOS } from '@marketize/fixtures';
import { lerEstado, type PropsDePagina } from '../../_dev/estado';

export const metadata = { title: 'Meu negócio · Marketize' };

/**
 * Hub, não página longa.
 *
 * Criativos, conta de anúncios e cobranças viraram rotas próprias — cada uma é
 * destino de link vindo de outra tela (`/ativar` aponta para duas delas), e um
 * link que cai no meio de uma página longa faz a pessoa procurar onde parou.
 *
 * O que sobra aqui é o que só existe no conjunto: quem é o negócio, o quanto
 * do contexto está preenchido, e o caminho para cada parte. O §3 (Proximidade)
 * diz para agrupar por espaço em branco antes de usar card — aqui o card é
 * necessário porque cada grupo é um destino separado, com fronteira real.
 */
export default async function MeuNegocio({ searchParams }: PropsDePagina) {
  const estado = lerEstado(await searchParams);

  if (estado === 'carregando') return <NegocioCarregando />;
  if (estado === 'erro') return <NegocioComErro />;
  if (estado === 'vazio') return <NegocioVazio />;

  const aprovados = CRIATIVOS.filter((c) => c.aprovado).length;

  return (
    <div className="flex flex-col gap-12">
      <CabecalhoDePagina
        titulo="Meu negócio"
        descricao="O que os agentes sabem sobre você. Corrija o que estiver errado — eles releem antes de cada plano."
        acao={
          <Link href="/comecar" className={elo}>
            Revisar as respostas
          </Link>
        }
      />

      <Card className="flex flex-wrap items-center gap-5">
        <Avatar nome={CONTA_DEMO.nome} tamanho="lg" />

        <div className="min-w-0 flex-1">
          <p className="text-secao font-semibold text-ink">{CONTA_DEMO.nome}</p>
          <p className="mt-1 text-apoio text-muted">
            {CONTA_DEMO.segmento} · {CONTA_DEMO.cidade} · cliente desde {CONTA_DEMO.desde}
          </p>
        </div>

        <div className="w-full max-w-(--medida-largura-de-cartao)">
          <Medidor rotulo="Contexto preenchido" de={8} ate={8} descricao="8 de 8 perguntas" />
        </div>
      </Card>

      <SecaoDePagina
        titulo="O que você administra aqui"
        descricao="Cada um abre numa tela própria, com o histórico junto."
      >
        <div className="grade-de-cartoes">
          <CartaoDeAcao
            titulo="Criativos"
            descricao={`${CRIATIVOS.length} fotos e vídeos, ${aprovados} aprovados para uso em anúncio.`}
            icone={Imagem}
            href="/negocio/criativos"
            Link={Link}
            selo={<Selo tom="aprovado">{aprovados} prontos</Selo>}
          />

          <CartaoDeAcao
            titulo="Conta de anúncios"
            descricao="A conexão com Meta e Google, e o teto de gasto que os agentes não ultrapassam."
            icone={Conexao}
            href="/configuracoes/conta-de-anuncios"
            Link={Link}
            selo={<Selo tom="pendente">Google pendente</Selo>}
          />

          <CartaoDeAcao
            titulo="Cobranças"
            descricao="Tudo que você já pagou de fee, com a memória de cálculo de cada mês."
            icone={Fee}
            href="/configuracoes/cobrancas"
            Link={Link}
          />
        </div>
      </SecaoDePagina>

      <SecaoDePagina
        titulo="Criativos recentes"
        descricao="O que os anúncios estão usando agora."
        acao={
          <Link href="/negocio/criativos" className={elo}>
            Ver todos
          </Link>
        }
      >
        <GradeDeCartoes>
          {CRIATIVOS.filter((c) => c.aprovado)
            .slice(0, 4)
            .map((criativo) => (
              <CartaoDeMidia
                key={criativo.id}
                titulo={criativo.nome}
                descricao={criativo.formato}
                imagem={criativo.imagem}
                alt={criativo.nome}
                href="/negocio/criativos"
                Link={Link}
                selo={<Selo tom="aprovado">Aprovado</Selo>}
              />
            ))}
        </GradeDeCartoes>
      </SecaoDePagina>
    </div>
  );
}

function NegocioVazio() {
  return (
    <div className="flex flex-col gap-8">
      <CabecalhoDePagina titulo="Meu negócio" descricao="O que os agentes sabem sobre você." />

      <EstadoVazio
        titulo="O contexto ainda não foi preenchido"
        descricao="São 8 perguntas em 3 blocos curtos. Você pode voltar e corrigir quando quiser: a versão anterior fica guardada, então dá para comparar o que mudou."
        acao={
          <Link href="/comecar" className={elo}>
            Responder o questionário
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

function NegocioCarregando() {
  return (
    <AreaCarregando rotulo="Carregando os dados do negócio">
      <div className="flex flex-col gap-12">
        <div className="flex flex-col gap-3">
          <Esqueleto className="h-8 w-52" />
          <Esqueleto className="h-4 w-96 max-w-full" />
        </div>
        <Esqueleto className="h-28 w-full rounded-container" />
        <div className="grade-de-cartoes">
          {[0, 1, 2].map((i) => (
            <Esqueleto key={i} className="h-40 w-full rounded-container" />
          ))}
        </div>
      </div>
    </AreaCarregando>
  );
}

function NegocioComErro() {
  return (
    <div className="flex max-w-(--medida-largura-de-leitura) flex-col gap-6">
      <CabecalhoDePagina titulo="Meu negócio" />

      <Alerta tom="erro">
        Não consegui carregar os dados do seu negócio. Nada foi perdido — o contexto e os criativos
        continuam guardados.
      </Alerta>

      <div className="flex flex-wrap items-center gap-4">
        <Botao variante="primaria">
          <Icone de={Seguir} tamanho="acao" />
          Tentar de novo
        </Botao>
        <Link href="/solicitacoes/nova" className={elo}>
          Avisar a equipe
        </Link>
      </div>
    </div>
  );
}
