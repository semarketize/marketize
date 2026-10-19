import Link from 'next/link';
import {
  Alerta,
  CabecalhoDePagina,
  Card,
  Icone,
  NadaPendente,
  SecaoDePagina,
  Selo,
  TituloDeCard,
  elo,
} from '@marketize/ui';
import { Conversa, Negocio, Prazo } from '@marketize/ui/icones';
import { contextoDaConta, type CampoNaTela, type VersaoNaTela } from '../../../../_dados/negocio';
import { carregarConta } from '../dados';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { conta } = await carregarConta(params);
  return { title: `Contexto · ${conta.nome} · Gestor` };
}

/**
 * O que os agentes leram antes de escrever qualquer coisa — fluxo-e-navegacao
 * §3.
 *
 * **A tela foi redesenhada porque mostrava campos que não existem.** Ela
 * renderizava `Marca` (tom de voz, logo, Instagram) e `Oferta` (preço,
 * imagem), e nenhum desses é coletado em lugar nenhum do produto. O que o
 * agente junta são os oito campos do briefing, numa tabela versionada — e o
 * versionamento é metade do valor: "o cliente diz que o anúncio mudou de tom"
 * só tem onde ser investigado se dá para ver o que mudou e quando.
 *
 * Três coisas nesta ordem, e a ordem é a das perguntas que trazem alguém aqui:
 * o que se sabe hoje, o que ainda falta perguntar, e o que mudou.
 *
 * **Somente leitura, e isso é decisão.** O contexto é o que o cliente
 * respondeu sobre o próprio negócio; um operador editando silenciosamente muda
 * o que a máquina vai dizer em nome dele. Edição exige autor, valor anterior e
 * motivo em `audit_log` — oferecer o campo antes disso seria oferecer uma
 * edição sem rastro.
 */
export default async function ContextoDaConta({ params }: { params: Promise<{ id: string }> }) {
  const { conta } = await carregarConta(params);
  const contexto = await contextoDaConta(conta.id);

  if (contexto === undefined) {
    return (
      <div className="flex flex-col gap-10">
        <Cabecalho nome={conta.nome} />
        <NadaPendente
          titulo="O agente ainda não aprendeu nada sobre este negócio"
          descricao="Sem briefing não há o que ler, e nenhum plano pode ser gerado. O contexto se preenche conversando — cada mensagem que ensina algo novo grava uma versão."
          saida={
            <Link href={`/contas/${conta.id}/conversa`} className={elo}>
              Ver a conversa
            </Link>
          }
        />
      </div>
    );
  }

  const corrente = contexto.versoes[0];
  const anteriores = contexto.versoes.slice(1);

  return (
    <div className="flex flex-col gap-10">
      <Cabecalho nome={conta.nome} />

      {/*
        O aviso que mais vale: o plano foi escrito sobre um briefing que já
        mudou. É a explicação mais comum para "o anúncio não combina mais com
        o negócio", e sem ela o operador procura no lugar errado.
      */}
      {contexto.plano?.desatualizado === true ? (
        <Alerta tom="atencao">
          O plano estratégico foi gerado sobre a versão {contexto.plano.versaoDoBriefing} do
          briefing, e o cliente já contou coisas novas desde então — a versão atual é a{' '}
          {corrente?.versao}. Gerar um plano novo é pedido do cliente, não ação de operador.
        </Alerta>
      ) : null}

      {corrente !== undefined ? (
        <SecaoDePagina
          titulo="O que o agente sabe hoje"
          descricao={`Versão ${corrente.versao}, ${origemPorExtenso(corrente.origem)} em ${corrente.quando}.`}
        >
          <Card className="flex flex-col gap-3">
            {corrente.campos.map((campo) => (
              <Linha key={campo.campo} campo={campo} />
            ))}
          </Card>
        </SecaoDePagina>
      ) : null}

      {/*
        O que falta é tão operacional quanto o que existe: enquanto houver
        campo em aberto, o Estrategista não escreve plano — e a tela diz qual
        pergunta está parando a conta.
      */}
      {contexto.faltaPerguntar.length > 0 ? (
        <SecaoDePagina
          titulo="O que o agente ainda não perguntou"
          descricao="Enquanto faltar algo aqui, o Estrategista não tem o suficiente para escrever o plano."
        >
          <Card className="flex flex-col gap-3">
            <ul className="flex flex-col gap-2">
              {contexto.faltaPerguntar.map((falta) => (
                <li key={falta.campo} className="flex items-baseline gap-2 text-corpo text-ink">
                  <Icone de={Conversa} tamanho="inline" className="shrink-0 text-muted" />
                  <span>{falta.rotulo}</span>
                </li>
              ))}
            </ul>
            <p className="max-w-[68ch] text-apoio text-muted">
              O agente pergunta sozinho ao longo da conversa. Não há o que fazer daqui — e forçar a
              pergunta de fora deixaria o cliente respondendo duas vezes.
            </p>
          </Card>
        </SecaoDePagina>
      ) : null}

      {contexto.plano !== undefined ? (
        <SecaoDePagina titulo="O plano estratégico" descricao="O mais recente desta conta.">
          <Card className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <TituloDeCard como="h3">{ESTADO_DO_PLANO[contexto.plano.estado].texto}</TituloDeCard>
              <Selo tom={ESTADO_DO_PLANO[contexto.plano.estado].tom}>
                {ESTADO_DO_PLANO[contexto.plano.estado].selo}
              </Selo>
              {contexto.plano.versaoDoBriefing !== undefined ? (
                <Selo tom="neutro">Sobre a versão {contexto.plano.versaoDoBriefing}</Selo>
              ) : null}
              <span className="ml-auto inline-flex items-center gap-1.5 text-micro text-muted tabular-nums">
                <Icone de={Prazo} tamanho="inline" />
                {contexto.plano.quando}
              </span>
            </div>
            {contexto.plano.resumo !== undefined ? (
              <p className="max-w-[68ch] text-corpo text-ink">{contexto.plano.resumo}</p>
            ) : null}
          </Card>
        </SecaoDePagina>
      ) : null}

      {anteriores.length > 0 ? (
        <SecaoDePagina
          titulo="O que mudou"
          descricao="Cada versão é uma conversa que ensinou algo novo. A anterior nunca é alterada — é assim que dá para voltar e ver o que o agente sabia naquele dia."
        >
          <div className="flex flex-col gap-4">
            {anteriores.map((versao) => (
              <CartaoDeVersao key={versao.id} versao={versao} />
            ))}
          </div>
        </SecaoDePagina>
      ) : null}
    </div>
  );
}

function Cabecalho({ nome }: { nome: string }) {
  return (
    <>
      <CabecalhoDePagina
        titulo="Contexto"
        descricao={`Exatamente o que os agentes leram sobre ${nome} para montar a estratégia e escrever os anúncios.`}
      />
      <Alerta tom="informacao">
        Somente leitura. Corrigir o contexto é pedido do cliente pela conversa — edição de operador
        sem autor, valor anterior e motivo contradiz o registro em auditoria.
      </Alerta>
    </>
  );
}

/**
 * Uma versão antiga, fechada por padrão no que ela **mudou**.
 *
 * Repetir os oito campos de cada versão faria o histórico crescer em telas de
 * rolagem e esconder exatamente o que se vem ver. A versão antiga mostra o que
 * mexeu; o resto estava igual ao de cima.
 */
function CartaoDeVersao({ versao }: { versao: VersaoNaTela }) {
  const mudados = versao.campos.filter((c) => c.mudou);

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <TituloDeCard como="h3">Versão {versao.versao}</TituloDeCard>
        <Selo tom="neutro">
          <span className="inline-flex items-center gap-1.5">
            <Icone de={versao.origem === 'conversa' ? Conversa : Negocio} tamanho="inline" />
            {origemPorExtenso(versao.origem)}
          </span>
        </Selo>
        <span className="ml-auto text-micro text-muted tabular-nums">{versao.quando}</span>
      </div>

      {mudados.length > 0 ? (
        <div className="flex flex-col gap-3">
          {mudados.map((campo) => (
            <Linha key={campo.campo} campo={campo} />
          ))}
        </div>
      ) : (
        /*
          A mais antiga do recorte não tem com quem comparar — marcar tudo como
          "mudou" ali inventaria uma mudança que ninguém fez.
        */
        <p className="text-apoio text-muted">
          A primeira versão deste recorte. Não há uma anterior aqui com que comparar.
        </p>
      )}
    </Card>
  );
}

function Linha({ campo }: { campo: CampoNaTela }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line pb-3 last:border-b-0 last:pb-0">
      <span className="text-apoio text-muted">{campo.rotulo}</span>
      {campo.valor === undefined ? (
        /*
          Campo em aberto não some, como sumia antes: aqui ele **é** a
          informação — é a pergunta que está segurando o plano da conta.
        */
        <span className="text-corpo text-muted">ainda não perguntado</span>
      ) : (
        <span className="max-w-[48ch] text-right text-corpo text-ink">{campo.valor}</span>
      )}
    </div>
  );
}

const ESTADO_DO_PLANO = {
  escrevendo: { texto: 'Sendo escrito agora', selo: 'Em curso', tom: 'pendente' as const },
  pronto: { texto: 'Pronto, esperando o cliente', selo: 'Aguardando', tom: 'pendente' as const },
  aprovado: { texto: 'Aprovado pelo cliente', selo: 'Aprovado', tom: 'aprovado' as const },
  rejeitado: { texto: 'Rejeitado pelo cliente', selo: 'Rejeitado', tom: 'neutro' as const },
  falhou: { texto: 'Não saiu', selo: 'Falhou', tom: 'rejeitado' as const },
};

function origemPorExtenso(origem: 'conversa' | 'portal'): string {
  return origem === 'conversa' ? 'pela conversa' : 'pelo portal';
}
