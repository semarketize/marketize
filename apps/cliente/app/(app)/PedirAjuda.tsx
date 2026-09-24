'use client';

import Link from 'next/link';
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { usePathname } from 'next/navigation';
import {
  AreaDeTexto,
  Botao,
  EnvioDeArquivo,
  Icone,
  Modal,
  Seletor,
  cn,
  elo,
  type ArquivoEscolhido,
  type VarianteDeBotao,
} from '@marketize/ui';
import { Aprovado, Solicitacoes } from '@marketize/ui/icones';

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
 * **O botão flutuante só existe no Início.** Ele é um retângulo fixo no canto
 * inferior direito, e em toda tela densa esse canto tem conteúdo: a barra de
 * aprovação do plano, a última linha da tabela de campanhas, o rodapé da
 * memória de cálculo. Já cobriu uma ação a ponto de deixá-la inclicável.
 *
 * O Início é a única tela onde aquele canto é reconhecidamente vazio — e é
 * também onde alguém perdido chega primeiro. Nas demais, o caminho para a
 * equipe é o `EloDeAjuda` dentro do contexto em que a dúvida nasceu, que já
 * sai etiquetado com o assunto e é mais útil que um botão genérico.
 *
 * O **provedor** continua em toda rota: é ele que faz o modal existir para os
 * elos inline. Só o botão some.
 */
export function ProvedorDeAjuda({ children }: { children: ReactNode }) {
  const [contexto, setContexto] = useState<ContextoDoPedido | null>(null);
  const caminho = usePathname();

  const abrir = useCallback((novo?: ContextoDoPedido) => {
    setContexto(novo ?? {});
  }, []);

  const valor = useMemo<Ajuda>(() => ({ abrir }), [abrir]);

  return (
    <ContextoDeAjuda.Provider value={valor}>
      {children}

      {caminho === '/' ? <BotaoFlutuante aoAbrir={() => abrir()} /> : null}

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
        abrir({ ...(sobre !== undefined ? { sobre } : {}), ...(tipo !== undefined ? { tipo } : {}) });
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
      onClick={() => abrir({ ...(sobre !== undefined ? { sobre } : {}), ...(tipo !== undefined ? { tipo } : {}) })}
    >
      {children}
    </Botao>
  );
}

/* ──────────────────────────── O botão flutuante ─────────────────────────── */

/**
 * "Falar com a equipe" no rodapé da sidebar, ao lado das notificações.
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
      <Icone de={Solicitacoes} tamanho="menu" />
      <span className="flex-1 text-left">Falar com a equipe</span>
    </button>
  );
}

/**
 * Canto inferior direito, fixo — **só no Início** (ver `ProvedorDeAjuda`).
 *
 * A barra do celular neste app é superior (`BarraDoCelular` fecha com
 * `border-b`), então não há disputa por espaço embaixo em nenhuma largura — o
 * botão usa o mesmo canto nas duas.
 */
function BotaoFlutuante({ aoAbrir }: { aoAbrir: () => void }) {
  return (
    /*
      `pointer-events-none` na caixa e `auto` no botão.

      Sem isso a caixa inteira — 205px de largura, porque o rótulo em
      `opacity: 0` continua ocupando espaço — roubava o clique de tudo que
      passasse por baixo dela. Medido em `/plano/midia`: `elementFromPoint` no
      centro de "Pedir um ajuste" devolvia esta `<div>`, e o botão não
      respondia. Área invisível que intercepta clique é o pior tipo de defeito
      de camada: nada na tela explica por que o clique não funcionou.
    */
    <div className="group pointer-events-none fixed right-5 bottom-5 z-40 flex items-center gap-3 amplo:right-8 amplo:bottom-8">
      {/*
        O rótulo à esquerda não é decoração: o §1.9 pede que botão só-ícone
        tenha `aria-label` **e** dica visível, e `Dica` ainda não existe no
        sistema. Enquanto não existir, este par resolve a regra inteira — o
        `aria-label` atende quem ouve, o rótulo revelado atende quem vê e não
        reconhece o glifo. `aria-hidden` nele para o nome não ser anunciado
        duas vezes.
      */}
      <span
        aria-hidden
        className={cn(
          'pointer-events-none rounded-controle bg-ink px-3 py-1.5 text-apoio text-paper',
          'opacity-0 transition-opacity duration-(--movimento-rapido) ease-out',
          'group-hover:opacity-100 group-focus-within:opacity-100',
          // Escondido em telas estreitas: ali ele roubaria largura do conteúdo
          // sem ter o hover que o revelaria.
          'hidden amplo:block',
        )}
      >
        Falar com a equipe
      </span>

      <button
        type="button"
        onClick={aoAbrir}
        aria-label="Falar com a equipe"
        aria-haspopup="dialog"
        // Devolve o clique só ao botão, que é o único pedaço desta caixa que
        // deve recebê-lo.
        style={{ pointerEvents: 'auto' }}
        className={cn(
          'alvo-de-toque grid size-14 place-items-center rounded-full',
          'bg-signal-600 text-paper shadow-toast',
          'transition-colors duration-(--movimento-rapido) ease-out hover:bg-signal-800',
          'foco-visivel [--foco-offset-local:3px]',
        )}
      >
        <Icone de={Solicitacoes} tamanho="acao" />
      </button>
    </div>
  );
}

/* ────────────────────────────────── O modal ─────────────────────────────── */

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
  const [enviando, setEnviando] = useState(false);
  const [enviado, setEnviado] = useState(false);

  const enviar = () => {
    setEnviando(true);
    window.setTimeout(() => {
      setEnviando(false);
      setEnviado(true);
    }, 600);
  };

  if (enviado) {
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
            <p className="text-corpo text-ink">Chegou na fila da equipe. {PRAZO_DE_RESPOSTA}</p>
            <p className="text-apoio text-muted">
              A resposta vem por escrito e fica guardada junto do pedido — você também recebe um
              aviso aqui no painel.
            </p>
          </div>
        </div>
      </Modal>
    );
  }

  return (
    <Modal
      aberto
      titulo="Falar com a equipe"
      descricao="Conte o que você precisa com suas palavras. Alguém lê, responde por escrito, e a resposta fica guardada junto do pedido."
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
            carregando={enviando}
            onClick={enviar}
            disabled={tipo === '' || descricao.trim() === ''}
          >
            Enviar pedido
          </Botao>
          <Botao variante="fantasma" onClick={aoFechar}>
            Cancelar
          </Botao>
          <p className="text-apoio text-muted">{PRAZO_DE_RESPOSTA}</p>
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
            <span>Sobre:{' '}</span>
            <span className="font-medium text-ink">{contexto.sobre}</span>
          </p>
        ) : null}

        <Seletor
          rotulo="Do que se trata"
          apoio="Serve para a gente encaminhar mais rápido. Se nada encaixar, escolha “Outra coisa”."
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
          O que a página apagada dizia no rodapé e valia manter: nem todo
          pedido precisa de gente, e saber disso muda a expectativa de quem
          está esperando resposta.
        */}
        <p className="border-t border-line pt-5 text-apoio text-muted">
          Algumas mudanças o agente resolve sozinho em minutos, dentro dos limites que você
          definiu —{' '}
          <Link href="/configuracoes/solicitacoes" className={elo} onClick={aoFechar}>
            as respondidas ficam no histórico
          </Link>
          .
        </p>
      </div>
    </Modal>
  );
}
