'use client';

import { useState } from 'react';
import {
  Botao,
  Campo,
  Card,
  Elo,
  Icone,
  TituloDeCard,
  aparenciaDeBotao,
  cn,
  useAvisos,
} from '@marketize/ui';
import { Enviar, Gerenciagram, Informacao, LinkExterno } from '@marketize/ui/icones';
import type { Marca } from '@marketize/core/dominio';

/**
 * Site, redes e logo — a identidade que o Estrategista lê antes de escrever.
 *
 * **O que esta tela deliberadamente não promete.** A intenção registrada é que
 * um dia colar a URL preencha segmento, ofertas e tom sozinho. Hoje o campo
 * guarda um endereço e nada mais, e a tela diz exatamente isso. Botão que
 * parece extrair e não extrai é pior que campo nenhum: a pessoa cola o site,
 * espera o cadastro se preencher, não acontece nada, e a partir dali ela
 * desconfia de todo o resto da interface.
 *
 * A nota sobre o que vem existe porque a informação é útil — o mesmo critério
 * de `EmBreve`: dizer o que está sendo construído, sem data e sem controle
 * morto para clicar.
 */
export function SiteEMarca({ marca }: { marca: Marca }) {
  const [logo, setLogo] = useState(marca.logo);
  const [site, setSite] = useState(marca.site ?? '');
  const [salvo, setSalvo] = useState(marca.site ?? '');
  const [editando, setEditando] = useState(marca.site === undefined);
  const avisar = useAvisos();

  const salvar = () => {
    setSalvo(site.trim());
    setEditando(site.trim() === '');
    avisar({
      tom: 'sucesso',
      mensagem: 'Endereço do site salvo',
      detalhe: 'Por ora ele fica guardado como referência para a equipe.',
    });
  };

  return (
    <div className="grade-de-cartoes">
      <Card className="flex flex-col gap-4">
        <TituloDeCard>Site</TituloDeCard>

        {editando ? (
          <>
            <Campo
              rotulo="Endereço do site"
              apoio="Se o negócio não tem site, pode pular — o Instagram já serve de referência."
              type="url"
              inputMode="url"
              placeholder="padariasouza.com.br"
              value={site}
              onChange={(e) => setSite(e.target.value)}
            />
            <div className="flex flex-wrap items-center gap-3">
              <Botao variante="secundaria" onClick={salvar} disabled={site.trim() === ''}>
                Salvar endereço
              </Botao>
              {salvo !== '' ? (
                <Botao
                  variante="fantasma"
                  onClick={() => {
                    setSite(salvo);
                    setEditando(false);
                  }}
                >
                  Cancelar
                </Botao>
              ) : null}
            </div>
          </>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <Elo href={`https://${salvo.replace(/^https?:\/\//, '')}`} target="_blank">
              {salvo}
              <Icone de={LinkExterno} tamanho="inline" />
            </Elo>
            <Botao variante="fantasma" onClick={() => setEditando(true)} className="ml-auto">
              Trocar
            </Botao>
          </div>
        )}

        <p className="flex items-start gap-2.5 border-t border-line pt-4 text-apoio text-muted">
          <Icone de={Informacao} tamanho="inline" className="mt-0.5 shrink-0" />
          <span>
            Por ora o endereço fica guardado como referência para a equipe. Ler o site e preencher o
            cadastro sozinho é o que estamos construindo.
          </span>
        </p>
      </Card>

      <Card className="flex flex-col gap-4">
        <TituloDeCard>Redes</TituloDeCard>

        <Dado
          icone={Gerenciagram}
          rotulo="Instagram"
          valor={marca.instagram ?? 'Não informado'}
          preenchido={marca.instagram !== undefined}
        />
        <Dado
          rotulo="WhatsApp"
          valor={marca.whatsapp ?? 'Não informado'}
          preenchido={marca.whatsapp !== undefined}
        />

        <p className="border-t border-line pt-4 text-apoio text-muted">
          É por onde o cliente fala com você depois de ver o anúncio. Sem isto, o anúncio manda a
          pessoa para lugar nenhum.
        </p>
      </Card>

      <Card className="flex flex-col gap-4">
        <TituloDeCard>Logo</TituloDeCard>

        {logo === undefined ? (
          <>
            {/*
              A superfície de espera nunca recebe texto (§1.10) — por isso a
              moldura vazia é só moldura, e a explicação vem embaixo dela.
            */}
            <div
              aria-hidden
              className="h-28 w-full rounded-midia bg-(--midia-superficie-de-espera)"
            />
            <p className="text-apoio text-muted">
              Sem logo, os criativos saem só com foto e texto. Um arquivo em PNG com fundo
              transparente é o que funciona melhor.
            </p>

            {/*
              `<label>` envolvendo um input escondido, e não um `<button>` com
              clique programático: é o `<label>` que o navegador já sabe ligar
              ao seletor de arquivos, e ele funciona por teclado sem nenhum
              código nosso. Um botão que chama `input.click()` precisa
              reimplementar foco e tecla Enter à mão.
            */}
            <label
              className={cn(aparenciaDeBotao({ variante: 'secundaria' }), 'w-fit cursor-pointer')}
            >
              <Icone de={Enviar} tamanho="acao" />
              Enviar a logo
              <input
                type="file"
                accept="image/png,image/jpeg,image/svg+xml"
                className="sr-only"
                onChange={(e) => {
                  const arquivo = e.target.files?.[0];
                  if (arquivo === undefined) return;
                  setLogo(URL.createObjectURL(arquivo));
                  avisar({
                    tom: 'sucesso',
                    mensagem: 'Logo enviada',
                    detalhe: 'Ela entra nos próximos criativos que os agentes montarem.',
                  });
                }}
              />
            </label>
          </>
        ) : (
          <>
            <img
              src={logo}
              alt="Logo do negócio"
              className="h-28 w-full rounded-midia bg-(--midia-superficie-de-espera) object-contain"
            />
            <Botao
              variante="fantasma"
              className="w-fit"
              onClick={() => {
                setLogo(undefined);
                avisar({ tom: 'informacao', mensagem: 'Logo removida' });
              }}
            >
              Remover
            </Botao>
          </>
        )}
      </Card>
    </div>
  );
}

function Dado({
  icone,
  rotulo,
  valor,
  preenchido,
}: {
  icone?: typeof Gerenciagram;
  rotulo: string;
  valor: string;
  preenchido: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2.5">
      {icone !== undefined ? (
        <Icone de={icone} tamanho="acao" className="shrink-0 text-muted" />
      ) : null}
      <span className="text-apoio text-muted">{rotulo}</span>
      {/* Cor nunca sozinha (§2): o não preenchido diz "Não informado" em texto,
          e o esmaecido só acompanha. */}
      <span className={preenchido ? 'text-corpo text-ink' : 'text-corpo text-muted'}>{valor}</span>
    </div>
  );
}
