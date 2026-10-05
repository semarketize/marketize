import Link from 'next/link';
import {
  Alerta,
  AreaCarregando,
  Avatar,
  CabecalhoDePagina,
  Card,
  Esqueleto,
  Selo,
  TituloDeCard,
  VoltarPara,
} from '@marketize/ui';
import { conta, perfil } from '../../_dados/negocio';
import { lerEstado, type PropsDePagina } from '../../_dev/estado';
import { EloDeAjuda } from '../_componentes/PedirAjuda';
import { Preferencias } from './Preferencias';
import { BotaoDeRecarregar } from '../../_pagina/BotaoDeRecarregar';
import { EditarDados, SairDaConta } from './ControlesDaConta';

export const metadata = { title: 'Perfil e conta · Marketize' };

/**
 * `/configuracoes` — a pessoa, não o negócio.
 *
 * A separação entre as duas é o que essa tela nasce para corrigir: o card do
 * rodapé mostra o nome de quem está logado e levava a uma tela sobre o
 * estabelecimento. Aqui ficam os dados de quem entra, os avisos e a
 * saída. O que o negócio vende fica em `/configuracoes/negocio`, uma seção
 * vizinha desta — desde 22/09/2026 tudo que a pessoa administra mora sob o
 * mesmo teto, e não há mais um item de menu concorrendo com um de rodapé.
 */
export default async function PerfilEConta({ searchParams }: PropsDePagina) {
  const estado = lerEstado(await searchParams);
  const [CONTA_DEMO, PERFIL_DEMO] = await Promise.all([conta(), perfil()]);

  if (estado === 'carregando') return <PerfilCarregando />;
  if (estado === 'erro') return <PerfilComErro />;

  return (
    <div className="flex max-w-(--medida-largura-de-leitura) flex-col gap-8">
      <VoltarPara href="/" Link={Link}>
        Início
      </VoltarPara>

      <CabecalhoDePagina
        titulo="Perfil e conta"
        descricao="Seus dados de acesso e o que você recebe da Marketize."
      />

      <Card className="flex flex-wrap items-center gap-5">
        <Avatar nome={PERFIL_DEMO.nome} tamanho="lg" />

        <div className="min-w-0 flex-1">
          <p className="text-secao font-semibold text-ink">{PERFIL_DEMO.nome}</p>
          {/*
            `break-all` e não `truncate`: a 390px a coluna sobra uns 150px, e
            truncar deixava "marcos@pa…" — nove caracteres de um endereço que é
            a identidade da pessoa. Reticências servem para nome de campanha
            numa grade, onde a linha seguinte custa altura em quatro cartões
            ao mesmo tempo; num cartão único de perfil, a segunda linha é de
            graça e o dado fica inteiro.
          */}
          <p className="mt-1 text-apoio break-all text-muted">{PERFIL_DEMO.email}</p>
        </div>

        <EditarDados perfil={PERFIL_DEMO} />
      </Card>

      <Card className="flex flex-col gap-5">
        {/* `h2` porque este card não vive dentro de uma `SecaoDePagina`: sem
            isto a página vai de h1 para h3, e quem navega por cabeçalhos ouve
            que falta um nível que nunca existiu. */}
        <TituloDeCard como="h2">Acesso</TituloDeCard>

        <Dado
          rotulo="E-mail"
          valor={PERFIL_DEMO.email}
          selo={<Selo tom="aprovado">Verificado</Selo>}
        />
        <Dado rotulo="Telefone" valor={PERFIL_DEMO.telefone} />

        <div className="flex flex-wrap items-center gap-4 border-t border-line pt-5">
          {/*
            Era "Trocada pela última vez em 12/03/2026", resquício de quando
            havia senha. Sem senha (ADR-0014) a frase ficava sem sujeito na
            tela — e o que a pessoa precisa saber aqui é outra coisa: como se
            entra, já que não há o que trocar.
          */}
          <p className="text-apoio text-muted">
            Você entra pelo link ou pelo código que o agente manda no WhatsApp. Não há senha para
            lembrar.
          </p>
        </div>
      </Card>

      <Preferencias perfil={PERFIL_DEMO} />

      {/*
        Sair fica no fim e sozinho, com peso de fantasma. O §3 (Fitts) pede
        distância entre o que interrompe e o que se usa todo dia — e aqui o
        "todo dia" é tudo que está acima.
      */}
      <div className="flex flex-wrap items-center gap-4 border-t border-line pt-6">
        <SairDaConta negocio={CONTA_DEMO.nome} />
        <p className="text-apoio text-muted">
          Você continua cliente de {CONTA_DEMO.nome} — sair só encerra esta sessão.
        </p>
      </div>
    </div>
  );
}

/**
 * Uma linha de rótulo e valor.
 *
 * Empilha abaixo do breakpoint em vez de manter as duas colunas: com a coluna
 * de rótulo fixa em 7rem, a 390px o valor ficava com cerca de 150px e um
 * e-mail saía como "marcos@…". Empilhado, ele ocupa a largura inteira do
 * cartão e cabe sem reticências.
 */
function Dado({ rotulo, valor, selo }: { rotulo: string; valor: string; selo?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1 amplo:flex-row amplo:flex-wrap amplo:items-center amplo:gap-3">
      <span className="shrink-0 text-apoio text-muted amplo:w-28">{rotulo}</span>
      <span className="min-w-0 flex-1 text-corpo break-all text-ink">{valor}</span>
      {selo}
    </div>
  );
}

function PerfilCarregando() {
  return (
    <AreaCarregando rotulo="Carregando seu perfil">
      <div className="flex max-w-(--medida-largura-de-leitura) flex-col gap-8">
        <div className="flex flex-col gap-3">
          <Esqueleto className="h-8 w-52" />
          <Esqueleto className="h-4 w-80 max-w-full" />
        </div>
        <Esqueleto className="h-24 w-full rounded-container" />
        <Esqueleto className="h-44 w-full rounded-container" />
        <Esqueleto className="h-48 w-full rounded-container" />
      </div>
    </AreaCarregando>
  );
}

function PerfilComErro() {
  return (
    <div className="flex max-w-(--medida-largura-de-leitura) flex-col gap-6">
      {/* Também aqui: sem moldura, tela de erro sem volta é beco. */}
      <VoltarPara href="/" Link={Link}>
        Início
      </VoltarPara>

      <CabecalhoDePagina titulo="Perfil e conta" />

      <Alerta tom="erro">
        Não consegui carregar seus dados. Seu acesso continua valendo — isto afeta só esta tela.
      </Alerta>

      <div className="flex flex-wrap items-center gap-4">
        <BotaoDeRecarregar />
        <EloDeAjuda sobre="Erro ao carregar perfil e conta" tipo="outro">
          Avisar a equipe
        </EloDeAjuda>
      </div>
    </div>
  );
}
