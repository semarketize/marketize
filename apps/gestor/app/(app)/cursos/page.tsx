import {
  Alerta,
  AreaCarregando,
  CabecalhoDePagina,
  Esqueleto,
} from '@marketize/ui';
import { lerEstado, type PropsDePagina } from '../../_dev/estado';
import { ListaDeCursos, NovoCurso } from './ListaDeCursos';

export const metadata = { title: 'Cursos · Gestor' };

/**
 * O catálogo de conteúdo — onde os cursos que o cliente vê em `/aprender` são
 * criados e publicados.
 *
 * A lista e o botão de criar são clientes porque leem e escrevem na árvore do
 * `ProvedorDeCursos`. A página continua servidor e só resolve o estado da
 * tela.
 */
export default async function Cursos({ searchParams }: PropsDePagina) {
  const estado = lerEstado(await searchParams);

  if (estado === 'carregando') return <CursosCarregando />;
  if (estado === 'erro') return <CursosComErro />;

  return (
    <div className="flex flex-col gap-10">
      <CabecalhoDePagina
        titulo="Cursos"
        descricao="O que aparece em Aprender, no painel do cliente. Rascunho não é visível para ninguém de fora."
        acao={<NovoCurso />}
      />

      <ListaDeCursos />
    </div>
  );
}

function CursosCarregando() {
  return (
    <AreaCarregando rotulo="Carregando os cursos">
      <div className="flex flex-col gap-10">
        <div className="flex flex-col gap-3">
          <Esqueleto className="h-8 w-40" />
          <Esqueleto className="h-4 w-96 max-w-full" />
        </div>
        <Esqueleto className="h-10 w-72 rounded-controle" />
        <div className="flex flex-col gap-2">
          {[0, 1, 2].map((i) => (
            <Esqueleto key={i} className="h-16 w-full rounded-container" />
          ))}
        </div>
      </div>
    </AreaCarregando>
  );
}

function CursosComErro() {
  return (
    <div className="flex max-w-(--medida-largura-de-leitura) flex-col gap-6">
      <CabecalhoDePagina titulo="Cursos" />

      <Alerta tom="erro">
        Não consegui carregar o catálogo. Nenhum curso foi alterado — o que está publicado continua
        publicado no painel do cliente.
      </Alerta>
    </div>
  );
}
