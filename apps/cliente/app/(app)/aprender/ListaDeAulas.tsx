'use client';

import Link from 'next/link';
import {
  Icone,
  Selo,
  cn,
  formatarDuracao,
} from '@marketize/ui';
import { Aprovado } from '@marketize/ui/icones';
import { aulasDoCurso } from '@marketize/fixtures/cursos-puros';
import type { AulaNoCurso, Curso } from '@marketize/fixtures';
import { useProgresso } from './ProgressoDoAluno';

/**
 * Os módulos e as aulas de um curso — **lista aberta, não acordeão**.
 *
 * Quatro razões, e a terceira é a que fecha:
 *
 * 1. O `Acordeao` faz o trabalho contrário. O docblock dele diz que existe
 *    para "dizer qual é o próximo passo, não oferecer cinco". Esta tela é
 *    catálogo: a pergunta é "o que tem neste curso".
 * 2. Escala errada. O acordeão da Hotmart existe porque lá há vinte módulos;
 *    aqui são três a cinco, com ~15 linhas que cabem numa rolagem.
 * 3. **`inert` mata o Ctrl+F.** O `Acordeao` marca os painéis fechados como
 *    inertes — correto para o que ele é, e fatal aqui: achar a aula pelo nome
 *    é metade do que esta página serve.
 * 4. Quem volta de uma aula precisa vê-la na lista; num acordeão ela estaria
 *    dentro de um painel fechado.
 *
 * É componente cliente porque lê o progresso. O curso chega por prop, de um
 * componente de servidor.
 */
export function ListaDeAulas({
  curso,
  /** Destaca a aula aberta, quando a lista aparece dentro de uma delas. */
  aulaAtual,
  /** Mostra só o módulo da aula atual — o rodapé da página de aula. */
  apenasModuloDe,
}: {
  curso: Curso;
  aulaAtual?: string;
  apenasModuloDe?: string;
}) {
  const { concluida } = useProgresso();

  const todas = aulasDoCurso(curso);
  const moduloFoco =
    apenasModuloDe === undefined
      ? undefined
      : todas.find((item) => item.aula.slug === apenasModuloDe)?.modulo;

  const modulos = moduloFoco === undefined ? curso.modulos : [moduloFoco];

  return (
    <div className="flex flex-col gap-8">
      {modulos.map((modulo) => {
        const aulas = todas.filter((item) => item.modulo.id === modulo.id);
        const minutos = aulas.reduce((soma, item) => soma + item.aula.duracaoEmMinutos, 0);
        const numero = curso.modulos.findIndex((m) => m.id === modulo.id) + 1;

        return (
          <section key={modulo.id} className="flex flex-col gap-3">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h3 className="text-titulo-de-card font-medium text-ink">
                Módulo {numero} · {modulo.titulo}
              </h3>
              <p className="text-apoio text-muted tabular-nums">
                {aulas.length} {aulas.length === 1 ? 'aula' : 'aulas'} · {formatarDuracao(minutos)}
              </p>
            </div>

            {modulo.resumo !== undefined ? (
              <p className="max-w-[62ch] text-apoio text-muted">{modulo.resumo}</p>
            ) : null}

            {/* `<ol>` porque a ordem é o conteúdo: aula 3 vem depois da 2, e o
                leitor de tela anuncia "item 3 de 4" de graça. */}
            <ol className="flex flex-col">
              {aulas.map((item) => (
                <LinhaDeAula
                  key={item.aula.id}
                  curso={curso}
                  item={item}
                  atual={item.aula.slug === aulaAtual}
                  concluida={concluida(item.aula.id)}
                />
              ))}
            </ol>
          </section>
        );
      })}
    </div>
  );
}

function LinhaDeAula({
  curso,
  item,
  atual,
  concluida,
}: {
  curso: Curso;
  item: AulaNoCurso;
  atual: boolean;
  concluida: boolean;
}) {
  return (
    <li
      className={cn(
        'border-b border-line last:border-b-0',
        // Marca a aula aberta por fundo **e** selo: cor sozinha não transmite
        // estado (§2), e numa lista de títulos parecidos o realce sem rótulo
        // seria a única pista.
        atual && 'bg-signal-50',
      )}
    >
      <Link
        href={`/aprender/${curso.slug}/${item.aula.slug}`}
        {...(atual ? { 'aria-current': 'page' as const } : {})}
        className={cn(
          'alvo-de-toque flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-3.5',
          'transition-colors duration-(--movimento-rapido) ease-out hover:bg-mist',
          'foco-visivel [--foco-offset-local:-2px]',
        )}
      >
        <span className="w-6 shrink-0 text-apoio text-muted tabular-nums">
          {item.posicaoNoModulo}
        </span>

        <span className="min-w-0 flex-1 text-corpo text-ink">{item.aula.titulo}</span>

        {concluida ? (
          // Ícone **mais** texto: o certo verde sozinho não diz o que
          // significa, e ícone não carrega significado sozinho (§1.9).
          <span className="flex shrink-0 items-center gap-1.5 text-apoio text-aprovado">
            <Icone de={Aprovado} tamanho="acao" />
            Concluída
          </span>
        ) : atual ? (
          <Selo tom="automatico">Você está aqui</Selo>
        ) : null}

        <span className="shrink-0 text-apoio text-muted tabular-nums">
          {formatarDuracao(item.aula.duracaoEmMinutos)}
        </span>
      </Link>
    </li>
  );
}
