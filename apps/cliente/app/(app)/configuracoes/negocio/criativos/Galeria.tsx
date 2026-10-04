'use client';

import { useState } from 'react';
import { BarraDeFiltros, EnvioDeArquivo, type ArquivoEscolhido } from '@marketize/ui';
import type { Criativo } from '@marketize/core/dominio';
import { GaleriaDePecas } from '../../../_componentes/GaleriaDePecas';

/**
 * A galeria de criativos do negócio.
 *
 * Cliente porque o filtro e o envio guardam estado local. É o único pedaço
 * interativo da tela — o resto de `/configuracoes/negocio` renderiza no servidor.
 *
 * O upload não sobe nada: entrega os arquivos e mostra a prévia. Storage
 * chega na Fase 1, com a imagem que entra pelo WhatsApp, e este upload liga na
 * Fase 8 — e um controle que finge ter salvado é pior que um que avisa.
 *
 * Os criativos chegam por prop: componente de cliente não alcança a fonte.
 */
export function Galeria({ criativos }: { criativos: Criativo[] }) {
  const [filtro, setFiltro] = useState('todos');
  const [novos, setNovos] = useState<ArquivoEscolhido[]>([]);

  const aprovados = criativos.filter((c) => c.aprovado);
  const emRevisao = criativos.filter((c) => !c.aprovado);

  const visiveis =
    filtro === 'aprovados' ? aprovados : filtro === 'revisao' ? emRevisao : criativos;

  return (
    <div className="flex flex-col gap-6">
      <BarraDeFiltros
        rotulo="Filtrar criativos por situação"
        opcoes={[
          { valor: 'todos', rotulo: 'Todos', contagem: criativos.length },
          { valor: 'aprovados', rotulo: 'Aprovados', contagem: aprovados.length },
          { valor: 'revisao', rotulo: 'Em revisão', contagem: emRevisao.length },
        ]}
        ativo={filtro}
        aoEscolher={setFiltro}
      />

      <GaleriaDePecas criativos={visiveis} />

      <EnvioDeArquivo
        rotulo="Adicionar criativos"
        apoio="JPG, PNG ou MP4. Foto de fachada, de produto, da equipe — o que já é seu funciona melhor que banco de imagem."
        arquivos={novos}
        aoEscolher={(arquivos) =>
          setNovos((atuais) => [
            ...atuais,
            ...arquivos.map((arquivo, indice): ArquivoEscolhido => {
              const base = { id: `${arquivo.name}-${String(atuais.length + indice)}`, arquivo };
              return arquivo.type.startsWith('image/')
                ? { ...base, previa: URL.createObjectURL(arquivo) }
                : base;
            }),
          ])
        }
        aoRemover={(id) => setNovos((atuais) => atuais.filter((a) => a.id !== id))}
      />
    </div>
  );
}
