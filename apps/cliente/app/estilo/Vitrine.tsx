'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import {
  Alerta,
  AreaCarregando,
  Assistente,
  Avatar,
  BarraDeFiltros,
  Botao,
  CabecalhoDePagina,
  Caixa,
  Campo,
  Card,
  CartaoDeMidia,
  Carrossel,
  ControleDeOrdem,
  cor,
  Destaque,
  Dica,
  Elo,
  elo,
  EnvioDeArquivo,
  Esqueleto,
  EstadoVazio,
  GradeDeCartoes,
  GrupoDeOpcoes,
  icone,
  Icone,
  Interruptor,
  Jornada,
  Medidor,
  Metrica,
  Miniatura,
  Modal,
  NadaPendente,
  NavegacaoDoAssistente,
  PERIODO_PERSONALIZADO,
  ProvedorDeAvisos,
  raio,
  SecaoDePagina,
  Selo,
  SeletorDeColunas,
  CartaoDeAcesso,
  SeletorDePeriodo,
  Tabela,
  tipografia,
  TituloDeCard,
  useAvisos,
  type ArquivoEscolhido,
  type ColunaDeTabela,
  type FaixaDeDatas,
  type PassoDoAssistente,
} from '@marketize/ui';
import * as Glifos from '@marketize/ui/icones';
import { CAMPANHAS, CRIATIVOS } from '@marketize/fixtures';
import { type Campanha } from '@marketize/core/dominio';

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
    // O provedor envolve a vitrine inteira porque `Aviso` só existe dentro
    // dele — e o componente **lança** sem provedor, de propósito. Aqui isso é
    // o que permite acionar um toast de verdade em vez de desenhar um estático.
    <ProvedorDeAvisos>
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
        <PainelUnico />
        <Controles />
        <Escolha />
        <Conducao />
        <Propostas />
        <Vazios />
        <Carregando />
      </div>
    </ProvedorDeAvisos>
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

/**
 * O painel único do ADR-0016, nas quatro faixas, para aprovar antes de virar
 * a `/`.
 *
 * Está aqui inteiro e não em peças soltas porque o que se avalia é a
 * **sequência**: saudação, números, atalhos, novidade. Cada peça já foi
 * aprovada isolada nos blocos acima — o que ninguém viu ainda é se a ordem
 * responde às perguntas na ordem em que elas aparecem para quem abriu um link
 * do agente: "em qual negócio estou", "está funcionando", "o que mais dá para
 * fazer", "o que mudou".
 */
function PainelUnico() {
  const [periodo, setPeriodo] = useState<string>('7dias');

  return (
    <Bloco
      titulo="Painel único"
      nota="A / do cliente, sem moldura de navegação (ADR-0016). Quatro faixas, nesta ordem."
    >
      <div className="flex flex-col gap-10 rounded-container border border-line bg-mist p-6">
        {/* Faixa 1 — quem sou, e em qual negócio */}
        <div>
          <h2 className="text-titulo-de-pagina font-semibold text-ink">Olá, Marcos</h2>
          <p className="mt-1 text-apoio text-muted">Padaria Souza · Belo Horizonte</p>
        </div>

        {/* Faixa 2 — está funcionando? */}
        <SecaoDePagina
          titulo="Seus números"
          acao={
            <SeletorDePeriodo
              opcoes={PERIODOS_DE_EXEMPLO}
              ativo={periodo}
              aoEscolher={setPeriodo}
            />
          }
        >
          <div className="grade-de-cartoes">
            <Metrica rotulo="Investido" valor="R$ 1.248,00" apoio="últimos 7 dias" />
            <Metrica
              rotulo="Resultados"
              valor="86"
              variacao="12%"
              sentido="subiu"
              leitura="boa"
              apoio="vs. 7 dias antes"
            />
            <Metrica
              rotulo="Custo por resultado"
              valor="R$ 14,51"
              variacao="8%"
              sentido="subiu"
              leitura="ruim"
              apoio="vs. 7 dias antes"
            />
          </div>
        </SecaoDePagina>

        {/* Faixa 3 — o que mais dá para fazer. Era o menu lateral. */}
        <SecaoDePagina titulo="Acessos rápidos">
          <div className="grade-de-cartoes">
            <CartaoDeAcesso
              rotulo="Gerenciador de anúncios"
              apoio="O que está no ar e quanto trouxe de retorno"
              icone={Glifos.GerenciadorDeAnuncios}
              href="/anuncios"
              Link={Link}
            />
            <CartaoDeAcesso
              rotulo="Plano de mídia"
              apoio="Onde cada real da sua verba vai"
              icone={Glifos.Metricas}
              href="/plano/midia"
              Link={Link}
            />
            <CartaoDeAcesso
              rotulo="Criativos"
              apoio="Suas fotos e vídeos, e os posts do Instagram"
              icone={Glifos.Imagem}
              href="/configuracoes/negocio/criativos"
              Link={Link}
            />
            <CartaoDeAcesso
              rotulo="Cobranças"
              apoio="O que você já pagou, com a conta de cada mês"
              icone={Glifos.Fee}
              href="/configuracoes/cobrancas"
              Link={Link}
            />
            <CartaoDeAcesso
              rotulo="Solicitações"
              apoio="Peça uma mudança com suas palavras"
              icone={Glifos.Solicitacoes}
              href="/configuracoes/solicitacoes"
              Link={Link}
              selo={<Selo tom="pendente">2 esperando</Selo>}
            />
            <CartaoDeAcesso
              rotulo="Aprender"
              apoio="Aulas curtas sobre o que faz um anúncio funcionar"
              icone={Glifos.Aprender}
              href="/aprender"
              Link={Link}
            />
          </div>
        </SecaoDePagina>

        {/* Faixa 4 — o que mudou. Era o sino do rodapé da sidebar. */}
        <SecaoDePagina
          titulo="O que tem de novo"
          descricao="Era um popover no rodapé da barra lateral; sem barra, é uma faixa."
        >
          <div className="flex flex-col gap-3">
            <Card className="flex flex-wrap items-center gap-3">
              <Selo tom="automatico">Agente</Selo>
              <span className="text-corpo text-ink">Campanha “Pão na chapa” subiu</span>
              <span className="ml-auto text-micro text-muted">2h</span>
            </Card>
            <Card className="flex flex-wrap items-center gap-3">
              <Selo tom="aprovado">Equipe</Selo>
              <span className="text-corpo text-ink">Respondemos seu pedido de ajuste</span>
              <span className="ml-auto text-micro text-muted">1d</span>
            </Card>
          </div>
        </SecaoDePagina>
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

/* ──────────────────────────── Escolha ─────────────────────────────────── */

const OBJETIVOS_DE_EXEMPLO = [
  {
    valor: 'vender',
    rotulo: 'Quero vender mais',
    descricao: 'O anúncio leva a pessoa a comprar ou pedir orçamento.',
  },
  {
    valor: 'visitar',
    rotulo: 'Quero mais gente na loja',
    descricao: 'O anúncio mostra o endereço para quem está perto.',
  },
  {
    valor: 'seguir',
    rotulo: 'Quero mais seguidores',
    descricao: 'O anúncio leva ao seu perfil no Instagram.',
    desabilitada: true,
  },
];

const COLUNAS_DE_EXEMPLO: Array<ColunaDeTabela<Campanha>> = [
  { chave: 'nome', rotulo: 'Campanha', fixa: true, celula: (c) => c.nome },
  { chave: 'gasto', rotulo: 'Gasto', numerica: true, celula: (c) => c.gasto },
  { chave: 'resultados', rotulo: 'Resultados', numerica: true, celula: (c) => c.resultados },
  { chave: 'alcance', rotulo: 'Alcance', numerica: true, celula: () => '—' },
];

const PERIODOS_DE_EXEMPLO = [
  { valor: 'hoje', rotulo: 'Hoje' },
  { valor: '7dias', rotulo: '7 dias' },
  { valor: '30dias', rotulo: '30 dias' },
];

/**
 * As três formas de escolher, lado a lado — que é como se compara qual cabe
 * onde. A distinção entre elas é fácil de errar depois, porque as três "são um
 * campo de seleção" na conversa.
 */
function Escolha() {
  const [objetivo, setObjetivo] = useState('vender');
  const [colunas, setColunas] = useState(['nome', 'gasto']);
  const [periodo, setPeriodo] = useState('7dias');
  const [faixa, setFaixa] = useState<FaixaDeDatas>({ de: '', ate: '' });
  const [marcadas, setMarcadas] = useState(['whatsapp']);

  const alternar = (chave: string) =>
    setMarcadas((atual) =>
      atual.includes(chave) ? atual.filter((c) => c !== chave) : [...atual, chave],
    );

  return (
    <Bloco
      titulo="Escolha"
      nota="Rádio quando a lista é a pergunta. Caixa quando é conjunto. Select quando a lista é acessório — e aí o controle é o do sistema."
    >
      <div className="flex flex-col gap-10">
        <div className="max-w-(--medida-largura-de-leitura)">
          <GrupoDeOpcoes
            rotulo="O que você quer conseguir?"
            apoio="A escolha muda o que a plataforma conta como resultado."
            opcoes={OBJETIVOS_DE_EXEMPLO}
            valor={objetivo}
            aoEscolher={setObjetivo}
          />
          <p className="mt-3 text-apoio text-muted">
            A terceira está desabilitada de propósito: opção indisponível aparece cinza e travada,
            nunca some da lista. Sumir faz procurar o que não existe.
          </p>
        </div>

        <div className="max-w-(--medida-largura-de-cartao)">
          <fieldset className="flex flex-col gap-1">
            <legend className="mb-2 text-apoio font-medium text-ink">
              Como a equipe pode falar com você
            </legend>
            <Caixa
              rotulo="WhatsApp"
              descricao="O canal do produto — relatório e solicitação passam por aqui."
              marcado={marcadas.includes('whatsapp')}
              aoMarcar={() => alternar('whatsapp')}
            />
            <Caixa
              rotulo="E-mail"
              marcado={marcadas.includes('email')}
              aoMarcar={() => alternar('email')}
            />
            <Caixa
              rotulo="Telefone"
              descricao="Só para o que não pode esperar."
              marcado={marcadas.includes('telefone')}
              aoMarcar={() => alternar('telefone')}
            />
          </fieldset>
        </div>

        {/*
          Os dois controles de barra de ferramentas juntos: eles convivem numa
          linha só nas telas de relatório, e é aí que se vê se o peso visual
          deles briga.
        */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <SeletorDePeriodo
            opcoes={PERIODOS_DE_EXEMPLO}
            ativo={periodo}
            aoEscolher={setPeriodo}
            faixa={faixa}
            aoMudarFaixa={setFaixa}
          />

          <SeletorDeColunas
            colunas={COLUNAS_DE_EXEMPLO}
            visiveis={colunas}
            aoMudar={setColunas}
            padrao={['nome', 'gasto']}
          />
        </div>

        {periodo === PERIODO_PERSONALIZADO ? (
          <p className="text-apoio text-muted">
            A faixa personalizada revela dois campos de data com `min` e `max` cruzados — não dá
            para montar um intervalo invertido.
          </p>
        ) : null}
      </div>
    </Bloco>
  );
}

/* ─────────────────────────── Condução ─────────────────────────────────── */

const PASSOS_DE_EXEMPLO: PassoDoAssistente[] = [
  {
    id: 'um',
    titulo: 'O que você quer conseguir?',
    descricao: 'A escolha aqui define o resto do fluxo.',
    conteudo: <p className="text-corpo text-muted">Conteúdo do primeiro passo.</p>,
    pronto: true,
  },
  {
    id: 'dois',
    titulo: 'Quanto investir?',
    conteudo: <p className="text-corpo text-muted">Conteúdo do segundo passo.</p>,
    pronto: false,
  },
  {
    id: 'tres',
    titulo: 'Confira e publique',
    conteudo: <p className="text-corpo text-muted">Conteúdo do terceiro passo.</p>,
    pronto: true,
  },
];

const MODULOS_DE_EXEMPLO = ['Primeiros passos', 'Verba e taxa', 'Lendo os números'];

/**
 * As peças que **conduzem** — herói, assistente, reordenação e desfecho.
 *
 * Estão juntas porque compartilham um contrato que não se vê olhando cada uma:
 * todas movem o foco por código. O herói não, mas ele abre a sequência e é
 * onde a prova de contraste sobre foto mora.
 */
/**
 * O que ainda não é o produto: propostas de UI esperando decisão.
 *
 * Fica na vitrine e não numa tela porque é aqui que o padrão visual se aprova
 * antes de virar interface. Cada bloco mostra **o que existe hoje** ao lado do
 * **que se propõe**, com o argumento escrito — proposta sem o lado de hoje é
 * um desenho bonito que ninguém consegue comparar.
 *
 * Quando uma for aprovada, ela sai daqui e vira componente; quando for
 * recusada, sai daqui e vira nada. Esta seção não acumula.
 */
function Propostas() {
  return (
    <Bloco
      titulo="Propostas em avaliação"
      nota="Ainda não estão no produto. Cada uma mostra o de hoje ao lado do proposto."
    >
      <div className="flex flex-col gap-12">
        <PropostaDosNumeros />
        <PropostaDosAcessos />
      </div>
    </Bloco>
  );
}

/** Rotula os dois lados da comparação sem competir com o conteúdo deles. */
function Lado({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-3">
      <p className="text-micro font-medium text-muted">{rotulo}</p>
      {children}
    </div>
  );
}

function Argumento({ children }: { children: ReactNode }) {
  return (
    <p className="max-w-[72ch] border-l-2 border-signal-600 pl-4 text-apoio text-ink">{children}</p>
  );
}

/**
 * **Proposta 1 — os números contam a história, em vez de três colunas.**
 *
 * Hoje a faixa tem três métricas de peso igual, soltas sobre o fundo. Dois
 * problemas, e o segundo é o que importa:
 *
 * Elas competem com seis cartões brancos de borda logo abaixo, e perdem — o
 * que menos importa na tela tem mais presença visual que a resposta à pergunta
 * que trouxe a pessoa ao portal.
 *
 * E três números lado a lado não dizem a relação entre eles. "R$ 373,10",
 * "86", "R$ 4,34" são a mesma frase cortada em três, e quem lê precisa
 * remontá-la. Para um público que o PRD descreve com baixa maturidade digital,
 * remontar é onde se desiste.
 */
function PropostaDosNumeros() {
  return (
    <div className="flex flex-col gap-5">
      <h3 className="text-secao font-semibold text-ink">1 · Os números da home</h3>

      <Argumento>
        Três números de peso igual, soltos sobre o fundo, competindo com seis cartões brancos logo
        abaixo — e perdendo. A proposta é dar a eles a superfície que a pergunta merece, e dizer a
        relação entre os três numa frase em vez de deixar quem lê remontá-la.
      </Argumento>

      <div className="flex flex-col gap-6 amplo:flex-row">
        <Lado rotulo="Hoje">
          <div className="rounded-container bg-mist p-5">
            <div className="grade-de-cartoes">
              <Metrica rotulo="Investido" valor="R$ 373,10" apoio="últimos 7 dias" />
              <Metrica rotulo="Resultados" valor="86" apoio="últimos 7 dias" />
              <Metrica rotulo="Custo por resultado" valor="R$ 4,34" apoio="últimos 7 dias" />
            </div>
          </div>
        </Lado>

        <Lado rotulo="Proposta">
          <div className="rounded-container bg-mist p-5">
            <Card className="flex flex-col gap-5">
              {/*
                **Um número é o herói; o resto é contexto dele.**

                A primeira tentativa pôs os três números grandes dentro de uma
                frase corrida. Renderizado, o defeito apareceu na hora:
                tamanhos diferentes na mesma linha dão baseline irregular, e a
                quebra deixou "cada." sozinho numa linha. Três heróis não é
                hierarquia, é confusão com fonte grande.

                O investido abre porque é o que a pessoa sente no bolso. O que
                ele comprou vem logo abaixo, no corpo — ali a frase funciona,
                porque todos os números têm o mesmo tamanho.
              */}
              <div>
                <p className="text-titulo-de-pagina font-semibold text-ink tabular-nums">
                  R$ 373,10
                </p>
                <p className="mt-1 text-apoio text-muted">investidos nos últimos 7 dias</p>
              </div>

              <p className="text-corpo text-ink">
                Viraram <strong className="font-medium tabular-nums">86 resultados</strong>, a{' '}
                <strong className="font-medium tabular-nums">R$ 4,34</strong> cada.
              </p>

              {/*
                O medidor dá o que faltava: onde isso está dentro do mês. Sem
                ele, "R$ 373,10" é um número sem régua — muito? pouco? falta
                quanto?
              */}
              <Medidor
                rotulo="Do previsto para o mês"
                de={373}
                ate={1700}
                descricao="R$ 373,10 de R$ 1.700,00 previstos"
              />
            </Card>
          </div>
        </Lado>
      </div>
    </div>
  );
}

/**
 * **Proposta 2 — os acessos rápidos deixam de ter todos o mesmo peso.**
 *
 * Seis cartões idênticos não dizem o que fazer primeiro: "Gerenciador de
 * anúncios", que é o caminho do dinheiro, tem exatamente a presença de
 * "Aprender". Seis superfícies de mesmo raio, mesma borda e mesmo tamanho é a
 * forma mais rápida de uma tela não ter hierarquia nenhuma.
 *
 * A proposta separa o que se **acompanha** do que se **administra**. Não é
 * estética: é a mesma distinção que fez `/configuracoes` existir, e que o §5.1
 * antigo usava para manter o menu em três itens.
 */
function PropostaDosAcessos() {
  return (
    <div className="flex flex-col gap-5">
      <h3 className="text-secao font-semibold text-ink">2 · Os acessos rápidos</h3>

      <Argumento>
        Seis cartões iguais não dizem o que fazer primeiro — o caminho do dinheiro tem a mesma
        presença da área de aulas. A proposta separa o que se acompanha do que se administra, que é
        a distinção que já organiza o produto em outros lugares.
      </Argumento>

      <div className="flex flex-col gap-6 amplo:flex-row">
        <Lado rotulo="Hoje">
          <div className="rounded-container bg-mist p-5">
            <div className="grid gap-4 amplo:grid-cols-2">
              {ACESSOS.map((a) => (
                <CartaoDeAcesso key={a.rotulo} {...a} Link={Link} />
              ))}
            </div>
          </div>
        </Lado>

        <Lado rotulo="Proposta">
          <div className="flex flex-col gap-5 rounded-container bg-mist p-5">
            <div className="grid gap-4 amplo:grid-cols-2">
              {ACESSOS.slice(0, 2).map((a) => (
                <CartaoDeAcesso key={a.rotulo} {...a} Link={Link} />
              ))}
            </div>

            {/*
              Os quatro de administração viram linhas, não cartões. A diferença
              de forma é a hierarquia: cartão para o que se acompanha, linha
              para o que se visita quando precisa.
            */}
            <ul className="flex flex-col rounded-container border border-line bg-paper">
              {ACESSOS.slice(2).map((a) => (
                <li key={a.rotulo} className="border-b border-line last:border-b-0">
                  <Link
                    href={a.href}
                    className="flex items-center gap-3 px-5 py-3.5 text-corpo text-ink transition-colors duration-(--movimento-rapido) ease-out hover:bg-mist foco-visivel"
                  >
                    <Icone de={a.icone} tamanho="acao" className="shrink-0 text-muted" />
                    {a.rotulo}
                    <Icone de={Glifos.Avancar} tamanho="acao" className="ml-auto text-muted" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </Lado>
      </div>
    </div>
  );
}

/** Os seis da home, na ordem em que ela os mostra. */
const ACESSOS = [
  {
    rotulo: 'Gerenciador de anúncios',
    apoio: 'O que está no ar e quanto trouxe de retorno',
    icone: Glifos.GerenciadorDeAnuncios,
    href: '/anuncios',
  },
  {
    rotulo: 'Plano de mídia',
    apoio: 'Onde cada real da sua verba vai',
    icone: Glifos.Metricas,
    href: '/plano/midia',
  },
  {
    rotulo: 'Criativos',
    apoio: 'Suas fotos e vídeos, e os posts do Instagram',
    icone: Glifos.Imagem,
    href: '/configuracoes/negocio/criativos',
  },
  {
    rotulo: 'Cobranças',
    apoio: 'O que você já pagou, com a conta de cada mês',
    icone: Glifos.Fee,
    href: '/configuracoes/cobrancas',
  },
  {
    rotulo: 'Solicitações',
    apoio: 'Peça uma mudança com suas palavras',
    icone: Glifos.Solicitacoes,
    href: '/configuracoes/solicitacoes',
  },
  {
    rotulo: 'Aprender',
    apoio: 'Aulas curtas sobre o que faz um anúncio funcionar',
    icone: Glifos.Aprender,
    href: '/aprender',
  },
];

function Conducao() {
  const [passo, setPasso] = useState(0);
  const [aberto, setAberto] = useState(false);
  const [modulos, setModulos] = useState(MODULOS_DE_EXEMPLO);
  const avisar = useAvisos();

  const mover = (de: number, para: number) =>
    setModulos((atual) => {
      const copia = [...atual];
      const [item] = copia.splice(de, 1);
      if (item !== undefined) copia.splice(para, 0, item);
      return copia;
    });

  return (
    <Bloco
      titulo="Condução"
      nota="O que leva alguém de um ponto a outro. Todas movem o foco por código — sem isso, quem usa teclado não recebe notícia de que a tela mudou."
    >
      <div className="flex flex-col gap-10">
        <Destaque
          sobretitulo="Continue de onde parou"
          titulo="Quanto investir no primeiro mês"
          descricao="Fundamentos de tráfego · Verba e taxa · 6 min"
          imagem={CRIATIVOS[0]?.imagem ?? ''}
          alt="Capa do curso"
          acao={
            <Botao variante="primaria" tamanho="lg">
              Continuar
            </Botao>
          }
          apoio={
            <Medidor rotulo="Fundamentos de tráfego" de={3} ate={8} descricao="3 de 8 aulas" />
          }
        />

        <p className="max-w-[62ch] text-apoio text-muted">
          Acima do breakpoint o texto pousa sobre a faixa escura da foto, com a combinação de cor e
          opacidade que o teste de contraste guarda. Abaixo, ele empilha em fundo sólido — a 342px
          de largura uma faixa 3/1 tem 114px de altura, e texto ali é ilegível.
        </p>

        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <Botao onClick={() => setAberto(true)} aria-haspopup="dialog">
              Abrir o assistente
            </Botao>

            <Dica texto="Pausar não apaga nada. Dá para retomar quando quiser.">
              <Botao variante="fantasma" aria-label="Pausar campanha">
                <Icone de={Glifos.Pausar} tamanho="acao" />
              </Botao>
            </Dica>

            <Botao
              variante="secundaria"
              onClick={() =>
                avisar({
                  tom: 'atencao',
                  mensagem: '“Pão na chapa” pausada',
                  detalhe: 'Ela para de gastar agora. O que já foi investido continua contando.',
                  acao: { rotulo: 'Desfazer', aoAcionar: () => undefined },
                })
              }
            >
              Disparar um aviso
            </Botao>
          </div>

          <p className="max-w-[62ch] text-apoio text-muted">
            O botão do meio é só-ícone: ele tem `aria-label` <strong>e</strong> dica visível, que é
            o par exigido pelo §1.9. O terceiro dispara um toast com desfazer — a rede de quem pausa
            sem confirmação.
          </p>
        </div>

        <Card className="flex flex-col gap-3">
          <TituloDeCard como="h3">Ordem dos módulos</TituloDeCard>
          {modulos.map((modulo, indice) => (
            <div
              key={modulo}
              className="flex items-center justify-between gap-4 border-b border-line pb-3 last:border-b-0 last:pb-0"
            >
              <span className="text-corpo text-ink">
                <span className="mr-3 text-muted tabular-nums">{indice + 1}</span>
                {modulo}
              </span>
              {/* `posicao` é 1-based no contrato do componente — o índice do
                  array não serve, e passá-lo faz o primeiro item aparecer como
                  "0 de 3" e o botão de subir nunca desabilitar. */}
              <ControleDeOrdem
                rotuloDoItem={modulo}
                posicao={indice + 1}
                total={modulos.length}
                aoSubir={() => mover(indice, indice - 1)}
                aoDescer={() => mover(indice, indice + 1)}
              />
            </div>
          ))}
          <p className="max-w-[62ch] text-apoio text-muted">
            Nas pontas o botão desabilita em vez de sumir — e quando o botão acionado desabilita, o
            foco vai para o irmão. Sem isso, quem reordena por teclado perde o foco no meio do
            gesto.
          </p>
        </Card>

        {aberto ? (
          <Modal
            aberto
            titulo="Assistente"
            aoFechar={() => setAberto(false)}
            tamanho="lg"
            acoes={
              <NavegacaoDoAssistente
                passos={PASSOS_DE_EXEMPLO}
                atual={passo}
                aoIr={setPasso}
                aoConcluir={() => setAberto(false)}
                rotuloDeConcluir="Concluir"
                aoCancelar={() => setAberto(false)}
              />
            }
          >
            <Assistente passos={PASSOS_DE_EXEMPLO} atual={passo} />
          </Modal>
        ) : null}
      </div>
    </Bloco>
  );
}
