'use client';

import { useState } from 'react';
import { BarraDeFiltros, EnvioDeArquivo, type ArquivoEscolhido } from '@marketize/ui';
import { CRIATIVOS } from '@marketize/fixtures';
import { GaleriaDePecas } from '../../../GaleriaDePecas';

/**
 * A galeria de criativos do negócio.
 *
 * Cliente porque o filtro e o envio guardam estado local. É o único pedaço
 * interativo da tela — o resto de `/configuracoes/negocio` renderiza no servidor.
 *
 * O upload não sobe nada: entrega os arquivos e mostra a prévia. Storage é
 * Fase 2, e um controle que finge ter salvado é pior que um que avisa.
 */
export function Galeria() {
  const [filtro, setFiltro] = useState('todos');
  const [novos, setNovos] = useState<ArquivoEscolhido[]>([]);

  const aprovados = CRIATIVOS.filter((c) => c.aprovado);
  const emRevisao = CRIATIVOS.filter((c) => !c.aprovado);

  const visiveis =
    filtro === 'aprovados' ? aprovados : filtro === 'revisao' ? emRevisao : CRIATIVOS;

  return (
    <div className="flex flex-col gap-6">
      <BarraDeFiltros
        rotulo="Filtrar criativos por situação"
        opcoes={[
          { valor: 'todos', rotulo: 'Todos', contagem: CRIATIVOS.length },
          { valor: 'aprovados', rotulo: 'Aprovados', contagem: aprovados.length },
          { valor: 'revisao', rotulo: 'Em revisão', contagem: emRevisao.length },
        ]}
        ativo={filtro}
        aoEscolher={setFiltro}
      />

      {/*
        Mesmo visor da biblioteca: a peça é a mesma, e clicar nela numa tela e
        não na outra seria a inconsistência que o padrão existe para evitar.
        Aqui ela não carrega projeto — este é o acervo do negócio, não o
        resultado de um trabalho.
      */}
      <GaleriaDePecas pecas={visiveis.map((criativo) => ({ criativo }))} />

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
