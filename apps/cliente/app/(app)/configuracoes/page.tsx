import Link from 'next/link';
import {
  Alerta,
  AreaCarregando,
  Avatar,
  Botao,
  CabecalhoDePagina,
  Card,
  Esqueleto,
  Icone,
  Selo,
  TituloDeCard,
  elo,
} from '@marketize/ui';
import { Sair, Seguir, Senha } from '@marketize/ui/icones';
import { CONTA_DEMO, PERFIL_DEMO } from '@marketize/fixtures';
import { lerEstado, type PropsDePagina } from '../../_dev/estado';
import { Preferencias } from './Preferencias';

export const metadata = { title: 'Perfil e conta · Marketize' };

/**
 * `/configuracoes` — a pessoa, não o negócio.
 *
 * A separação entre as duas é o que essa tela nasce para corrigir: o card do
 * rodapé mostra o nome de quem está logado e levava a uma tela sobre o
 * estabelecimento. Aqui ficam os dados de quem entra, a senha, os avisos e a
 * saída; o que o negócio vende fica em `/negocio`.
 *
 * O bloco do negócio no fim não é redundância com aquela tela — é a resposta à
 * pergunta "e o meu negócio, edito onde?", feita no único lugar onde ela
 * aparece naturalmente: dentro de configurações.
 */
export default async function PerfilEConta({ searchParams }: PropsDePagina) {
  const estado = lerEstado(await searchParams);

  if (estado === 'carregando') return <PerfilCarregando />;
  if (estado === 'erro') return <PerfilComErro />;

  return (
    <div className="flex max-w-(--medida-largura-de-leitura) flex-col gap-8">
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

        <Botao variante="secundaria">Editar dados</Botao>
      </Card>

      <Card className="flex flex-col gap-5">
        <TituloDeCard>Acesso</TituloDeCard>

        <Dado rotulo="E-mail" valor={PERFIL_DEMO.email} selo={<Selo tom="aprovado">Verificado</Selo>} />
        <Dado rotulo="Telefone" valor={PERFIL_DEMO.telefone} />

        <div className="flex flex-wrap items-center gap-4 border-t border-line pt-5">
          <Botao variante="secundaria">
            <Icone de={Senha} tamanho="acao" />
            Trocar a senha
          </Botao>
          <p className="text-apoio text-muted">Trocada pela última vez em 12/03/2026.</p>
        </div>
      </Card>

      <Preferencias perfil={PERFIL_DEMO} />

      {/*
        O negócio aparece aqui como ponte, não como conteúdo: quem procura
        "onde edito meu negócio" pensa em configurações, e a resposta honesta é
        mostrar o caminho em vez de duplicar a tela.
      */}
      <Card className="flex flex-wrap items-center gap-5">
        <div className="min-w-0 flex-1">
          <TituloDeCard>Sobre o negócio</TituloDeCard>
          <p className="mt-2 max-w-[62ch] text-apoio text-muted">
            Produtos, serviços, site e logo ficam em Meu negócio, no menu principal — é o que os
            agentes leem antes de propor qualquer anúncio, então vive fora das configurações, perto
            da mão.
          </p>
        </div>

        <Link href="/negocio" className={elo}>
          Abrir Meu negócio
        </Link>
      </Card>

      {/*
        Sair fica no fim e sozinho, com peso de fantasma. O §3 (Fitts) pede
        distância entre o que interrompe e o que se usa todo dia — e aqui o
        "todo dia" é tudo que está acima.
      */}
      <div className="flex flex-wrap items-center gap-4 border-t border-line pt-6">
        <Botao variante="fantasma">
          <Icone de={Sair} tamanho="acao" />
          Sair da conta
        </Botao>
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
      <CabecalhoDePagina titulo="Perfil e conta" />

      <Alerta tom="erro">
        Não consegui carregar seus dados. Seu acesso continua valendo — isto afeta só esta tela.
      </Alerta>

      <div className="flex flex-wrap items-center gap-4">
        <Botao variante="primaria">
          <Icone de={Seguir} tamanho="acao" />
          Tentar de novo
        </Botao>
        <Link href="/solicitacoes/nova" className={elo}>
          Avisar a equipe
        </Link>
      </div>
    </div>
  );
}
