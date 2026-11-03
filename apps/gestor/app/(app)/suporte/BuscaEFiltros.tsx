'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Campo, Seletor } from '@marketize/ui';
import type { FiltroDoSuporte as FiltroDeConversa } from '@marketize/core/dominio';

const ROTULO_DO_FILTRO: Record<FiltroDeConversa, string> = {
  todas: 'Todas as conversas',
  pediram_gente: 'Pediram alguém da equipe',
  com_a_equipe: 'Com a equipe agora',
  suspeitos: 'Parecem robô',
  clientes: 'Clientes',
  sem_cadastro: 'Sem cadastro',
  bloqueados: 'Números bloqueados',
};

const ESPERA_DA_BUSCA_EM_MS = 300;

/**
 * A busca e o filtro da lista — como a barra de busca do WhatsApp Web.
 *
 * **Os dois moram na URL**, e não em estado de componente. Abrir uma conversa
 * é navegar para outra rota, e o filtro que vivesse em memória se perderia no
 * clique; na URL, ele atravessa a navegação, o recarregar e o link copiado
 * para um colega.
 *
 * Filtro em `<select>`, e não em chips: são sete opções numa coluna de 24rem,
 * e sete chips quebrariam em três linhas, empurrando a lista para baixo da
 * dobra. O número de cada um vai no próprio rótulo.
 */
export function BuscaEFiltros({
  busca,
  filtro,
  contagem,
}: {
  busca: string;
  filtro: FiltroDeConversa;
  contagem: Record<FiltroDeConversa, number>;
}) {
  const router = useRouter();
  const caminho = usePathname();
  const [texto, setTexto] = useState(busca);
  const [, transicao] = useTransition();
  const espera = useRef<number | undefined>(undefined);

  // Outra aba ou o botão de voltar mudou a URL: o campo acompanha.
  useEffect(() => {
    setTexto(busca);
  }, [busca]);

  function navegar(novo: { busca?: string; filtro?: FiltroDeConversa }) {
    const parametros = new URLSearchParams();
    const q = (novo.busca ?? texto).trim();
    const f = novo.filtro ?? filtro;
    if (q !== '') parametros.set('q', q);
    if (f !== 'todas') parametros.set('filtro', f);
    const consulta = parametros.toString();
    transicao(() => {
      router.replace(consulta === '' ? caminho : `${caminho}?${consulta}`, { scroll: false });
    });
  }

  return (
    <div className="flex flex-col gap-3 border-b border-line p-4">
      <Campo
        rotulo="Buscar conversa"
        rotuloOculto
        type="search"
        placeholder="Nome, negócio ou telefone"
        value={texto}
        autoComplete="off"
        onChange={(evento) => {
          const valor = evento.target.value;
          setTexto(valor);
          window.clearTimeout(espera.current);
          espera.current = window.setTimeout(() => {
            navegar({ busca: valor });
          }, ESPERA_DA_BUSCA_EM_MS);
        }}
      />
      <Seletor
        rotulo="Mostrar"
        rotuloOculto
        value={filtro}
        opcoes={(Object.keys(ROTULO_DO_FILTRO) as FiltroDeConversa[]).map((valor) => ({
          valor,
          rotulo: `${ROTULO_DO_FILTRO[valor]} (${String(contagem[valor])})`,
        }))}
        onChange={(evento) => {
          navegar({ filtro: evento.target.value as FiltroDeConversa });
        }}
      />
    </div>
  );
}
