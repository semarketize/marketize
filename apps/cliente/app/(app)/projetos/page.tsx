import Link from 'next/link';
import {
  Alerta,
  AreaCarregando,
  CabecalhoDePagina,
  CartaoDeMidia,
  EstadoVazio,
  GradeDeCartoes,
  SecaoDePagina,
  Selo,
  aparenciaDeBotao,
} from '@marketize/ui';
import { PROJETOS, type Projeto } from '@marketize/fixtures';
import { lerEstado, type PropsDePagina } from '../../_dev/estado';

export const metadata = { title: 'Projetos · Marketize' };

/**
 * A biblioteca — fluxo-e-navegacao.md §5.1 (revisão de 17/09/2026).
 *
 * Era a tela de campanhas; virou o lugar de **tudo que o negócio criou**. A
 * campanha foi para o Gerenciador de anúncios, que é onde se opera mídia paga,
 * e aqui ficou o trabalho: cada projeto reúne os criativos, o anúncio que
 * subiu e os posts que saíram dele.
 *
 * A separação se justifica pelo que ela deixa possível: existe projeto **sem
 * anúncio nenhum** — só criativo e post orgânico. Numa lista de campanhas, um
 * trabalho desses simplesmente não apareceria.
 */
function seloDe(projeto: Projeto) {
  if (projeto.estado === 'no_ar') return <Selo tom="aprovado">No ar</Selo>;
  if (projeto.estado === 'em_producao') return <Selo tom="pendente">Em produção</Selo>;
  return <Selo tom="neutro">Concluído</Selo>;
}

/** "2 criativos · 1 anúncio · 4 posts", sem os zeros. */
function resumoDe(projeto: Projeto): string {
  const partes = [
    projeto.criativos.length > 0 &&
      `${projeto.criativos.length} ${projeto.criativos.length === 1 ? 'criativo' : 'criativos'}`,
    projeto.campanhas.length > 0 &&
      `${projeto.campanhas.length} ${projeto.campanhas.length === 1 ? 'anúncio' : 'anúncios'}`,
    projeto.posts > 0 && `${projeto.posts} ${projeto.posts === 1 ? 'post' : 'posts'}`,
  ].filter((parte): parte is string => typeof parte === 'string');

  // Um projeto recém-criado ainda não produziu nada, e "0 criativos · 0
  // anúncios" seria três zeros dizendo a mesma coisa que uma frase diz melhor.
  return partes.length === 0 ? 'Ainda sem nada dentro' : partes.join(' · ');
}

export default async function Projetos({ searchParams }: PropsDePagina) {
  const estado = lerEstado(await searchParams);

  if (estado === 'carregando') return <ProjetosCarregando />;
  if (estado === 'erro') return <ProjetosComErro />;
  if (estado === 'vazio') return <ProjetosVazio />;

  const emAndamento = PROJETOS.filter((p) => p.estado !== 'concluido');
  const concluidos = PROJETOS.filter((p) => p.estado === 'concluido');

  return (
    <div className="flex flex-col gap-12">
      <CabecalhoDePagina
        titulo="Projetos"
        descricao="Tudo que já foi criado para o seu negócio, reunido por trabalho."
        acao={
          <Link href="/solicitacoes/nova" className={aparenciaDeBotao({ variante: 'primaria' })}>
            Novo projeto
          </Link>
        }
      />

      <SecaoDePagina titulo="Em andamento" descricao="O que ainda está rendendo alguma coisa.">
        <GradeDeCartoes>
          {emAndamento.map((projeto) => (
            <CartaoDoProjeto key={projeto.id} projeto={projeto} />
          ))}
        </GradeDeCartoes>
      </SecaoDePagina>

      {concluidos.length > 0 ? (
        <SecaoDePagina
          titulo="Concluídos"
          descricao="Encerrados, mas o que eles produziram continua aqui."
        >
          <GradeDeCartoes>
            {concluidos.map((projeto) => (
              <CartaoDoProjeto key={projeto.id} projeto={projeto} />
            ))}
          </GradeDeCartoes>
        </SecaoDePagina>
      ) : null}
    </div>
  );
}

function CartaoDoProjeto({ projeto }: { projeto: Projeto }) {
  return (
    <CartaoDeMidia
      titulo={projeto.nome}
      descricao={projeto.objetivo}
      imagem={projeto.capa}
      alt={`Capa do projeto ${projeto.nome}`}
      href={`/projetos/${projeto.id}`}
      Link={Link}
      selo={seloDe(projeto)}
      rodape={<p className="text-apoio text-muted tabular-nums">{resumoDe(projeto)}</p>}
    />
  );
}

function ProjetosVazio() {
  return (
    <div className="flex flex-col gap-12">
      <CabecalhoDePagina
        titulo="Projetos"
        descricao="Tudo que já foi criado para o seu negócio, reunido por trabalho."
      />

      <EstadoVazio
        titulo="Nenhum projeto ainda"
        descricao="Cada pedido que você faz vira um projeto aqui, com os criativos, os anúncios e os posts que saíram dele — para você não precisar caçar depois onde cada coisa foi parar."
        acao={
          <Link href="/solicitacoes/nova" className={aparenciaDeBotao({ variante: 'primaria' })}>
            Criar o primeiro projeto
          </Link>
        }
        previa={
          <GradeDeCartoes>
            {[0, 1, 2].map((i) => (
              <CartaoDeMidia key={i} titulo="" carregando />
            ))}
          </GradeDeCartoes>
        }
      />
    </div>
  );
}

function ProjetosCarregando() {
  return (
    <div className="flex flex-col gap-12">
      <CabecalhoDePagina
        titulo="Projetos"
        descricao="Tudo que já foi criado para o seu negócio, reunido por trabalho."
      />

      <AreaCarregando rotulo="Carregando seus projetos">
        <GradeDeCartoes>
          {[0, 1, 2, 3].map((i) => (
            <CartaoDeMidia key={i} titulo="" carregando />
          ))}
        </GradeDeCartoes>
      </AreaCarregando>
    </div>
  );
}

function ProjetosComErro() {
  return (
    <div className="flex flex-col gap-12">
      <CabecalhoDePagina titulo="Projetos" />

      <Alerta tom="erro">
        Não conseguimos carregar seus projetos agora. O que já foi criado continua salvo — tente de
        novo em instantes.
      </Alerta>
    </div>
  );
}
