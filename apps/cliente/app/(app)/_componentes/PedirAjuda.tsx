'use client';

import Link from 'next/link';
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import {
  Alerta,
  AreaDeTexto,
  BlocoDoAgente,
  Botao,
  EnvioDeArquivo,
  Icone,
  Modal,
  Seletor,
  cn,
  elo,
  useAvisos,
  type ArquivoEscolhido,
  type VarianteDeBotao,
} from '@marketize/ui';
import { Aprovado, Suporte } from '@marketize/ui/icones';
import { enviarPedidoDeAjuda } from './acoes';

/**
 * Pedir ajuda — o único caminho para abrir uma solicitação (RF-10, §5).
 *
 * **Não existe mais uma rota para isto.** `/solicitacoes/nova` foi apagada em
 * 22/09/2026: era um formulário de página inteira que fazia exatamente o que
 * este modal faz, e manter os dois significava manter duas taxonomias, dois
 * textos de apoio e duas promessas de prazo em sincronia à mão. O histórico
 * mora em `/configuracoes/solicitacoes`; abrir um pedido é sempre esta camada.
 *
 * **Por que camada e não rota.** ADR-0007: rota para o que é longo, linkável e
 * precisa sobreviver a um refresh; camada para o que devolve a pessoa de onde
 * ela veio. Pedir ajuda é interrupção — quem está olhando uma campanha e
 * estranha um número quer perguntar *sobre aquilo* e continuar olhando. Sair
 * da página faria perder o contexto que motivou a pergunta.
 *
 * **E é justamente esse contexto que o modal agora carrega.** Quem chama pode
 * dizer de onde está pedindo (`sobre`) e do que se trata (`tipo`). A pessoa
 * não digita isso — ela clicou em "avise a equipe" dentro de um erro de
 * cobrança, e o pedido já sai dizendo que veio dali. É o que uma rota única de
 * formulário nunca conseguiu fazer: lá, todo pedido começava em branco, e a
 * informação mais útil para quem vai atender — onde a pessoa estava quando
 * travou — dependia dela lembrar de escrever.
 */
type ContextoDoPedido = {
  /** Onde a pessoa estava. Vira etiqueta no pedido, não campo para preencher. */
  sobre?: string;
  /** Pré-seleciona a classificação quando quem chama já sabe. */
  tipo?: string;
};

type Ajuda = { abrir: (contexto?: ContextoDoPedido) => void };

const ContextoDeAjuda = createContext<Ajuda | null>(null);

/**
 * Dá a toda tela do app o poder de abrir o pedido, e monta o botão flutuante.
 *
 * O contexto existe porque quase todo chamador é componente de servidor — as
 * telas de erro, `EmBreve`, o rodapé de Início. Elas não podem segurar estado
 * nem abrir modal; o que podem é renderizar `EloDeAjuda`, que é cliente e
 * alcança este provedor.
 *
 * **Não existe mais botão flutuante.** Ele era um retângulo fixo no canto
 * inferior direito, e em toda tela densa esse canto tem conteúdo: a barra de
 * aprovação do plano, a última linha da tabela de campanhas, o rodapé da
 * memória de cálculo. Chegou a cobrir uma ação a ponto de deixá-la
 * inclicável.
 *
 * A porta permanente é `AjudaNoRodape`, na sidebar — sempre alcançável e
 * nunca por cima de nada. Restringir o flutuante ao Início foi um passo
 * intermediário; com o rodapé cobrindo toda rota, ele virou uma segunda porta
 * para a mesma sala, e a menos contextual das duas.
 */
export function ProvedorDeAjuda({ children }: { children: ReactNode }) {
  const [contexto, setContexto] = useState<ContextoDoPedido | null>(null);

  const abrir = useCallback((novo?: ContextoDoPedido) => {
    setContexto(novo ?? {});
  }, []);

  const valor = useMemo<Ajuda>(() => ({ abrir }), [abrir]);

  return (
    <ContextoDeAjuda.Provider value={valor}>
      {children}

      {/*
        Montado sob condição, e não sempre com `aberto={false}`: o conteúdo é
        formulário, e o `Modal` mantém filhos montados enquanto fechado para
        ter animação de saída. Sem isto, o texto digitado e descartado numa
        abertura reapareceria na seguinte — e agora que este é o único caminho
        para pedir, isso aconteceria com frequência.
      */}
      {contexto !== null ? (
        <ModalDeAjuda contexto={contexto} aoFechar={() => setContexto(null)} />
      ) : null}
    </ContextoDeAjuda.Provider>
  );
}

function useAjuda(): Ajuda {
  const ajuda = useContext(ContextoDeAjuda);
  if (ajuda === null) {
    throw new Error('EloDeAjuda e BotaoDeAjuda só funcionam dentro de ProvedorDeAjuda.');
  }
  return ajuda;
}

/**
 * "avise a equipe" no meio de uma frase.
 *
 * `<button>` com aparência de link, e não `<a>`: abrir camada é ação, não
 * navegação (§1.9). Um link prometeria um endereço que não existe mais e
 * quebraria o "abrir em nova aba" que qualquer pessoa tenta num link.
 */
export function EloDeAjuda({
  children,
  sobre,
  tipo,
  antes,
}: {
  children: ReactNode;
  sobre?: string;
  tipo?: string;
  /**
   * Roda antes de abrir. Existe para **um** caso, e ele é obrigatório quando
   * aparece: chamar este elo de dentro de outro modal, que precisa fechar
   * primeiro.
   *
   * Sem isto os dois ficam abertos ao mesmo tempo — foi o que aconteceu no
   * rodapé de "Criar um projeto", e a verificação em navegador contou dois
   * `<dialog open>` na página. O estrago não é só visual: `showModal()`
   * empilha camadas superiores, o Esc fecha só a de cima e deixa a de baixo
   * órfã, e o contador de trava de rolagem do `Modal` passa a esperar dois
   * fechamentos para devolver a rolagem da página.
   */
  antes?: () => void;
}) {
  const { abrir } = useAjuda();

  return (
    <button
      type="button"
      onClick={() => {
        antes?.();
        abrir({
          ...(sobre !== undefined ? { sobre } : {}),
          ...(tipo !== undefined ? { tipo } : {}),
        });
      }}
      aria-haspopup="dialog"
      className={cn(elo, 'text-left')}
    >
      {children}
    </button>
  );
}

/** A mesma ação com peso de botão — para quando ela é a saída principal da tela. */
export function BotaoDeAjuda({
  children,
  variante = 'primaria',
  sobre,
  tipo,
}: {
  children: ReactNode;
  variante?: VarianteDeBotao;
  sobre?: string;
  tipo?: string;
}) {
  const { abrir } = useAjuda();

  return (
    <Botao
      variante={variante}
      aria-haspopup="dialog"
      onClick={() =>
        abrir({
          ...(sobre !== undefined ? { sobre } : {}),
          ...(tipo !== undefined ? { tipo } : {}),
        })
      }
    >
      {children}
    </Botao>
  );
}

/* ──────────────────────────── O botão flutuante ─────────────────────────── */

/**
 * A taxonomia de solicitação — RF-10 e §5.
 *
 * Rótulos em linguagem de cliente, não de sistema: "Trocar a foto do anúncio",
 * nunca `alterar_criativo`. O §5 é explícito — a pessoa não precisa saber o
 * nome técnico de nada, e obrigá-la a escolher entre termos que ela não usa é
 * onde o pedido deixa de ser aberto.
 *
 * "Outra coisa" fecha a lista de propósito. Uma taxonomia sem escape empurra a
 * pessoa a escolher errado, e pedido classificado errado custa mais para a
 * operação do que pedido sem classificação nenhuma.
 */
const TIPOS = [
  { valor: '', rotulo: 'Escolha o que mais se parece' },
  { valor: 'criativo', rotulo: 'Trocar a foto ou o vídeo do anúncio' },
  { valor: 'verba', rotulo: 'Mudar quanto estou investindo' },
  { valor: 'pausar', rotulo: 'Pausar ou retomar uma campanha' },
  { valor: 'publico', rotulo: 'Mudar quem vê o anúncio' },
  { valor: 'conexao', rotulo: 'Problema com a conta de anúncios' },
  { valor: 'outro', rotulo: 'Outra coisa' },
];

const PRAZO_DE_RESPOSTA = 'Resposta em menos de 4 horas úteis.';

/**
 * "Falar com suporte" no rodapé da sidebar, ao lado das notificações.
 *
 * **É o caminho permanente**, e o flutuante é o atalho do Início. A diferença
 * importa: restringir o flutuante a uma rota resolveu a sobreposição e deixou
 * metade do app sem porta nenhuma — medido, `/anuncios` ficou com zero
 * caminhos para a equipe no estado normal.
 *
 * O rodapé é o lugar certo porque é onde o produto já põe ação ambiente: o
 * sino de notificações mora aqui pelo mesmo motivo. Sempre alcançável, nunca
 * por cima de conteúdo.
 *
 * Mesmo desenho do sino, de propósito — dois controles vizinhos com a mesma
 * função e aparências diferentes fazem a pessoa procurar a diferença que não
 * existe.
 */
export function AjudaNoRodape() {
  const { abrir } = useAjuda();

  return (
    <button
      type="button"
      onClick={() => abrir()}
      aria-haspopup="dialog"
      className="alvo-de-toque flex w-full items-center gap-2.5 rounded-controle px-3 py-1.5 text-apoio text-ink transition-colors duration-(--movimento-rapido) ease-out hover:bg-mist foco-visivel"
    >
      <Icone de={Suporte} tamanho="menu" />
      <span className="flex-1 text-left">Falar com suporte</span>
    </button>
  );
}

/**
 * O que o agente entende de cada tipo de pedido — ADR-0010 §3.
 *
 * **Andaime, e o comentário existe para ninguém confundir.** No produto de
 * verdade quem produz isto é o Gestor de Mídia: lê o texto livre, lê o estado
 * atual da conta e devolve a mudança concreta em saída estruturada. Aqui são
 * interpretações plausíveis por tipo, fixas, porque o passo que precisa ser
 * revisado é a **tela de confirmação**, não a qualidade da interpretação.
 *
 * Tipo sem entrada aqui é tipo que nenhuma ação resolve — vai para a fila do
 * operador, que é o nível 3.
 */
type Interpretacao = {
  /** O que vai acontecer, em uma linha. Vira o título da confirmação. */
  resumo: string;
  antes: string;
  depois: string;
  /**
   * O que a mudança custa, quando custa. Aparece **antes** da confirmação,
   * porque era o operador quem avisava disso e ele saiu do caminho.
   */
  consequencia?: string;
  /** Até quando o desfazer vale, em palavras. */
  desfazer: string;
  /**
   * O que o desfazer **não** devolve. Mudar público reinicia o aprendizado da
   * plataforma, e voltar atrás não traz o aprendizado de volta — dizer só
   * "dá para desfazer" seria meia verdade no lugar onde ela custa mais caro.
   */
  ressalva?: string;
};

const INTERPRETACOES: Record<string, Interpretacao> = {
  criativo: {
    resumo: 'Trocar a arte de “Pão na chapa — bairro Savassi”',
    antes: 'Pão na chapa (no ar desde 12/09)',
    depois: 'A foto que você acabou de enviar',
    desfazer: 'a qualquer momento',
  },
  verba: {
    resumo: 'Mudar a verba de “Pão na chapa — bairro Savassi”',
    antes: 'R$ 800,00 no ciclo',
    depois: 'R$ 1.000,00 no ciclo',
    consequencia:
      'A taxa de gestão dos R$ 200,00 a mais é cobrada antes de a mudança valer. Você vê a conta no passo seguinte.',
    desfazer: 'antes do pagamento',
  },
  pausar: {
    resumo: 'Pausar “Pão na chapa — bairro Savassi”',
    antes: 'Ativa, gastando cerca de R$ 32,00 por dia',
    depois: 'Pausada — para de gastar agora',
    desfazer: 'a qualquer momento',
  },
  publico: {
    resumo: 'Mudar quem vê “Pão na chapa — bairro Savassi”',
    antes: '25 a 55 anos · 3 km da Savassi',
    depois: 'Mulheres de 25 a 45 anos · 3 km da Savassi',
    consequencia:
      'Mudar o público reinicia o aprendizado da Meta. O custo por resultado costuma subir por 3 a 5 dias antes de estabilizar de novo.',
    desfazer: 'por 24 horas',
    ressalva:
      'Desfazer devolve o público antigo, mas não devolve o aprendizado — ele recomeça de qualquer jeito.',
  },
};

type Etapa = 'pedindo' | 'confirmando' | 'feito' | 'enfileirado' | 'nao_enviou';

function ModalDeAjuda({
  contexto,
  aoFechar,
}: {
  contexto: ContextoDoPedido;
  aoFechar: () => void;
}) {
  const [tipo, setTipo] = useState(contexto.tipo ?? '');
  const [descricao, setDescricao] = useState('');
  const [anexos, setAnexos] = useState<ArquivoEscolhido[]>([]);
  const [etapa, setEtapa] = useState<Etapa>('pedindo');
  const [trabalhando, setTrabalhando] = useState(false);
  const avisar = useAvisos();

  /**
   * A identidade deste pedido, criada quando o modal abre.
   *
   * **É ela que impede o pedido duplicado sem juntar pedidos diferentes.**
   * Clicar duas vezes manda a mesma identidade e o banco conta mais uma vez;
   * abrir o modal de novo cria outra, e assunto novo é pedido novo. Dedupar
   * por tipo faria o segundo pedido da pessoa desaparecer com o texto dele.
   *
   * No inicializador do `useState`, não no corpo: no corpo ela mudaria a cada
   * redesenho, e um clique depois de um redesenho viraria pedido duplicado.
   */
  const [pedidoId] = useState(() => crypto.randomUUID());

  const interpretacao = INTERPRETACOES[tipo];

  /**
   * Quem resolve o pedido — ADR-0010, os três níveis.
   *
   * Tipo mapeado vai para a confirmação do diff e executa na hora (nível 2).
   * O que sobra é exceção e vai para a fila do operador (nível 3).
   */
  const interpretar = () => {
    setTrabalhando(true);

    // Tipo mapeado segue para a confirmação do diff, que é interface e não
    // rede — por isso este caminho continua local.
    if (interpretacao !== undefined) {
      window.setTimeout(() => {
        setTrabalhando(false);
        setEtapa('confirmando');
      }, 700);
      return;
    }

    // **O nível 3 agora sai da máquina.** Era `setTimeout` e "Pedido enviado"
    // sem nada ter sido enviado: não existia tabela de solicitações, e este
    // mesmo modal é o escape humano do gargalo dos 40% (§7 do fluxo).
    void enviarPedidoDeAjuda({
      pedidoId,
      classificacao: tipo,
      descricao,
      ...(contexto.sobre === undefined ? {} : { sobre: contexto.sobre }),
      ...(anexos.length === 0 ? {} : { anexos: anexos.length }),
    })
      .then((resultado) => {
        setTrabalhando(false);
        setEtapa(resultado.tipo === 'aberto' ? 'enfileirado' : 'nao_enviou');
      })
      .catch(() => {
        setTrabalhando(false);
        setEtapa('nao_enviou');
      });
  };

  const executar = () => {
    setTrabalhando(true);
    window.setTimeout(() => {
      setTrabalhando(false);
      setEtapa('feito');
    }, 700);
  };

  const desfazer = () => {
    aoFechar();
    avisar({ tom: 'informacao', mensagem: 'Desfeito', detalhe: 'A campanha voltou como estava.' });
  };

  /* ── O pedido não saiu ────────────────────────────────────────────── */
  if (etapa === 'nao_enviou') {
    return (
      <Modal
        aberto
        titulo="Não consegui enviar"
        aoFechar={aoFechar}
        tamanho="sm"
        acoes={
          <>
            <Botao variante="primaria" onClick={interpretar} carregando={trabalhando}>
              Tentar de novo
            </Botao>
            <Botao variante="secundaria" onClick={aoFechar}>
              Fechar
            </Botao>
          </>
        }
      >
        {/*
          **Dizer que falhou, e não "Pedido enviado".** A tela antiga celebrava
          sempre, porque nada era enviado de verdade e não havia como falhar.
          Agora há — e quem acha que pediu ajuda e não pediu fica esperando uma
          resposta que nunca vem, que é pior do que saber na hora.
        */}
        <div className="flex flex-col gap-2">
          <p className="text-corpo text-ink">
            O seu pedido não chegou até a gente. O texto continua aqui — tente de novo.
          </p>
          <p className="text-apoio text-muted">
            Se continuar assim, fale com o agente no WhatsApp: por lá ele chega.
          </p>
        </div>
      </Modal>
    );
  }

  /* ── Nível 3: virou pedido para gente ─────────────────────────────── */
  if (etapa === 'enfileirado') {
    return (
      <Modal
        aberto
        titulo="Pedido enviado"
        aoFechar={aoFechar}
        tamanho="sm"
        acoes={
          <>
            <Botao variante="primaria" onClick={aoFechar}>
              Voltar ao que eu estava fazendo
            </Botao>
            <Link href="/configuracoes/solicitacoes" className={elo} onClick={aoFechar}>
              Ver meus pedidos
            </Link>
          </>
        }
      >
        {/*
          O §1.9 proíbe ícone carregando significado sozinho e o §2 proíbe cor
          transmitindo estado sozinha: por isso o certo vem acompanhado da
          frase, e não no lugar dela.
        */}
        <div className="flex items-start gap-3">
          <Icone de={Aprovado} tamanho="acao" className="mt-0.5 shrink-0 text-aprovado" />
          <div className="flex flex-col gap-2">
            <p className="text-corpo text-ink">
              Este é dos que precisam de gente. {PRAZO_DE_RESPOSTA}
            </p>
            <p className="text-apoio text-muted">
              A resposta vem por escrito e fica guardada junto do pedido — você também recebe um
              aviso aqui no painel.
            </p>
          </div>
        </div>
      </Modal>
    );
  }

  /* ── Nível 2, depois de executar ──────────────────────────────────── */
  if (etapa === 'feito' && interpretacao !== undefined) {
    return (
      <Modal
        aberto
        titulo="Feito"
        aoFechar={aoFechar}
        tamanho="sm"
        acoes={
          <>
            <Botao variante="primaria" onClick={aoFechar}>
              Voltar ao que eu estava fazendo
            </Botao>
            {/* O desfazer é ação, não link: ele muda a campanha. */}
            <Botao variante="secundaria" onClick={desfazer}>
              Desfazer
            </Botao>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <div className="flex items-start gap-3">
            <Icone de={Aprovado} tamanho="acao" className="mt-0.5 shrink-0 text-aprovado" />
            <div className="flex flex-col gap-2">
              <p className="text-corpo text-ink">{interpretacao.resumo}.</p>
              <p className="text-apoio text-muted">
                Já valeu — o agente aplicou agora. Dá para desfazer {interpretacao.desfazer}, aqui
                ou na linha do tempo da campanha.
              </p>
            </div>
          </div>

          {/*
            A ressalva vem junto do sucesso, não escondida. Dizer só "dá para
            desfazer" quando o desfazer não devolve tudo é meia verdade no
            lugar onde ela custa mais caro.
          */}
          {interpretacao.ressalva !== undefined ? (
            <p className="rounded-campo bg-mist px-4 py-3 text-apoio text-ink">
              {interpretacao.ressalva}
            </p>
          ) : null}
        </div>
      </Modal>
    );
  }

  /* ── Nível 2, confirmação do diff ─────────────────────────────────── */
  if (etapa === 'confirmando' && interpretacao !== undefined) {
    return (
      <Modal
        aberto
        titulo="O agente entendeu assim"
        descricao="Confira antes de aplicar. Se não for isso, volte e escreva de outro jeito."
        aoFechar={aoFechar}
        fecharNoBackdrop={false}
        acoes={
          <>
            <Botao variante="primaria" carregando={trabalhando} onClick={executar}>
              Confirmar e aplicar
            </Botao>
            <Botao variante="fantasma" onClick={() => setEtapa('pedindo')}>
              Não é isso, voltar
            </Botao>
          </>
        }
      >
        <div className="flex flex-col gap-6">
          <BlocoDoAgente agente="Gestor de Mídia" quando="agora">
            <p className="text-titulo-de-card font-medium">{interpretacao.resumo}</p>

            {/*
              O estado anterior ao lado do novo, e não só o novo.

              É o que faz a pessoa **ler** em vez de confirmar no automático:
              comparar exige olhar os dois. Mostrar só o resultado
              transformaria a confirmação naquele "sim" que ninguém lê, que é
              exatamente o risco de tirar o operador do caminho (ADR-0010,
              Risco 1).
            */}
            <dl className="mt-5 flex flex-col gap-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-signal-200 pb-3">
                <dt className="text-apoio text-muted">Como está hoje</dt>
                <dd className="text-corpo text-ink">{interpretacao.antes}</dd>
              </div>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <dt className="text-apoio font-medium text-ink">Como vai ficar</dt>
                <dd className="text-corpo font-medium text-ink">{interpretacao.depois}</dd>
              </div>
            </dl>
          </BlocoDoAgente>

          {/*
            A consequência antes da mudança, não depois. Era o operador quem
            avisava que mudar público reinicia o aprendizado da plataforma; sem
            ele no caminho, o aviso precisa estar aqui — no instante da
            decisão, que é onde ele serve (ADR-0010 §4).
          */}
          {interpretacao.consequencia !== undefined ? (
            <Alerta tom="atencao">{interpretacao.consequencia}</Alerta>
          ) : null}

          <p className="text-apoio text-muted">Você pediu: “{descricao.trim()}”</p>
        </div>
      </Modal>
    );
  }

  /* ── O pedido ─────────────────────────────────────────────────────── */
  const resolveNaHora = interpretacao !== undefined;

  return (
    <Modal
      aberto
      titulo="Falar com suporte"
      descricao="Conte o que você precisa com suas palavras. O agente resolve o que dá na hora; o resto vai para a equipe."
      aoFechar={aoFechar}
      // Há texto a perder aqui dentro: fechar sem perguntar é aceitável quando
      // o modal só mostra, não quando ele guarda o que a pessoa escreveu.
      //
      // Sem `focoInicial` de propósito, apesar de o modal pedir digitação. O
      // primeiro controle é um `<select>`, e select focado consome seta para
      // cima e para baixo trocando de valor — quem abrisse e tentasse rolar a
      // lista mudaria a classificação do próprio pedido sem perceber. Com o
      // foco no diálogo, o leitor de tela anuncia título e descrição, e a
      // descrição aqui é justamente a instrução de como escrever.
      fecharNoBackdrop={false}
      acoes={
        <>
          <Botao
            variante="primaria"
            carregando={trabalhando}
            onClick={interpretar}
            disabled={tipo === '' || descricao.trim() === ''}
          >
            {resolveNaHora ? 'Ver o que vai mudar' : 'Enviar pedido'}
          </Botao>
          <Botao variante="fantasma" onClick={aoFechar}>
            Cancelar
          </Botao>

          {/*
            O prazo deixou de valer para tudo. Prometer 4 horas para pausar uma
            campanha — que o agente resolve em segundos — era a interface
            escondendo a autonomia que o produto já tinha.
          */}
          <p className="text-apoio text-muted">
            {tipo === ''
              ? 'Depende do que você precisa.'
              : resolveNaHora
                ? 'O agente resolve agora, sem esperar.'
                : PRAZO_DE_RESPOSTA}
          </p>
        </>
      }
    >
      <div className="flex flex-col gap-6">
        {/*
          De onde o pedido saiu, quando quem chamou soube dizer. Não é campo:
          a pessoa não preenche e não corrige — é a etiqueta que o produto
          anexa por ela, e mostrá-la existe para ela saber que foi anexada.
        */}
        {contexto.sobre !== undefined ? (
          <p className="flex flex-wrap items-center gap-2 rounded-container bg-mist px-3 py-2.5 text-apoio text-muted">
            {/* O espaço é literal, não só o `gap`: o leitor de tela lê o
                texto concatenado dos dois elementos, e sem ele sai
                "Sobre:Erro ao carregar" numa palavra só. */}
            <span>Sobre: </span>
            <span className="font-medium text-ink">{contexto.sobre}</span>
          </p>
        ) : null}

        <Seletor
          rotulo="Do que se trata"
          apoio="Serve para o agente saber o que fazer. Se nada encaixar, escolha “Outra coisa” — aí vai para a equipe."
          opcoes={TIPOS}
          value={tipo}
          onChange={(e) => setTipo(e.target.value)}
          required
        />

        <AreaDeTexto
          rotulo="O que você precisa"
          apoio="Escreva do seu jeito, como falaria com alguém do balcão. Quanto mais concreto, menos ida e volta."
          placeholder="As fotos da vitrine estão velhas, tirei umas novas ontem de manhã. Dá para usar essas no lugar?"
          required
          rows={4}
          limite={1000}
          escrito={descricao.length}
          value={descricao}
          onChange={(e) => setDescricao(e.target.value)}
        />

        <EnvioDeArquivo
          rotulo="Anexos"
          apoio="Foto, vídeo ou print. Ajuda quando é mais fácil mostrar que explicar."
          arquivos={anexos}
          aoEscolher={(arquivos) =>
            setAnexos((atuais) => [
              ...atuais,
              ...arquivos.map((arquivo, indice): ArquivoEscolhido => {
                const base = { id: `${arquivo.name}-${String(atuais.length + indice)}`, arquivo };
                return arquivo.type.startsWith('image/')
                  ? { ...base, previa: URL.createObjectURL(arquivo) }
                  : base;
              }),
            ])
          }
          aoRemover={(id) => setAnexos((atuais) => atuais.filter((a) => a.id !== id))}
        />

        {/*
          Antes esta linha dizia que "algumas mudanças o agente resolve
          sozinho" — informação verdadeira e inútil, porque não dizia quais.
          Agora o rodapé do modal responde por tipo, e aqui fica só o caminho
          para o histórico.
        */}
        <p className="border-t border-line pt-5 text-apoio text-muted">
          Tudo que você pedir fica registrado —{' '}
          <Link href="/configuracoes/solicitacoes" className={elo} onClick={aoFechar}>
            veja o histórico
          </Link>
          .
        </p>
      </div>
    </Modal>
  );
}
