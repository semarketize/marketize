'use client';

import Link from 'next/link';
import {
  CartaoDeMidia,
  Carrossel,
  Medidor,
  SecaoDePagina,
  Selo,
  aparenciaDeBotao,
  formatarDuracao,
  Destaque,
} from '@marketize/ui';
import {
  aulasDoCurso,
  cursosEmAndamentoEm,
  duracaoDoCurso,
  progressoDoCurso,
  retomarEm,
} from '@marketize/fixtures/cursos-puros';
import type { Curso } from '@marketize/fixtures';
import { useProgresso } from './ProgressoDoAluno';

/**
 * O cartão de um curso — a peça que aparece nas prateleiras e na grade.
 *
 * É cliente porque lê o progresso do contexto: o selo e o medidor mudam quando
 * a pessoa marca uma aula, e renderizados no servidor eles ficariam parados.
 *
 * Recebe o curso já resolvido por prop. Nenhum componente `'use client'` do
 * app cliente importa `CURSOS` — o catálogo cru inclui rascunhos, e levá-lo
 * para o navegador entregaria o conteúdo de um curso que ainda não foi ao ar
 * (ADR-0002).
 */
export function CartaoDoCurso({ curso }: { curso: Curso }) {
  const { progresso } = useProgresso();
  const { concluidas, total } = progressoDoCurso(curso, progresso);

  const aulas = aulasDoCurso(curso).length;
  const duracao = formatarDuracao(duracaoDoCurso(curso));

  return (
    <CartaoDeMidia
      titulo={curso.titulo}
      descricao={`${String(aulas)} ${aulas === 1 ? 'aula' : 'aulas'} · ${duracao}`}
      imagem={curso.capa}
      alt={`Capa do curso ${curso.titulo}`}
      proporcao="paisagem"
      href={`/aprender/${curso.slug}`}
      Link={Link}
      selo={
        concluidas === total ? (
          <Selo tom="aprovado">Concluído</Selo>
        ) : concluidas > 0 ? (
          <Selo tom="pendente">Em andamento</Selo>
        ) : undefined
      }
      // O medidor só aparece onde há o que medir. Numa grade de cursos não
      // começados, seis barras zeradas comunicam "nada aconteceu" seis vezes.
      {...(concluidas > 0
        ? {
            rodape: (
              // "Progresso" e não o título do curso: ele está na linha logo
              // acima, e repetir o nome dentro do próprio cartão gasta uma
              // linha para não dizer nada.
              <Medidor
                rotulo="Progresso"
                de={concluidas}
                ate={total}
                descricao={`${String(concluidas)} de ${String(total)} aulas`}
              />
            ),
          }
        : {})}
    />
  );
}

/**
 * Uma fileira de cursos.
 *
 * **Largura fixa por item, vinda do mesmo token da grade.** Sem isso, o cartão
 * de prateleira e o de grade teriam tamanhos diferentes na mesma tela, e a
 * página pareceria montada por duas pessoas. A 390px sobram uns 80px de
 * espiada do próximo, que é o sinal de "continua" sem precisar de gesto
 * nenhum.
 *
 * **Nada existe só aqui dentro.** O §1.11 é explícito: o que precisa ser visto
 * vai para uma grade. As prateleiras são atalho — a grade "Todos os cursos"
 * embaixo é o inventário, e todo curso aparece nela.
 */
export function Prateleira({ rotulo, cursos }: { rotulo: string; cursos: Curso[] }) {
  return (
    <Carrossel rotulo={rotulo}>
      {cursos.map((curso) => (
        <div key={curso.id} className="w-(--grade-largura-minima-de-cartao) shrink-0">
          <CartaoDoCurso curso={curso} />
        </div>
      ))}
    </Carrossel>
  );
}

/**
 * O herói e a prateleira "Continuar" — as duas peças que dependem do
 * progresso e por isso são cliente.
 *
 * `retomarEm` e `cursosEmAndamentoEm` recebem a lista de cursos por prop, e é
 * isso que permite chamá-las daqui: as versões que fecham sobre o catálogo
 * (`retomar`, `cursosEmAndamento`) trariam os rascunhos para o navegador.
 */
export function HeroiDeAprender({ cursos }: { cursos: Curso[] }) {
  const { progresso } = useProgresso();

  const alvo = retomarEm(cursos, progresso);
  const emAndamento = cursosEmAndamentoEm(cursos, progresso);

  if (alvo === undefined) return null;

  const { concluidas, total } = progressoDoCurso(alvo.curso, progresso);

  return (
    <div className="flex flex-col gap-12">
      <Destaque
        sobretitulo={alvo.novo ? 'Comece por aqui' : 'Continue de onde parou'}
        titulo={alvo.aula.titulo}
        descricao={`${alvo.curso.titulo} · ${alvo.modulo.titulo} · ${formatarDuracao(alvo.aula.duracaoEmMinutos)}`}
        imagem={alvo.curso.banner}
        alt={`Capa do curso ${alvo.curso.titulo}`}
        acao={
          // Navegar é `<a>` (§1.9). `aparenciaDeBotao` existe exatamente para
          // o caso em que o destino é endereço e o peso visual é de ação.
          <Link
            href={`/aprender/${alvo.curso.slug}/${alvo.aula.slug}`}
            className={aparenciaDeBotao({ variante: 'primaria', tamanho: 'lg' })}
          >
            {alvo.novo ? 'Começar a primeira aula' : 'Continuar'}
          </Link>
        }
        apoio={
          <Medidor
            rotulo={alvo.curso.titulo}
            de={concluidas}
            ate={total}
            descricao={`${String(concluidas)} de ${String(total)} aulas`}
          />
        }
      />

      {/* Omitida inteira quando vazia. Uma prateleira "Continuar" sem nada
          para continuar é uma pergunta sem resposta no topo da tela. */}
      {emAndamento.length > 0 ? (
        <SecaoDePagina titulo="Continuar" descricao="Cursos que você começou e não terminou.">
          <Prateleira rotulo="Cursos em andamento" cursos={emAndamento} />
        </SecaoDePagina>
      ) : null}
    </div>
  );
}

/**
 * O progresso somado de todos os cursos.
 *
 * Vive fora do herói porque responde a outra pergunta: o herói diz "o que
 * fazer agora", este diz "o quanto já andei". O §3 (Zeigarnik) é sobre o
 * trabalho inacabado que traz a pessoa de volta, e ele precisa de um número
 * único para existir.
 */
export function MedidorDaTrilha({ cursos }: { cursos: Curso[] }) {
  const { progresso } = useProgresso();

  const somado = cursos.reduce(
    (acumulado, curso) => {
      const { concluidas, total } = progressoDoCurso(curso, progresso);
      return { concluidas: acumulado.concluidas + concluidas, total: acumulado.total + total };
    },
    { concluidas: 0, total: 0 },
  );

  return (
    <div className="max-w-(--medida-largura-de-cartao)">
      <Medidor
        rotulo="Sua trilha"
        de={somado.concluidas}
        ate={somado.total}
        descricao={`${String(somado.concluidas)} de ${String(somado.total)} aulas em todos os cursos`}
      />
    </div>
  );
}
