'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import {
  Alerta,
  AreaCarregando,
  Avatar,
  BarraDeFiltros,
  Botao,
  CabecalhoDePagina,
  Campo,
  Card,
  CartaoDeMidia,
  Carrossel,
  cor,
  Elo,
  elo,
  EnvioDeArquivo,
  Esqueleto,
  EstadoVazio,
  GradeDeCartoes,
  icone,
  Icone,
  Interruptor,
  Jornada,
  Medidor,
  Metrica,
  Miniatura,
  NadaPendente,
  raio,
  SecaoDePagina,
  Selo,
  Tabela,
  tipografia,
  TituloDeCard,
  type ArquivoEscolhido,
  type ColunaDeTabela,
} from '@marketize/ui';
import * as Glifos from '@marketize/ui/icones';
import { CAMPANHAS, CRIATIVOS, type Campanha } from '@marketize/fixtures';

/**
 * Vitrine viva do design system.
 *
 * Substitui `docs/design-system-reference.html`, que é estático e portanto
 * mente assim que o código muda. Aqui cada peça é o componente de verdade, com
 * os tokens de verdade — se um valor mudar em `tokens.ts`, esta página muda
 * junto ou o teste de sincronia quebra.
 *
 * Ela existe para responder a uma pergunta específica antes de as telas serem
 * construídas: **o padrão está certo?** Por isso mostra os estados lado a lado,
 * que é como se comparam, e não um por tela.
 */
export function Vitrine() {
  return (
    <div className="mx-auto flex max-w-[1100px] flex-col gap-12 px-6 py-10">
      <CabecalhoDePagina
        titulo="Vitrine do design system"
        descricao="Cada peça abaixo é o componente real, com os tokens reais. Só existe em desenvolvimento."
        acao={
          <Link href="/" className={elo}>
            Ir para o app
          </Link>
        }
      />

      <Cores />
      <Tipografia />
      <Icones />
      <Formas />
      <Botoes />
      <Estados />
      <Midia />
      <Dados />
      <Controles />
      <Vazios />
      <Carregando />
    </div>
  );
}

function Bloco({ titulo, nota, children }: { titulo: string; nota?: string; children: ReactNode }) {
  // Espalhamento condicional, e não `descricao={nota}`: com
  // `exactOptionalPropertyTypes`, passar `undefined` a uma prop opcional é
  // diferente de não passá-la.
  return (
    <SecaoDePagina titulo={titulo} {...(nota !== undefined ? { descricao: nota } : {})}>
      {children}
    </SecaoDePagina>
  );
}

function Cores() {
  const grupos: Array<[string, string[]]> = [
    ['Neutros', ['ink', 'paper', 'mist', 'line', 'lineStrong', 'muted']],
    [
      'Azul de ação',
      ['signal50', 'signal100', 'signal200', 'signal500', 'signal600', 'signal700', 'signal800'],
    ],
    ['Estados', ['pendente', 'aprovado', 'rejeitado']],
    ['Moldura', ['shellDark']],
  ];

  return (
    <Bloco
      titulo="Cor"
      nota="Azul é o que a pessoa pode acionar. Contraste calculado por teste, nunca estimado."
    >
      <div className="flex flex-col gap-6">
        {grupos.map(([nome, chaves]) => (
          <div key={nome} className="flex flex-col gap-3">
            <p className="text-apoio font-medium text-ink">{nome}</p>
            <div className="flex flex-wrap gap-3">
              {chaves.map((chave) => (
                <div key={chave} className="flex w-36 flex-col gap-2">
                  <div
                    className="h-14 w-full rounded-midia border border-line"
                    style={{ background: cor[chave as keyof typeof cor] }}
                  />
                  <div className="flex flex-col">
                    <span className="text-micro text-ink">{chave}</span>
                    <span className="text-micro text-muted tabular-nums">
                      {cor[chave as keyof typeof cor]}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </Bloco>
  );
}

function Tipografia() {
  const papeis = Object.entries(tipografia.escala);

  return (
    <Bloco
      titulo="Tipografia"
      nota="Geist, família única. Corpo em 15px — o público não é desenvolvedor."
    >
      <div className="flex flex-col gap-4">
        {papeis.map(([nome, papel]) => (
          <div key={nome} className="flex flex-wrap items-baseline gap-4 border-b border-line pb-4">
            <span className="w-40 shrink-0 text-micro text-muted">{nome}</span>
            <span
              className="flex-1 text-ink"
              style={{
                fontSize: papel.tamanho,
                lineHeight: papel.entrelinha,
                fontWeight: Number(papel.peso),
              }}
            >
              A campanha entrou no ar
            </span>
            <span className="text-micro text-muted tabular-nums">
              {papel.tamanho} · {papel.entrelinha} · {papel.peso}
            </span>
          </div>
        ))}
        <p className="text-corpo text-ink tabular-nums">
          Números tabulares: R$ 2.000,00 · R$ 400,00 · R$ 4,14
        </p>
      </div>
    </Bloco>
  );
}

function Icones() {
  const nomes = Object.keys(Glifos).filter((n) => n !== 'LucideIcon');

  return (
    <Bloco
      titulo="Ícones"
      nota="Lucide com traço 1.5, conjunto curado e nomeado pelo significado. Nunca sozinho: sempre com rótulo."
    >
      <div className="flex flex-col gap-6">
        <div className="flex flex-wrap items-end gap-6">
          {Object.entries(icone.escala).map(([nome, valor]) => (
            <div key={nome} className="flex flex-col items-center gap-2">
              <Icone de={Glifos.Campanhas} tamanho={nome as keyof typeof icone.escala} />
              <span className="text-micro text-muted">
                {nome} · {valor}
              </span>
            </div>
          ))}
        </div>

        <div className="grade-de-cartoes">
          {nomes.map((nome) => {
            const Glifo = Glifos[nome as keyof typeof Glifos] as never;
            return (
              <div
                key={nome}
                className="flex items-center gap-3 rounded-campo border border-line px-3 py-2"
              >
                <Icone de={Glifo} tamanho="menu" className="text-ink" />
                <span className="truncate text-apoio text-muted">{nome}</span>
              </div>
            );
          })}
        </div>
      </div>
    </Bloco>
  );
}

function Formas() {
  return (
    <Bloco
      titulo="Raio e elevação"
      nota="O raio diz o que a coisa é. Sombra só onde há altura real — card não tem."
    >
      <div className="flex flex-wrap gap-4">
        {Object.entries(raio).map(([nome, valor]) => (
          <div key={nome} className="flex w-32 flex-col items-center gap-2">
            <div
              className="h-16 w-full border border-line-strong bg-paper"
              style={{ borderRadius: valor }}
            />
            <span className="text-micro text-ink">{nome}</span>
            <span className="text-micro text-muted tabular-nums">{valor}</span>
          </div>
        ))}
      </div>
    </Bloco>
  );
}

function Botoes() {
  const variantes = ['primaria', 'secundaria', 'fantasma', 'perigo'] as const;
  const tamanhos = ['sm', 'md', 'lg'] as const;

  return (
    <Bloco
      titulo="Botões"
      nota="Uma ação primária por tela. Perigo é contornado, nunca preenchido."
    >
      <div className="flex flex-col gap-5">
        {variantes.map((variante) => (
          <div key={variante} className="flex flex-wrap items-center gap-3">
            <span className="w-24 shrink-0 text-micro text-muted">{variante}</span>
            {tamanhos.map((tamanho) => (
              <Botao key={tamanho} variante={variante} tamanho={tamanho}>
                Aprovar plano
              </Botao>
            ))}
            <Botao variante={variante} disabled>
              Desabilitado
            </Botao>
            <Botao variante={variante} carregando>
              Enviando
            </Botao>
          </div>
        ))}

        <div className="flex flex-wrap items-center gap-3">
          <span className="w-24 shrink-0 text-micro text-muted">com ícone</span>
          <Botao variante="primaria">
            <Icone de={Glifos.Adicionar} tamanho="acao" />
            Nova solicitação
          </Botao>
          <Elo href="#">Um link, sempre sublinhado</Elo>
        </div>
      </div>
    </Bloco>
  );
}

function Estados() {
  return (
    <Bloco
      titulo="Selos e alertas"
      nota="Ponto de 6px mais texto. Cor nunca transmite estado sozinha."
    >
      <div className="flex flex-col gap-5">
        <div className="flex flex-wrap gap-5">
          <Selo tom="pendente">Aguardando aprovação</Selo>
          <Selo tom="aprovado">Aprovado</Selo>
          <Selo tom="rejeitado">Rejeitado</Selo>
          <Selo tom="automatico">Executado automaticamente</Selo>
          <Selo tom="neutro">Rascunho</Selo>
        </div>

        <div className="flex flex-col gap-3">
          <Alerta tom="erro">Não consegui abrir esse link. Confira se ele está completo.</Alerta>
          <Alerta tom="atencao">A conta de anúncios ainda não está conectada.</Alerta>
          <Alerta tom="informacao">
            Montando seu plano estratégico. Leva cerca de 40 segundos.
          </Alerta>
        </div>
      </div>
    </Bloco>
  );
}

function Midia() {
  return (
    <Bloco
      titulo="Mídia"
      nota="A caixa nasce com a proporção final. Conteúdo do cliente chega em qualquer dimensão."
    >
      <div className="flex flex-col gap-6">
        <div className="flex flex-wrap items-start gap-4">
          {(['quadrado', 'retrato', 'paisagem', 'capa'] as const).map((proporcao) => (
            <div key={proporcao} className="flex w-40 flex-col gap-2">
              <Miniatura
                src={CRIATIVOS[0]?.imagem ?? ''}
                alt="Vitrine da padaria pela manhã"
                proporcao={proporcao}
              />
              <span className="text-micro text-muted">{proporcao}</span>
            </div>
          ))}
          <div className="flex w-40 flex-col gap-2">
            <Miniatura />
            <span className="text-micro text-muted">sem imagem</span>
          </div>
          <div className="flex w-40 flex-col gap-2">
            <Miniatura carregando />
            <span className="text-micro text-muted">carregando</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          {(['sm', 'md', 'lg'] as const).map((tamanho) => (
            <div key={tamanho} className="flex items-center gap-2">
              <Avatar nome="Padaria Souza" tamanho={tamanho} />
              <span className="text-micro text-muted">{tamanho}</span>
            </div>
          ))}
        </div>

        <GradeDeCartoes>
          {CRIATIVOS.slice(0, 4).map((criativo) => (
            <CartaoDeMidia
              key={criativo.id}
              titulo={criativo.nome}
              descricao={criativo.formato}
              imagem={criativo.imagem}
              alt={criativo.nome}
              selo={
                criativo.aprovado ? (
                  <Selo tom="aprovado">Aprovado</Selo>
                ) : (
                  <Selo tom="pendente">Em revisão</Selo>
                )
              }
            />
          ))}
        </GradeDeCartoes>

        <Carrossel rotulo="Criativos do negócio">
          {CRIATIVOS.map((criativo) => (
            <div key={criativo.id} className="w-52">
              <CartaoDeMidia
                titulo={criativo.nome}
                imagem={criativo.imagem}
                alt={criativo.nome}
                proporcao="retrato"
              />
            </div>
          ))}
        </Carrossel>
      </div>
    </Bloco>
  );
}

const COLUNAS: Array<ColunaDeTabela<Campanha>> = [
  { chave: 'nome', rotulo: 'Campanha', celula: (c) => c.nome },
  {
    chave: 'estado',
    rotulo: 'Status',
    celula: (c) =>
      c.estado === 'ativa' ? (
        <Selo tom="aprovado">Ativo</Selo>
      ) : c.estado === 'pausada' ? (
        <Selo tom="neutro">Pausada</Selo>
      ) : (
        <Selo tom="pendente">Em revisão</Selo>
      ),
  },
  { chave: 'plataforma', rotulo: 'Plataforma', secundaria: true, celula: (c) => c.plataforma },
  { chave: 'verba', rotulo: 'Verba', numerica: true, celula: (c) => c.verba },
  {
    chave: 'custo',
    rotulo: 'Custo por resultado',
    numerica: true,
    celula: (c) => c.custoPorResultado,
  },
];

function Dados() {
  return (
    <Bloco titulo="Dados" nota="Números tabulares, alinhados à direita, R$ com duas casas.">
      <div className="flex flex-col gap-8">
        <div className="grade-de-cartoes">
          <Metrica rotulo="Verba do mês" valor="R$ 2.000,00" apoio="setembro" />
          <Metrica
            rotulo="Custo por resultado"
            valor="R$ 4,14"
            variacao="12%"
            sentido="desceu"
            leitura="boa"
            apoio="últimos 7 dias"
          />
          <Metrica
            rotulo="Custo por resultado"
            valor="R$ 5,17"
            variacao="8%"
            sentido="subiu"
            leitura="ruim"
            apoio="últimos 7 dias"
          />
          <Metrica rotulo="Resultados" valor="148" apoio="desde 01/09" />
        </div>

        <div className="flex flex-col gap-4">
          <Medidor rotulo="Contexto do negócio" de={1} ate={4} />
          <Medidor rotulo="Módulo 2 · Criativos" de={1} ate={5} descricao="1 aula de 5" />
        </div>

        <Card>
          <TituloDeCard>Campanhas</TituloDeCard>
          <div className="mt-4">
            <Tabela
              rotulo="Campanhas da conta"
              colunas={COLUNAS}
              itens={CAMPANHAS}
              chaveDe={(c) => c.id}
            />
          </div>
        </Card>

        <Jornada
          passos={[
            { rotulo: 'Criar conta', estado: 'concluido' },
            { rotulo: 'Verificar e-mail', estado: 'concluido' },
            {
              rotulo: 'Contar sobre o negócio',
              estado: 'atual',
              detalhe: 'Oito perguntas, divididas em três passos. Dá para parar no meio.',
              acao: <Botao variante="primaria">Começar o questionário</Botao>,
            },
            { rotulo: 'Aprovar o plano', estado: 'futuro' },
            { rotulo: 'Colocar no ar', estado: 'futuro' },
          ]}
        />
      </div>
    </Bloco>
  );
}

function Controles() {
  const [filtro, setFiltro] = useState('todas');
  const [autonomia, setAutonomia] = useState(true);
  const [arquivos, setArquivos] = useState<ArquivoEscolhido[]>([]);

  return (
    <Bloco titulo="Controles" nota="Todo campo com rótulo. Estado sempre também em texto.">
      <div className="flex flex-col gap-8">
        <div className="max-w-(--medida-largura-de-cartao) flex flex-col gap-4">
          <Campo rotulo="E-mail" type="email" placeholder="voce@seunegocio.com.br" />
          <Campo rotulo="Senha" type="password" apoio="No mínimo 10 caracteres." />
          <Campo
            rotulo="Link do seu negócio"
            apoio="Instagram, site ou Google Meu Negócio."
            erro="Não consegui abrir esse link. Confira se ele está completo."
          />
        </div>

        <BarraDeFiltros
          rotulo="Filtrar campanhas por estado"
          opcoes={[
            { valor: 'todas', rotulo: 'Todas', contagem: 4 },
            { valor: 'ativa', rotulo: 'Ativas', contagem: 2 },
            { valor: 'pausada', rotulo: 'Pausadas', contagem: 1 },
            { valor: 'revisao', rotulo: 'Em revisão', contagem: 1 },
          ]}
          ativo={filtro}
          aoEscolher={setFiltro}
          acoes={<Botao tamanho="sm">Ordenar</Botao>}
        />

        <Card>
          <Interruptor
            rotulo="Criar campanha automaticamente"
            descricao="Até 20% da verba por campanha, no máximo duas por semana, prazo de 14 dias."
            ligado={autonomia}
            aoAlternar={setAutonomia}
          />
        </Card>

        <Card>
          <EnvioDeArquivo
            rotulo="Criativos do negócio"
            apoio="JPG, PNG ou MP4. Suas fotos e vídeos, para os anúncios usarem o que já é seu."
            arquivos={arquivos}
            aoEscolher={(novos) =>
              setArquivos((atuais) => [
                ...atuais,
                ...novos.map((arquivo, indice): ArquivoEscolhido => {
                  const base = { id: `${arquivo.name}-${String(atuais.length + indice)}`, arquivo };
                  return arquivo.type.startsWith('image/')
                    ? { ...base, previa: URL.createObjectURL(arquivo) }
                    : base;
                }),
              ])
            }
            aoRemover={(id) => setArquivos((atuais) => atuais.filter((a) => a.id !== id))}
          />
        </Card>
      </div>
    </Bloco>
  );
}

function Vazios() {
  return (
    <Bloco
      titulo="Vazio"
      nota="Vazio é convite: todo estado vazio traz uma ação. A prévia mostra a forma do que vem, não uma ilustração."
    >
      <div className="flex flex-col gap-6">
        <EstadoVazio
          titulo="Nenhuma campanha ainda"
          descricao="Quando você aprovar o plano de mídia e conectar sua conta de anúncios, elas aparecem aqui."
          acao={
            <Link href="/" className={elo}>
              Ver o que falta para colocar no ar
            </Link>
          }
          previa={
            <GradeDeCartoes>
              {[0, 1, 2, 3].map((i) => (
                <CartaoDeMidia key={i} titulo="" carregando />
              ))}
            </GradeDeCartoes>
          }
        />

        <NadaPendente
          titulo="Fila vazia"
          descricao="Nenhuma solicitação esperando. O relógio volta a correr na próxima que chegar."
        />
      </div>
    </Bloco>
  );
}

function Carregando() {
  return (
    <Bloco
      titulo="Carregando"
      nota="Esqueleto com a forma do conteúdo final. Nada pisca, nada salta de posição."
    >
      <AreaCarregando rotulo="Carregando campanhas">
        <div className="flex flex-col gap-3">
          <Esqueleto className="h-6 w-64" />
          <Esqueleto className="h-4 w-full max-w-[42ch]" />
          <Esqueleto className="h-4 w-full max-w-[36ch]" />
        </div>
      </AreaCarregando>
    </Bloco>
  );
}
