'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import {
  AreaDeTexto,
  Botao,
  Campo,
  Card,
  Confirmacao,
  ControleDeOrdem,
  Dica,
  EnvioDeArquivo,
  Icone,
  Miniatura,
  Modal,
  Requisito,
  SecaoDePagina,
  Selo,
  TituloDeCard,
  cn,
  formatarDuracao,
  useAvisos,
  type ArquivoEscolhido,
} from '@marketize/ui';
import { Adicionar, Editar, LinkExterno, Ver } from '@marketize/ui/icones';
import { aulasDoCurso, duracaoDoCurso } from '@marketize/fixtures/cursos-puros';
import type { Curso, Modulo } from '@marketize/fixtures';
import { useCursos } from '../ProvedorDeCursos';

/**
 * O editor de um curso — identidade, conteúdo e publicação.
 *
 * **As imagens ficam inline e visíveis, não atrás de um "Editar".** O pedido
 * era poder adicionar banner em cada curso, e enterrar isso dentro de um modal
 * é a forma mais rápida de ninguém achar. Título, descrição e endereço, que
 * são três campos de texto, esses sim vão para um modal (ADR-0007).
 */
export function EditorDoCurso({ slug }: { slug: string }) {
  const { acharCurso } = useCursos();
  const curso = acharCurso(slug);

  // Pode acontecer depois de remover o curso noutra aba; a página de servidor
  // já trata o 404 do primeiro carregamento.
  if (curso === undefined) return null;

  return (
    <div className="flex flex-col gap-10">
      <Identidade curso={curso} />
      <Conteudo curso={curso} />
      <Publicacao curso={curso} />
    </div>
  );
}

/* ──────────────────────────────── Identidade ───────────────────────────── */

function Identidade({ curso }: { curso: Curso }) {
  const { atualizarCurso } = useCursos();
  const avisar = useAvisos();

  const trocarImagem = (campo: 'banner' | 'capa') => (arquivos: File[]) => {
    const arquivo = arquivos[0];
    if (arquivo === undefined) return;

    atualizarCurso(curso.id, { [campo]: URL.createObjectURL(arquivo) });
    avisar({
      tom: 'sucesso',
      mensagem: campo === 'banner' ? 'Banner atualizado' : 'Capa atualizada',
    });
  };

  return (
    <SecaoDePagina
      titulo="Identidade"
      descricao="O que o cliente vê antes de entrar no curso."
      acao={<DetalhesDoCurso curso={curso} />}
    >
      <div className="flex flex-col gap-6">
        <Card className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <TituloDeCard>Banner</TituloDeCard>
            <p className="text-apoio text-muted">
              Faixa larga do topo da página do curso. Proporção 3 por 1.
            </p>
          </div>

          <Miniatura
            {...(curso.banner !== ''
              ? { src: curso.banner, alt: `Banner de ${curso.titulo}` }
              : {})}
            proporcao="capa"
          />

          <EnvioDeArquivo
            rotulo="Trocar o banner"
            aceita="image/*"
            multiplo={false}
            arquivos={[]}
            aoEscolher={trocarImagem('banner')}
            aoRemover={() => {}}
          />
        </Card>

        <Card className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <TituloDeCard>Capa</TituloDeCard>
            <p className="text-apoio text-muted">O cartão nas prateleiras. Proporção 16 por 9.</p>
          </div>

          <div className="max-w-(--medida-largura-de-cartao)">
            <Miniatura
              {...(curso.capa !== '' ? { src: curso.capa, alt: `Capa de ${curso.titulo}` } : {})}
              proporcao="paisagem"
            />
          </div>

          <EnvioDeArquivo
            rotulo="Trocar a capa"
            aceita="image/*"
            multiplo={false}
            arquivos={[] as ArquivoEscolhido[]}
            aoEscolher={trocarImagem('capa')}
            aoRemover={() => {}}
          />
        </Card>
      </div>
    </SecaoDePagina>
  );
}

function DetalhesDoCurso({ curso }: { curso: Curso }) {
  const [aberto, setAberto] = useState(false);
  const [titulo, setTitulo] = useState(curso.titulo);
  const [descricao, setDescricao] = useState(curso.descricao);
  const campo = useRef<HTMLInputElement>(null);

  const { atualizarCurso } = useCursos();
  const avisar = useAvisos();

  const salvar = () => {
    atualizarCurso(curso.id, { titulo: titulo.trim(), descricao: descricao.trim() });
    setAberto(false);
    avisar({ tom: 'sucesso', mensagem: 'Detalhes do curso atualizados' });
  };

  return (
    <>
      <Botao variante="secundaria" onClick={() => setAberto(true)} aria-haspopup="dialog">
        <Icone de={Editar} tamanho="acao" />
        Editar detalhes
      </Botao>

      {aberto ? (
        <Modal
          aberto
          titulo="Detalhes do curso"
          aoFechar={() => setAberto(false)}
          fecharNoBackdrop={false}
          focoInicial={campo}
          tamanho="sm"
          acoes={
            <>
              <Botao variante="primaria" onClick={salvar} disabled={titulo.trim() === ''}>
                Salvar
              </Botao>
              <Botao variante="fantasma" onClick={() => setAberto(false)}>
                Cancelar
              </Botao>
            </>
          }
        >
          <div className="flex flex-col gap-6">
            <Campo
              ref={campo}
              rotulo="Título"
              required
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
            />
            <AreaDeTexto
              rotulo="Descrição"
              rows={3}
              limite={280}
              escrito={descricao.length}
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
            />

            {/*
              O endereço não é editável aqui, e isso é decisão. Mudá-lo depois
              de publicado quebra todo link já compartilhado — e um campo de
              texto no meio de um formulário de título e descrição não
              comunica esse peso. Quando for preciso, é fluxo próprio, com
              aviso.
            */}
            <p className="border-t border-line pt-5 text-apoio text-muted">
              Endereço: <span className="font-medium text-ink">/aprender/{curso.slug}</span>. Ele
              não muda por aqui — trocá-lo quebraria os links já compartilhados.
            </p>
          </div>
        </Modal>
      ) : null}
    </>
  );
}

/* ───────────────────────────────── Conteúdo ────────────────────────────── */

function Conteudo({ curso }: { curso: Curso }) {
  const { criarModulo } = useCursos();
  const [novo, setNovo] = useState('');
  const [criando, setCriando] = useState(false);
  const avisar = useAvisos();

  const aulas = aulasDoCurso(curso).length;

  return (
    <SecaoDePagina
      titulo="Conteúdo"
      descricao={`${String(curso.modulos.length)} ${curso.modulos.length === 1 ? 'módulo' : 'módulos'} · ${String(aulas)} ${aulas === 1 ? 'aula' : 'aulas'} · ${formatarDuracao(duracaoDoCurso(curso))}`}
    >
      <div className="flex flex-col gap-6">
        {curso.modulos.length === 0 ? (
          <Card>
            <p className="text-corpo text-muted">
              Nenhum módulo ainda. Um curso precisa de pelo menos um módulo com uma aula para poder
              ser publicado.
            </p>
          </Card>
        ) : (
          curso.modulos.map((modulo, indice) => (
            <BlocoDeModulo
              key={modulo.id}
              curso={curso}
              modulo={modulo}
              posicao={indice + 1}
              total={curso.modulos.length}
            />
          ))
        )}

        <Card className="flex flex-wrap items-end gap-4">
          <div className="min-w-0 flex-1">
            {/* `required` porque o botão ao lado fica desabilitado sem ele —
                sem a marca, o `Campo` escreveria "(opcional)" ao lado de um
                rótulo cujo campo vazio trava a ação. */}
            <Campo
              rotulo="Novo módulo"
              placeholder="Ler os resultados"
              required
              value={novo}
              onChange={(e) => setNovo(e.target.value)}
            />
          </div>
          {/* Secundário: a ação primária desta tela é publicar. */}
          <Botao
            variante="secundaria"
            carregando={criando}
            disabled={novo.trim() === ''}
            onClick={() => {
              setCriando(true);
              window.setTimeout(() => {
                criarModulo(curso.id, novo.trim());
                avisar({ tom: 'sucesso', mensagem: `Módulo “${novo.trim()}” criado` });
                setNovo('');
                setCriando(false);
              }, 300);
            }}
          >
            <Icone de={Adicionar} tamanho="acao" />
            Adicionar módulo
          </Botao>
        </Card>
      </div>
    </SecaoDePagina>
  );
}

function BlocoDeModulo({
  curso,
  modulo,
  posicao,
  total,
}: {
  curso: Curso;
  modulo: Modulo;
  posicao: number;
  total: number;
}) {
  const { moverModulo, removerModulo, criarAula, moverAula } = useCursos();
  const [removendo, setRemovendo] = useState(false);
  const [novaAula, setNovaAula] = useState('');
  const avisar = useAvisos();

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <TituloDeCard>
          Módulo {posicao} · {modulo.titulo}
        </TituloDeCard>

        <p className="text-apoio text-muted tabular-nums">
          {modulo.aulas.length} {modulo.aulas.length === 1 ? 'aula' : 'aulas'}
        </p>

        <div className="ml-auto flex items-center gap-2">
          <ControleDeOrdem
            rotuloDoItem={`Módulo “${modulo.titulo}”`}
            posicao={posicao}
            total={total}
            aoSubir={() => moverModulo(curso.id, modulo.id, -1)}
            aoDescer={() => moverModulo(curso.id, modulo.id, 1)}
          />

          <Botao variante="fantasma" tamanho="sm" onClick={() => setRemovendo(true)}>
            Remover
          </Botao>
        </div>
      </div>

      {modulo.aulas.length === 0 ? (
        <p className="text-apoio text-muted">
          Módulo vazio. Ele impede a publicação do curso até ter pelo menos uma aula.
        </p>
      ) : (
        <ol className="flex flex-col">
          {modulo.aulas.map((aula, indice) => (
            <li
              key={aula.id}
              className="flex flex-wrap items-center gap-3 border-b border-line py-3 last:border-b-0"
            >
              <span className="w-5 shrink-0 text-apoio text-muted tabular-nums">{indice + 1}</span>

              <Link
                href={`/cursos/${curso.slug}/${aula.slug}`}
                className="min-w-0 flex-1 rounded-campo text-corpo text-ink hover:underline foco-visivel"
              >
                {aula.titulo}
              </Link>

              {/* Aula sem vídeo é um estado que o gestor precisa ver: ela vai
                  ao ar como texto puro se ninguém notar. */}
              {aula.video === undefined ? <Selo tom="pendente">Sem vídeo</Selo> : null}

              <span className="shrink-0 text-apoio text-muted tabular-nums">
                {formatarDuracao(aula.duracaoEmMinutos)}
              </span>

              <ControleDeOrdem
                rotuloDoItem={`Aula “${aula.titulo}”`}
                posicao={indice + 1}
                total={modulo.aulas.length}
                aoSubir={() => moverAula(curso.id, modulo.id, aula.id, -1)}
                aoDescer={() => moverAula(curso.id, modulo.id, aula.id, 1)}
              />
            </li>
          ))}
        </ol>
      )}

      <div className="flex flex-wrap items-end gap-3 border-t border-line pt-4">
        <div className="min-w-0 flex-1">
          <Campo
            rotulo={`Nova aula em ${modulo.titulo}`}
            placeholder="O que é verba e o que é fee"
            required
            value={novaAula}
            onChange={(e) => setNovaAula(e.target.value)}
          />
        </div>
        <Botao
          variante="secundaria"
          disabled={novaAula.trim() === ''}
          onClick={() => {
            criarAula(curso.id, modulo.id, novaAula.trim());
            avisar({
              tom: 'sucesso',
              mensagem: `Aula “${novaAula.trim()}” criada`,
              detalhe: 'Abra a aula para escrever o resumo e apontar o vídeo.',
            });
            setNovaAula('');
          }}
        >
          <Icone de={Adicionar} tamanho="acao" />
          Adicionar aula
        </Botao>
      </div>

      <Confirmacao
        aberto={removendo}
        acao="Remover"
        objeto={`o módulo “${modulo.titulo}”`}
        descricao={
          modulo.aulas.length > 0
            ? `As ${String(modulo.aulas.length)} aulas dentro dele são removidas junto, e isso não tem como desfazer.`
            : 'O módulo está vazio, então nada de conteúdo se perde.'
        }
        aoConfirmar={() => {
          removerModulo(curso.id, modulo.id);
          setRemovendo(false);
          avisar({ tom: 'atencao', mensagem: `Módulo “${modulo.titulo}” removido` });
        }}
        aoFechar={() => setRemovendo(false)}
      />
    </Card>
  );
}

/* ──────────────────────────────── Publicação ───────────────────────────── */

/**
 * A lista de requisitos fica **acima** do botão, e é ela que explica o
 * desabilitado.
 *
 * Um "Publicar" cinza sem justificativa é o pior estado de botão: parece um
 * bloqueio que a pessoa causou e não sabe desfazer. Com os requisitos logo
 * acima, nenhuma `Dica` de explicação é necessária — a resposta já está na
 * tela.
 */
function Publicacao({ curso }: { curso: Curso }) {
  const { publicar, despublicar } = useCursos();
  const [despublicando, setDespublicando] = useState(false);
  const avisar = useAvisos();

  const temImagens = curso.banner !== '' && curso.capa !== '';
  const temDescricao = curso.descricao.trim().length > 20;
  const conteudoPronto = curso.modulos.length > 0 && curso.modulos.every((m) => m.aulas.length > 0);

  const pronto = temImagens && temDescricao && conteudoPronto;

  const requisitos = [
    {
      titulo: 'Banner e capa enviados',
      descricao: 'Sem eles a página do curso abre com um retângulo cinza no topo.',
      cumprido: temImagens,
    },
    {
      titulo: 'Descrição preenchida',
      descricao: 'É o que o cliente lê antes de decidir se entra no curso.',
      cumprido: temDescricao,
    },
    {
      titulo: 'Nenhum módulo vazio',
      descricao: 'Um módulo sem aula aparece como um título solto na lista.',
      cumprido: conteudoPronto,
    },
  ];

  return (
    <SecaoDePagina
      titulo={curso.estado === 'publicado' ? 'No ar' : 'Pronto para publicar'}
      descricao={
        curso.estado === 'publicado'
          ? 'Este curso está visível para todos os clientes.'
          : 'Enquanto estiver em rascunho, nenhum cliente consegue abrir este curso.'
      }
    >
      <Card className="flex flex-col gap-6">
        <ol className="flex flex-col gap-4">
          {requisitos.map((requisito, indice) => (
            <Requisito
              key={requisito.titulo}
              numero={indice + 1}
              titulo={requisito.titulo}
              descricao={requisito.descricao}
              estado={requisito.cumprido ? 'cumprido' : 'pendente'}
            />
          ))}
        </ol>

        <div className="flex flex-wrap items-center gap-4 border-t border-line pt-5">
          {curso.estado === 'publicado' ? (
            <>
              <Botao variante="perigo" onClick={() => setDespublicando(true)}>
                Despublicar
              </Botao>
              <Link
                href={`/aprender/${curso.slug}`}
                className={cn(
                  'inline-flex items-center gap-2 text-apoio text-muted hover:text-ink foco-visivel rounded-campo',
                )}
              >
                <Icone de={Ver} tamanho="acao" />
                Como o cliente vê
                <Icone de={LinkExterno} tamanho="inline" />
              </Link>
            </>
          ) : (
            <>
              <Dica texto={pronto ? 'Publicar o curso' : 'Faltam requisitos acima'}>
                <Botao
                  variante="primaria"
                  disabled={!pronto}
                  onClick={() => {
                    publicar(curso.id);
                    avisar({
                      tom: 'sucesso',
                      mensagem: `“${curso.titulo}” publicado`,
                      detalhe: 'Já aparece em Aprender, no painel dos clientes.',
                    });
                  }}
                >
                  Publicar curso
                </Botao>
              </Dica>

              {!pronto ? (
                <p className="text-apoio text-muted">
                  Cumpra os requisitos acima para poder publicar.
                </p>
              ) : null}
            </>
          )}
        </div>
      </Card>

      <Confirmacao
        aberto={despublicando}
        acao="Despublicar"
        objeto={`o curso “${curso.titulo}”`}
        descricao="Os clientes perdem o acesso na hora, inclusive quem está no meio de uma aula. O progresso de cada um fica guardado e volta se o curso for publicado de novo."
        aoConfirmar={() => {
          despublicar(curso.id);
          setDespublicando(false);
          avisar({
            tom: 'atencao',
            mensagem: `“${curso.titulo}” voltou para rascunho`,
            detalhe: 'Nenhum cliente consegue abrir o curso agora.',
          });
        }}
        aoFechar={() => setDespublicando(false)}
      />
    </SecaoDePagina>
  );
}
