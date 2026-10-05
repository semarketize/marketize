import Link from 'next/link';
import {
  Alerta,
  AreaCarregando,
  Avatar,
  CabecalhoDePagina,
  Card,
  CartaoDeMidia,
  Esqueleto,
  EstadoVazio,
  GradeDeCartoes,
  Medidor,
  SecaoDePagina,
  Selo,
  VoltarPara,
  elo,
} from '@marketize/ui';
import { conta, marca, ofertas } from '../../../_dados/negocio';
import { criativos } from '../../../_dados/criativos';
import { lerEstado, type PropsDePagina } from '../../../_dev/estado';
import { EloDeAjuda } from '../../_componentes/PedirAjuda';
import { Ofertas } from './Ofertas';
import { SiteEMarca } from './SiteEMarca';
import { BotaoDeRecarregar } from '../../../_pagina/BotaoDeRecarregar';
import { EditarTexto } from './EditarTexto';

export const metadata = { title: 'Meu negócio · Marketize' };

/**
 * `/configuracoes/negocio` — o universo do negócio (revisão de 21/09/2026).
 *
 * **O que mudou.** Era um hub administrativo: três cartões levando a
 * criativos, conta de anúncios e cobranças. Conta de anúncios e cobranças
 * saíram para `/configuracoes`, onde pertencem — são a relação com a
 * Marketize, não o negócio. O que ficou é o que os agentes leem antes de
 * escrever qualquer anúncio: o que o negócio vende, como ele fala, onde ele
 * está, com que cara.
 *
 * **Por que isso merece ficar no menu principal.** Cardápio, serviço e preço
 * mudam quando o negócio muda — cardápio de inverno, serviço novo, promoção
 * de quarta. Isso tem frequência de conteúdo, não de configuração, e é a
 * matéria-prima de tudo que o produto entrega. Enterrar essa tela dentro de
 * Configurações economizaria um item no menu e custaria o cadastro
 * desatualizado, que é o defeito mais caro de uma agência operada por agentes:
 * o anúncio fica bom e anuncia a coisa errada.
 *
 * `/configuracoes/negocio/criativos` continua aqui: foto e vídeo são assets do negócio tanto
 * quanto o cardápio.
 */
export default async function MeuNegocio({ searchParams }: PropsDePagina) {
  const estado = lerEstado(await searchParams);

  if (estado === 'carregando') return <NegocioCarregando />;
  if (estado === 'erro') return <NegocioComErro />;
  if (estado === 'vazio') return <NegocioVazio />;

  const [CONTA, MARCA, OFERTAS, CRIATIVOS] = await Promise.all([
    conta(),
    marca(),
    ofertas(),
    criativos(),
  ]);

  const aprovados = CRIATIVOS.filter((c) => c.aprovado);
  const destaques = OFERTAS.filter((o) => o.destaque).length;

  return (
    <div className="flex flex-col gap-12">
      <VoltarPara href="/configuracoes" Link={Link}>
        Configurações
      </VoltarPara>

      <CabecalhoDePagina
        titulo="Meu negócio"
        descricao="O que os agentes leem antes de escrever qualquer anúncio. Corrija o que estiver errado — eles releem antes de cada plano."
        acao={
          <Link href="/comecar" className={elo}>
            Revisar as respostas
          </Link>
        }
      />

      <Card className="flex flex-wrap items-center gap-5">
        <Avatar nome={CONTA.nome} tamanho="lg" />

        <div className="min-w-0 flex-1">
          <p className="text-secao font-semibold text-ink">{CONTA.nome}</p>
          <p className="mt-1 text-apoio text-muted">
            {CONTA.segmento} · {CONTA.cidade} · cliente desde {CONTA.desde}
          </p>
        </div>

        <div className="w-full max-w-(--medida-largura-de-cartao)">
          <Medidor rotulo="Contexto preenchido" de={8} ate={8} descricao="8 de 8 perguntas" />
        </div>
      </Card>

      {/*
        Produtos e serviços abrem, e não a identidade: é o que muda com mais
        frequência e o que o dono vem consertar. O §3 põe primeiro o que a
        pessoa veio fazer, não o que descreve o resto.
      */}
      <SecaoDePagina
        titulo="Produtos e serviços"
        descricao={`${String(OFERTAS.length)} cadastrados, ${String(destaques)} marcados como carro-chefe.`}
      >
        <Ofertas iniciais={OFERTAS} />
      </SecaoDePagina>

      <SecaoDePagina
        titulo="Identidade"
        descricao="Onde o negócio existe fora daqui, e com que cara."
      >
        <SiteEMarca marca={MARCA} />
      </SecaoDePagina>

      <SecaoDePagina
        titulo="Como o negócio fala"
        descricao="Vira instrução direta para os agentes. Quanto mais específico, menos o texto sai genérico."
      >
        <div className="grade-de-cartoes">
          <EditarTexto
            titulo="Tom de voz"
            inicial={MARCA.tomDeVoz}
            apoio="Como o negócio fala com o cliente. Vira instrução direta para os agentes — quanto mais específico, menos o texto sai genérico."
            exemplo="Próximo e direto, como quem atende no balcão. Sem superlativo e sem promessa de “o melhor da cidade”."
          />

          <EditarTexto
            titulo="Quem é o cliente"
            inicial={MARCA.publico}
            apoio="Quem de fato compra de você. Dizer o bairro e o horário vale mais que dizer a faixa etária."
            exemplo="Moradores da Savassi a pé ou de carro em até 10 minutos. De manhã, quem vai para o trabalho."
          />
        </div>
      </SecaoDePagina>

      <SecaoDePagina
        titulo="Criativos"
        descricao={`${String(CRIATIVOS.length)} fotos e vídeos, ${String(aprovados.length)} aprovados para uso em anúncio.`}
        acao={
          <Link href="/configuracoes/negocio/criativos" className={elo}>
            Ver todos
          </Link>
        }
      >
        <GradeDeCartoes>
          {aprovados.slice(0, 4).map((criativo) => (
            <CartaoDeMidia
              key={criativo.id}
              titulo={criativo.nome}
              descricao={criativo.formato}
              imagem={criativo.imagem}
              alt={criativo.nome}
              href="/configuracoes/negocio/criativos"
              Link={Link}
              selo={<Selo tom="aprovado">Aprovado</Selo>}
            />
          ))}
        </GradeDeCartoes>
      </SecaoDePagina>
    </div>
  );
}

function NegocioVazio() {
  return (
    <div className="flex flex-col gap-8">
      <VoltarPara href="/configuracoes" Link={Link}>
        Configurações
      </VoltarPara>

      <CabecalhoDePagina
        titulo="Meu negócio"
        descricao="O que os agentes leem antes de escrever qualquer anúncio."
      />

      {/*
        O vazio é de quem **nunca** respondeu, então o destino é o quiz e não a
        tela de revisão: sem nenhuma resposta, um acordeão de três blocos
        fechados não diz por onde começar.
      */}
      <EstadoVazio
        titulo="O contexto ainda não foi preenchido"
        descricao="São 8 perguntas, uma por tela, cerca de 3 minutos. Depois delas você cadastra o que vende, e é dali que sai o texto de todo anúncio."
        acao={
          <Link href="/bem-vindo" className={elo}>
            Responder as 8 perguntas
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
    </div>
  );
}

function NegocioCarregando() {
  return (
    <AreaCarregando rotulo="Carregando os dados do negócio">
      <div className="flex flex-col gap-12">
        <div className="flex flex-col gap-3">
          <Esqueleto className="h-8 w-52" />
          <Esqueleto className="h-4 w-96 max-w-full" />
        </div>
        <Esqueleto className="h-28 w-full rounded-container" />

        {/* A forma do resultado (§4): a grade de ofertas é o que domina a tela. */}
        <GradeDeCartoes>
          {[0, 1, 2].map((i) => (
            <CartaoDeMidia key={i} titulo="" carregando />
          ))}
        </GradeDeCartoes>

        <div className="grade-de-cartoes">
          {[0, 1, 2].map((i) => (
            <Esqueleto key={i} className="h-40 w-full rounded-container" />
          ))}
        </div>
      </div>
    </AreaCarregando>
  );
}

function NegocioComErro() {
  return (
    <div className="flex max-w-(--medida-largura-de-leitura) flex-col gap-6">
      <VoltarPara href="/configuracoes" Link={Link}>
        Configurações
      </VoltarPara>

      <CabecalhoDePagina titulo="Meu negócio" />

      <Alerta tom="erro">
        Não consegui carregar os dados do seu negócio. Nada foi perdido — o cadastro e os criativos
        continuam guardados.
      </Alerta>

      <div className="flex flex-wrap items-center gap-4">
        <BotaoDeRecarregar />
        <EloDeAjuda sobre="Erro ao carregar Meu negócio" tipo="outro">
          Avisar a equipe
        </EloDeAjuda>
      </div>
    </div>
  );
}
