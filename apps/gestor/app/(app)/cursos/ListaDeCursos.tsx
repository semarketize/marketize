'use client';

import Link from 'next/link';
import { useMemo, useRef, useState } from 'react';
import {
  BarraDeFiltros,
  Botao,
  Campo,
  Icone,
  Miniatura,
  Modal,
  NadaPendente,
  Selo,
  Tabela,
  formatarDuracao,
  useAvisos,
  type ColunaDeTabela,
} from '@marketize/ui';
import { Adicionar } from '@marketize/ui/icones';
import { aulasDoCurso, duracaoDoCurso } from '@marketize/fixtures/cursos-puros';
import type { Curso } from '@marketize/fixtures';
import { useCursos } from './ProvedorDeCursos';
import { paraSlug } from './slug';

const COLUNAS: Array<ColunaDeTabela<Curso>> = [
  {
    chave: 'curso',
    rotulo: 'Curso',
    celula: (curso) => (
      // O link mora na célula de identidade, como em `/contas`: a `Tabela` não
      // torna a linha clicável, e envolver um `<tr>` num `<a>` é HTML inválido.
      <Link
        href={`/cursos/${curso.slug}`}
        className="group flex items-center gap-3 rounded-campo foco-visivel"
      >
        {/* Miniatura pequena reserva o espaço antes da imagem chegar, e é o
            lugar onde a falta de capa vira visível numa lista. */}
        <span className="w-16 shrink-0">
          <Miniatura
            {...(curso.capa !== '' ? { src: curso.capa, alt: `Capa de ${curso.titulo}` } : {})}
            proporcao="paisagem"
          />
        </span>
        <span className="min-w-0">
          <span className="block truncate font-medium text-ink group-hover:underline">
            {curso.titulo}
          </span>
          <span className="block truncate text-micro text-muted">/{curso.slug}</span>
        </span>
      </Link>
    ),
  },
  {
    chave: 'estado',
    rotulo: 'Estado',
    celula: (curso) =>
      curso.estado === 'publicado' ? (
        <Selo tom="aprovado">Publicado</Selo>
      ) : (
        <Selo tom="pendente">Rascunho</Selo>
      ),
  },
  {
    chave: 'conteudo',
    rotulo: 'Conteúdo',
    secundaria: true,
    celula: (curso) => {
      const modulos = curso.modulos.length;
      const aulas = aulasDoCurso(curso).length;
      return `${String(modulos)} ${modulos === 1 ? 'módulo' : 'módulos'} · ${String(aulas)} ${aulas === 1 ? 'aula' : 'aulas'}`;
    },
  },
  {
    chave: 'duracao',
    rotulo: 'Duração',
    secundaria: true,
    celula: (curso) => formatarDuracao(duracaoDoCurso(curso)),
  },
  {
    chave: 'atualizado',
    rotulo: 'Atualizado',
    secundaria: true,
    celula: (curso) => curso.atualizadoEm,
  },
];

export function ListaDeCursos() {
  const { cursos } = useCursos();
  const [filtro, setFiltro] = useState('todos');

  const publicados = cursos.filter((c) => c.estado === 'publicado').length;

  const visiveis = useMemo(
    () => (filtro === 'todos' ? cursos : cursos.filter((c) => c.estado === filtro)),
    [cursos, filtro],
  );

  return (
    <div className="flex flex-col gap-6">
      <BarraDeFiltros
        rotulo="Filtrar cursos por estado"
        opcoes={[
          { valor: 'todos', rotulo: 'Todos', contagem: cursos.length },
          { valor: 'publicado', rotulo: 'Publicados', contagem: publicados },
          { valor: 'rascunho', rotulo: 'Rascunhos', contagem: cursos.length - publicados },
        ]}
        ativo={filtro}
        aoEscolher={setFiltro}
      />

      <Tabela
        rotulo="Cursos"
        colunas={COLUNAS}
        itens={visiveis}
        chaveDe={(curso) => curso.id}
        vazio={
          <NadaPendente
            titulo={
              filtro === 'rascunho'
                ? 'Nenhum curso em rascunho'
                : filtro === 'publicado'
                  ? 'Nenhum curso publicado ainda'
                  : 'Nenhum curso criado'
            }
            descricao={
              filtro === 'publicado'
                ? 'Os cursos em rascunho ficam invisíveis para o cliente até alguém publicar.'
                : 'Cursos novos nascem em rascunho e só aparecem para o cliente depois de publicados.'
            }
          />
        }
      />
    </div>
  );
}

/**
 * Criar um curso — modal, pelo critério do ADR-0007.
 *
 * São três campos e o desfecho é navegar para o editor; enterrar isso numa
 * rota própria criaria um endereço que ninguém compartilha e que existe por
 * dez segundos.
 */
export function NovoCurso() {
  const [aberto, setAberto] = useState(false);
  const [titulo, setTitulo] = useState('');
  const [slug, setSlug] = useState('');
  const [descricao, setDescricao] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [slugEditado, setSlugEditado] = useState(false);
  const campoDoTitulo = useRef<HTMLInputElement>(null);

  const { criarCurso } = useCursos();
  const avisar = useAvisos();

  const fechar = () => {
    setAberto(false);
    setTitulo('');
    setSlug('');
    setDescricao('');
    setSlugEditado(false);
  };

  const criar = () => {
    setSalvando(true);
    window.setTimeout(() => {
      criarCurso({ titulo: titulo.trim(), slug, descricao: descricao.trim() });
      setSalvando(false);
      fechar();
      avisar({
        tom: 'sucesso',
        mensagem: `Curso “${titulo.trim()}” criado`,
        detalhe: 'Ele nasce em rascunho. Os clientes só veem depois de publicado.',
      });
    }, 500);
  };

  return (
    <>
      <Botao variante="primaria" onClick={() => setAberto(true)} aria-haspopup="dialog">
        <Icone de={Adicionar} tamanho="acao" />
        Novo curso
      </Botao>

      {aberto ? (
        <Modal
          aberto
          titulo="Novo curso"
          descricao="Ele nasce em rascunho — banner, módulos e aulas entram no editor, e nada aparece para o cliente antes de você publicar."
          aoFechar={fechar}
          fecharNoBackdrop={false}
          focoInicial={campoDoTitulo}
          tamanho="sm"
          acoes={
            <>
              <Botao
                variante="primaria"
                carregando={salvando}
                onClick={criar}
                disabled={titulo.trim() === '' || slug === ''}
              >
                Criar curso
              </Botao>
              <Botao variante="fantasma" onClick={fechar}>
                Cancelar
              </Botao>
            </>
          }
        >
          <div className="flex flex-col gap-6">
            <Campo
              ref={campoDoTitulo}
              rotulo="Título"
              required
              value={titulo}
              onChange={(e) => {
                setTitulo(e.target.value);
                // O endereço acompanha o título **só até alguém mexer nele**:
                // depois disso, continuar reescrevendo seria desfazer uma
                // decisão que a pessoa tomou de propósito.
                if (!slugEditado) setSlug(paraSlug(e.target.value));
              }}
            />

            <Campo
              rotulo="Endereço"
              apoio="É o fim da URL que o cliente abre. Depois de publicado, mudá-lo quebra os links já compartilhados."
              required
              value={slug}
              onChange={(e) => {
                setSlugEditado(true);
                setSlug(paraSlug(e.target.value));
              }}
              acessorio={<span className="pr-3 text-micro text-muted">/aprender/</span>}
            />

            <Campo
              rotulo="Descrição"
              apoio="Uma ou duas frases sobre o que a pessoa vai levar do curso."
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
            />
          </div>
        </Modal>
      ) : null}
    </>
  );
}
