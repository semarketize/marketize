import Link from 'next/link';
import {
  Alerta,
  AreaCarregando,
  CabecalhoDePagina,
  CartaoDeMidia,
  Destaque,
  Esqueleto,
  EstadoVazio,
  GradeDeCartoes,
  SecaoDePagina,
  VoltarPara,
  elo,
} from '@marketize/ui';
import { cursos, cursosRecentes } from '../../_dados/cursos';
import { lerEstado, type PropsDePagina } from '../../_dev/estado';
import { CartaoDoCurso, HeroiDeAprender, MedidorDaTrilha, Prateleira } from './Prateleira';

export const metadata = { title: 'Aprender · Marketize' };

/**
 * O portal de cursos — fluxo-e-navegacao.md §3, Fase 10.
 *
 * Herói, prateleiras e grade, no arranjo que a Netflix e as áreas de membros
 * popularizaram. Duas adaptações deliberadas ao que este sistema permite:
 *
 * **O `CabecalhoDePagina` fica, apesar de a Netflix não ter um.** Ele é o
 * `<h1>` e o alvo do `PularParaConteudo`. Uma página cujo primeiro elemento é
 * a foto de um curso não diz a quem usa leitor de tela em que tela entrou — o
 * herói faz o trabalho visual, o título faz o trabalho de marco.
 *
 * **A grade embaixo não é redundância das prateleiras.** O §1.11 exige que
 * nada crítico viva só dentro de um carrossel: prateleira é atalho, grade é
 * inventário. Todo curso publicado aparece na grade.
 *
 * Três agrupamentos e pronto. Inventar taxonomia — nível, trilha, tema — com
 * meia dúzia de cursos produz prateleiras de um item, que comunicam menos que
 * não ter prateleira.
 */
export default async function Aprender({ searchParams }: PropsDePagina) {
  const estado = lerEstado(await searchParams, 'cheio');

  if (estado === 'carregando') return <AprenderCarregando />;
  if (estado === 'erro') return <AprenderComErro />;

  const publicados = await cursos();
  if (estado === 'vazio' || publicados.length === 0) return <AprenderVazio />;

  const recentes = await cursosRecentes(4);

  return (
    <div className="flex flex-col gap-12">
      <VoltarPara href="/" Link={Link}>
        Início
      </VoltarPara>

      <CabecalhoDePagina
        titulo="Aprender"
        descricao="Entender o terreno enquanto os agentes trabalham."
      />

      {/*
        O herói e a prateleira "Continuar" dependem do progresso, que é estado
        de cliente — por isso saem de um componente próprio em vez de serem
        montados aqui. A página continua servidor e passa os cursos por prop.
      */}
      <HeroiDeAprender cursos={publicados} />

      <MedidorDaTrilha cursos={publicados} />

      <SecaoDePagina
        titulo="Adicionados recentemente"
        descricao={`${String(publicados.length)} cursos publicados.`}
      >
        <Prateleira rotulo="Cursos adicionados recentemente" cursos={recentes} />
      </SecaoDePagina>

      <SecaoDePagina
        titulo="Todos os cursos"
        descricao="Aulas curtas sobre o que faz um anúncio funcionar para negócio de bairro — e o que costuma queimar dinheiro."
      >
        <GradeDeCartoes>
          {publicados.map((curso) => (
            <CartaoDoCurso key={curso.id} curso={curso} />
          ))}
        </GradeDeCartoes>
      </SecaoDePagina>
    </div>
  );
}

function AprenderVazio() {
  return (
    <div className="flex flex-col gap-8">
      <VoltarPara href="/" Link={Link}>
        Início
      </VoltarPara>

      <CabecalhoDePagina titulo="Aprender" descricao="Entender o terreno enquanto você decide." />

      <EstadoVazio
        titulo="Os cursos estão sendo preparados"
        descricao="Aulas curtas sobre o que faz um anúncio funcionar para negócio de bairro — e o que costuma queimar dinheiro. Enquanto isso, o caminho mais curto para um resultado é responder o questionário e ver o que os agentes propõem."
        acao={
          <Link href="/" className={elo}>
            Ver o que falta para colocar no ar
          </Link>
        }
        previa={
          <GradeDeCartoes>
            {[0, 1, 2, 3].map((i) => (
              <CartaoDeMidia key={i} titulo="" proporcao="paisagem" carregando />
            ))}
          </GradeDeCartoes>
        }
      />
    </div>
  );
}

function AprenderCarregando() {
  return (
    <AreaCarregando rotulo="Carregando os cursos">
      <div className="flex flex-col gap-12">
        <div className="flex flex-col gap-3">
          <Esqueleto className="h-8 w-40" />
          <Esqueleto className="h-4 w-80 max-w-full" />
        </div>

        {/* O esqueleto tem a forma do resultado (§4): a faixa do herói primeiro,
            depois a grade — que é o que domina a tela. */}
        <Destaque carregando titulo="" />

        <GradeDeCartoes>
          {[0, 1, 2].map((i) => (
            <CartaoDeMidia key={i} titulo="" proporcao="paisagem" carregando />
          ))}
        </GradeDeCartoes>
      </div>
    </AreaCarregando>
  );
}

function AprenderComErro() {
  return (
    <div className="flex max-w-(--medida-largura-de-leitura) flex-col gap-6">
      <VoltarPara href="/" Link={Link}>
        Início
      </VoltarPara>

      <CabecalhoDePagina titulo="Aprender" />

      <Alerta tom="erro">
        Não consegui carregar os cursos. Seu progresso está guardado e volta assim que a conexão
        voltar.
      </Alerta>
    </div>
  );
}
