'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import {
  AreaDeTexto,
  Botao,
  Campo,
  Card,
  Confirmacao,
  Dica,
  Icone,
  SecaoDePagina,
  Seletor,
  TituloDeCard,
  useAvisos,
} from '@marketize/ui';
import { Adicionar, Fechar } from '@marketize/ui/icones';
import type { Aula, Curso } from '@marketize/fixtures';
import { useCursos } from '../../ProvedorDeCursos';

/**
 * O editor de uma aula — **rota, não modal**.
 *
 * O critério é o ADR-0007 e o teto do `modal-do-sistema`, que o comentário no
 * CSS já resolve: `min(90dvh, 48rem)`, e passado isso "o conteúdo é documento
 * e o lugar dele é uma rota". Um resumo de cinco linhas mais uma lista
 * repetível de pontos passa fácil. Além disso, quem escreve uma aula quer a
 * aba aberta, o refresh seguro e o endereço mandável.
 */
export function EditorDaAula({
  cursoSlug,
  aulaSlug,
}: {
  cursoSlug: string;
  aulaSlug: string;
}) {
  const { acharCurso } = useCursos();
  const curso = acharCurso(cursoSlug);
  const modulo = curso?.modulos.find((m) => m.aulas.some((a) => a.slug === aulaSlug));
  const aula = modulo?.aulas.find((a) => a.slug === aulaSlug);

  if (curso === undefined || modulo === undefined || aula === undefined) return null;

  return <Formulario curso={curso} aula={aula} moduloId={modulo.id} />;
}

function Formulario({ curso, aula, moduloId }: { curso: Curso; aula: Aula; moduloId: string }) {
  const { atualizarAula, removerAula, moverAulaParaModulo } = useCursos();
  const router = useRouter();
  const avisar = useAvisos();

  const [titulo, setTitulo] = useState(aula.titulo);
  const [duracao, setDuracao] = useState(String(aula.duracaoEmMinutos));
  const [video, setVideo] = useState(aula.video ?? '');
  const [resumo, setResumo] = useState(aula.resumo);
  const [pontos, setPontos] = useState(aula.pontos.length > 0 ? aula.pontos : ['']);
  const [removendo, setRemovendo] = useState(false);
  const [salvando, setSalvando] = useState(false);

  const minutos = Number.parseInt(duracao, 10);
  const duracaoValida = Number.isFinite(minutos) && minutos > 0;

  const salvar = () => {
    setSalvando(true);
    window.setTimeout(() => {
      atualizarAula(curso.id, aula.id, {
        titulo: titulo.trim(),
        duracaoEmMinutos: minutos,
        resumo: resumo.trim(),
        pontos: pontos.map((p) => p.trim()).filter((p) => p !== ''),
        // Campo vazio significa "sem vídeo", que é um estado de verdade — a
        // lista do curso mostra o selo. Guardar a string vazia faria a aula
        // parecer ter vídeo.
        ...(video.trim() === '' ? { video: undefined } : { video: video.trim() }),
      });
      setSalvando(false);
      avisar({ tom: 'sucesso', mensagem: 'Aula salva' });
    }, 400);
  };

  return (
    <div className="flex max-w-(--medida-largura-de-leitura) flex-col gap-10">
      <SecaoDePagina titulo="A aula" descricao="É isto que o cliente lê e assiste.">
        <Card className="flex flex-col gap-6">
          <Campo
            rotulo="Título"
            required
            value={titulo}
            onChange={(e) => setTitulo(e.target.value)}
          />

          <div className="flex flex-wrap gap-6">
            <div className="min-w-[10rem] flex-1">
              <Campo
                rotulo="Duração em minutos"
                apoio="A página do curso soma estas durações."
                inputMode="numeric"
                required
                value={duracao}
                onChange={(e) => setDuracao(e.target.value)}
                {...(duracao !== '' && !duracaoValida
                  ? { erro: 'Precisa ser um número maior que zero.' }
                  : {})}
              />
            </div>

            <div className="min-w-[14rem] flex-1">
              {/*
                Mover a aula de módulo é um campo de formulário, e não um gesto
                de arrastar. É 100% acessível por teclado, por toque e por
                leitor de tela — exatamente o caso que drag-and-drop resolve
                pior. E como o módulo não está na URL, mover não quebra link
                nenhum.
              */}
              <Seletor
                rotulo="Módulo"
                apoio="Mover a aula para outro módulo não muda o endereço dela."
                opcoes={curso.modulos.map((m) => ({ valor: m.id, rotulo: m.titulo }))}
                value={moduloId}
                onChange={(e) => {
                  moverAulaParaModulo(curso.id, aula.id, e.target.value);
                  const destino = curso.modulos.find((m) => m.id === e.target.value);
                  avisar({
                    tom: 'sucesso',
                    mensagem: `Aula movida para “${destino?.titulo ?? 'outro módulo'}”`,
                  });
                }}
              />
            </div>
          </div>

          <Campo
            rotulo="Endereço do vídeo"
            apoio="Deixe em branco enquanto o vídeo não existe — a aula fica marcada como “Sem vídeo”."
            type="url"
            inputMode="url"
            placeholder="https://..."
            value={video}
            onChange={(e) => setVideo(e.target.value)}
          />
        </Card>
      </SecaoDePagina>

      <SecaoDePagina
        titulo="O essencial"
        descricao="Metade deste público assiste sem som, no balcão. Este texto é o que resolve para eles."
      >
        <Card className="flex flex-col gap-6">
          <AreaDeTexto
            rotulo="Resumo"
            apoio="Uma ou duas frases sobre o que a aula resolve."
            rows={4}
            limite={400}
            escrito={resumo.length}
            value={resumo}
            onChange={(e) => setResumo(e.target.value)}
          />

          <div className="flex flex-col gap-3">
            <TituloDeCard como="h3">Pontos</TituloDeCard>
            <p className="text-apoio text-muted">
              Três costuma ser o número certo. Cada um deve caber em duas linhas.
            </p>

            {pontos.map((ponto, indice) => (
              <div key={indice} className="flex items-end gap-2">
                <div className="min-w-0 flex-1">
                  <Campo
                    rotulo={`Ponto ${String(indice + 1)}`}
                    value={ponto}
                    onChange={(e) =>
                      setPontos((atual) =>
                        atual.map((p, i) => (i === indice ? e.target.value : p)),
                      )
                    }
                  />
                </div>

                {/* Botão só-ícone leva `aria-label` **e** dica (§1.9). */}
                <Dica texto="Remover ponto">
                  <button
                    type="button"
                    aria-label={`Remover o ponto ${String(indice + 1)}`}
                    onClick={() => setPontos((atual) => atual.filter((_, i) => i !== indice))}
                    disabled={pontos.length === 1}
                    className="alvo-de-toque mb-1 grid size-10 place-items-center rounded-controle border border-line text-muted transition-colors duration-(--movimento-rapido) ease-out hover:enabled:border-line-strong hover:enabled:text-ink disabled:opacity-40 foco-visivel"
                  >
                    <Icone de={Fechar} tamanho="acao" />
                  </button>
                </Dica>
              </div>
            ))}

            <Botao
              variante="fantasma"
              className="w-fit"
              onClick={() => setPontos((atual) => [...atual, ''])}
            >
              <Icone de={Adicionar} tamanho="acao" />
              Adicionar ponto
            </Botao>
          </div>
        </Card>
      </SecaoDePagina>

      <div className="flex flex-wrap items-center gap-4 border-t border-line pt-6">
        <Botao
          variante="primaria"
          carregando={salvando}
          onClick={salvar}
          disabled={titulo.trim() === '' || !duracaoValida}
        >
          Salvar aula
        </Botao>

        <Botao variante="perigo" onClick={() => setRemovendo(true)}>
          Remover aula
        </Botao>
      </div>

      <Confirmacao
        aberto={removendo}
        acao="Remover"
        objeto={`a aula “${aula.titulo}”`}
        descricao="O texto e a configuração dela somem, e isso não tem como desfazer. Quem já assistiu perde a marca de concluída."
        aoConfirmar={() => {
          removerAula(curso.id, aula.id);
          setRemovendo(false);
          avisar({ tom: 'atencao', mensagem: `Aula “${aula.titulo}” removida` });
          router.push(`/cursos/${curso.slug}`);
        }}
        aoFechar={() => setRemovendo(false)}
      />
    </div>
  );
}
