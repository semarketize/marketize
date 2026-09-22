import Link from 'next/link';
import {
  Alerta,
  AreaCarregando,
  CabecalhoDePagina,
  CartaoDeMidia,
  Esqueleto,
  EstadoVazio,
  GradeDeCartoes,
  Medidor,
  SecaoDePagina,
  Selo,
  elo,
} from '@marketize/ui';
import { AULAS } from '@marketize/fixtures';
import { lerEstado, type PropsDePagina } from '../../_dev/estado';

export const metadata = { title: 'Aprender · Marketize' };

const CONCLUIDAS = AULAS.reduce((soma, a) => soma + a.concluidas, 0);
const TOTAL = AULAS.reduce((soma, a) => soma + a.total, 0);

export default async function Aprender({ searchParams }: PropsDePagina) {
  const estado = lerEstado(await searchParams);

  if (estado === 'carregando') return <AprenderCarregando />;
  if (estado === 'erro') return <AprenderComErro />;
  if (estado === 'vazio') return <AprenderVazio />;

  return (
    <div className="flex flex-col gap-12">
      <CabecalhoDePagina
        titulo="Aprender"
        descricao="Entender o terreno enquanto os agentes trabalham."
      />

      {/*
        O progresso geral abre a tela, não cada card sozinho: o §3 (Zeigarnik)
        vale sobre a trilha inteira — é a sensação de trabalho inacabado que
        traz a pessoa de volta, e ela precisa de um número único para existir.
      */}
      <div className="max-w-(--medida-largura-de-cartao)">
        <Medidor
          rotulo="Sua trilha"
          de={CONCLUIDAS}
          ate={TOTAL}
          descricao={`${CONCLUIDAS} de ${TOTAL} aulas`}
        />
      </div>

      <SecaoDePagina
        titulo="Módulos"
        descricao="Aulas curtas sobre o que faz um anúncio funcionar para negócio de bairro — e o que costuma queimar dinheiro."
      >
        <GradeDeCartoes>
          {AULAS.map((aula) => (
            <CartaoDeMidia
              key={aula.id}
              titulo={aula.titulo}
              descricao={`${aula.modulo} · ${aula.duracao}`}
              imagem={aula.capa}
              alt={`Capa do módulo ${aula.modulo}`}
              proporcao="paisagem"
              // Apontava para `/aprender` — o card levava de volta à própria
              // lista. A rota de aula existia e era inalcançável pela
              // navegação: só chegava lá quem digitasse a URL.
              href={`/aprender/${aula.moduloSlug}/${aula.slug}`}
              Link={Link}
              selo={
                aula.concluidas === 0 ? (
                  <Selo tom="neutro">Não começou</Selo>
                ) : aula.concluidas === aula.total ? (
                  <Selo tom="aprovado">Concluído</Selo>
                ) : (
                  <Selo tom="pendente">Em andamento</Selo>
                )
              }
              rodape={
                <Medidor
                  rotulo={aula.modulo}
                  de={aula.concluidas}
                  ate={aula.total}
                  descricao={`${aula.concluidas} de ${aula.total}`}
                />
              }
            />
          ))}
        </GradeDeCartoes>
      </SecaoDePagina>
    </div>
  );
}

function AprenderVazio() {
  return (
    <div className="flex flex-col gap-8">
      <CabecalhoDePagina titulo="Aprender" descricao="Entender o terreno enquanto você decide." />

      <EstadoVazio
        titulo="Os conteúdos estão sendo preparados"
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
    <AreaCarregando rotulo="Carregando a trilha">
      <div className="flex flex-col gap-12">
        <div className="flex flex-col gap-3">
          <Esqueleto className="h-8 w-40" />
          <Esqueleto className="h-4 w-80 max-w-full" />
        </div>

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
      <CabecalhoDePagina titulo="Aprender" />

      <Alerta tom="erro">
        Não consegui carregar as aulas. Seu progresso está guardado e volta assim que a conexão
        voltar.
      </Alerta>
    </div>
  );
}
