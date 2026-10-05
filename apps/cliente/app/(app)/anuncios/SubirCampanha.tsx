'use client';

import { useState } from 'react';
import {
  Alerta,
  AreaDeTexto,
  Botao,
  Campo,
  GrupoDeOpcoes,
  Icone,
  Modal,
  aparenciaDeBotao,
  cn,
} from '@marketize/ui';
import { Adicionar, LinkExterno, Ocultar } from '@marketize/ui/icones';
import type { CampanhaPrevista } from '@marketize/core/dominio';
import { conversaCom } from '@marketize/core/conversa';

/**
 * Subir campanha é conversa, não formulário — ADR-0013.
 *
 * **O que havia aqui antes.** Um assistente de cinco passos: objetivo, oferta,
 * criativo, verba e pagamento, 987 linhas. Ele nasceu quando o portal era a
 * superfície principal, e o ADR-0013 inverteu isso — o produto é o agente, e
 * o painel é apoio alcançado por link.
 *
 * Ele também contradizia um invariante. O ADR-0009 registra que o assistente
 * "calcula a taxa sobre o número que a pessoa digita, com a faixa fixa em 20%",
 * e o invariante diz que **taxa nunca é calculada a partir de valor informado
 * pelo cliente** — sempre verificada por API, com o teto gravado na plataforma
 * e lido de volta. O formulário não tinha como cumprir isso; a conversa tem,
 * porque quem grava o teto é o nosso código, depois do motor de autonomia.
 *
 * **O que ficou, e por que não é só um link.** O portal continua fazendo o que
 * faz melhor que a conversa: mostrar várias opções lado a lado com o porquê de
 * cada uma. A escolha acontece aqui, com o olho; a execução acontece lá, com o
 * agente. A mensagem sai pré-escrita para a conversa não começar do zero
 * perguntando o que a pessoa acabou de responder.
 */
export function SubirCampanha({
  previstas,
  negocio,
  numero,
}: {
  /** As campanhas do plano de mídia aprovado. Vazio quando não há plano. */
  previstas: CampanhaPrevista[];
  /**
   * O nome do negócio, para a mensagem nomear a conta.
   *
   * Um usuário pode ter vários negócios, e o invariante manda nomear o negócio
   * em toda ação com dinheiro. A mensagem que chega ao agente precisa dizer de
   * qual conta se trata — senão a desambiguação vira mais uma pergunta na
   * conversa, no pior momento.
   */
  negocio: string;
  /**
   * O número do agente, ou `undefined` quando o ambiente não o define.
   *
   * String e não função: o React recusa função atravessando de servidor para
   * cliente. O número é público — vai no próprio link — então descê-lo não
   * expõe nada.
   */
  numero: string | undefined;
}) {
  const [aberto, setAberto] = useState(false);

  return (
    <>
      <Botao variante="primaria" onClick={() => setAberto(true)} aria-haspopup="dialog">
        <Icone de={Adicionar} tamanho="acao" />
        Subir campanha
      </Botao>

      {aberto ? (
        <Escolha
          previstas={previstas}
          negocio={negocio}
          numero={numero}
          aoFechar={() => setAberto(false)}
        />
      ) : null}
    </>
  );
}

/** O valor reservado para "não é nenhuma destas". */
const OUTRA = 'outra';

function Escolha({
  previstas,
  negocio,
  numero,
  aoFechar,
}: {
  previstas: CampanhaPrevista[];
  negocio: string;
  numero: string | undefined;
  aoFechar: () => void;
}) {
  // Já vem escolhida a primeira: o plano é uma recomendação, e abrir com tudo
  // em branco faria a tela pedir uma decisão que o agente já tomou. Quem
  // discorda troca; quem concorda só segue.
  const [escolhida, setEscolhida] = useState(previstas[0]?.nome ?? OUTRA);

  /**
   * O briefing da campanha, e não o do negócio.
   *
   * O negócio já foi descrito nas 8 perguntas do onboarding, e o agente lê
   * aquilo. O que ele não sabe é o de **agora**: quanto investir nesta, e se
   * há alguma condição — data, promoção, um produto específico.
   *
   * **Três campos, e todos opcionais.** O limite é deliberado: o assistente que
   * saiu daqui tinha cinco passos e executava; este escreve uma mensagem. No
   * dia em que ele ganhar um quarto campo obrigatório, virou de novo o
   * formulário que o ADR-0013 tirou.
   */
  const [oQue, setOQue] = useState('');
  const [verba, setVerba] = useState('');
  const [observacao, setObservacao] = useState('');

  // Abre sozinho quando a escolha é "outra coisa": ali o texto do que anunciar
  // é a única informação que existe, e escondê-la atrás de um clique faria o
  // agente receber "quero subir uma campanha nova" e nada mais.
  const [detalhando, setDetalhando] = useState(false);

  const opcoes = [
    ...previstas.map((c) => ({
      valor: c.nome,
      rotulo: c.nome,
      // Verba, fatia e objetivo na mesma linha: é o que faz a escolha ser
      // informada em vez de um nome solto. O "porquê" completo fica no plano
      // de mídia, a um clique — aqui cabe o que decide entre duas.
      descricao: `${c.verba} · ${String(c.porcentagem)}% da verba · ${c.objetivo}`,
    })),
    {
      valor: OUTRA,
      rotulo: 'Outra coisa',
      descricao: 'Eu explico na conversa o que quero anunciar.',
    },
  ];

  const daLista = previstas.find((c) => c.nome === escolhida);

  /**
   * A mensagem, montada em linhas.
   *
   * Em linhas e não num parágrafo: o agente vai ler isto, e três informações
   * numa frase corrida é onde uma delas se perde. Quem recebe no WhatsApp
   * também lê melhor — a quebra de linha é a formatação que o canal tem.
   *
   * Campo vazio não vira linha. "Observação: (vazio)" seria ruído que a pessoa
   * não escreveu, e o agente teria de decidir se é silêncio ou descuido.
   */
  const linhas = [
    daLista === undefined
      ? `Olá! Quero subir uma campanha nova para ${negocio}.`
      : `Olá! Quero subir a campanha "${daLista.nome}" do meu plano de mídia, para ${negocio}.`,
    ...(daLista === undefined && oQue.trim() !== '' ? [`O que anunciar: ${oQue.trim()}`] : []),
    ...(verba.trim() !== ''
      ? [`Quanto quero investir: ${verba.trim()}`]
      : daLista === undefined
        ? []
        : [`Verba prevista no plano: ${daLista.verba}`]),
    ...(observacao.trim() !== '' ? [`Observação: ${observacao.trim()}`] : []),
  ];

  const mensagem = linhas.join('\n');

  const href = numero === undefined ? undefined : conversaCom(numero, mensagem);

  return (
    <Modal
      aberto
      titulo="Subir uma campanha"
      aoFechar={aoFechar}
      tamanho="md"
      acoes={
        <>
          {href === undefined ? (
            <Botao variante="primaria" disabled>
              Abrir o WhatsApp
            </Botao>
          ) : (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className={aparenciaDeBotao({ variante: 'primaria' })}
            >
              Abrir o WhatsApp
              <Icone de={LinkExterno} tamanho="acao" />
            </a>
          )}
          <Botao variante="fantasma" onClick={aoFechar}>
            Cancelar
          </Botao>
        </>
      }
    >
      <div className="flex flex-col gap-6">
        <p className="max-w-[62ch] text-apoio text-muted">
          Quem sobe é o agente, na conversa — aqui você monta o pedido, e ele chega pronto.
        </p>

        {previstas.length === 0 ? (
          <Alerta tom="informacao">
            Você ainda não tem plano de mídia aprovado. Pode falar com o agente mesmo assim: é na
            conversa que o plano nasce.
          </Alerta>
        ) : (
          <GrupoDeOpcoes
            rotulo="O que você quer subir"
            opcoes={opcoes}
            valor={escolhida}
            aoEscolher={(valor) => {
              setEscolhida(valor);
              // "Outra coisa" sem o campo aberto mandaria ao agente "quero
              // subir uma campanha nova" e nada mais — a escolha que menos
              // informa é a que mais precisa do detalhe.
              if (valor === OUTRA) setDetalhando(true);
            }}
          />
        )}

        {/*
          O briefing fica atrás de um botão, e o botão é a parte importante.

          Medido: com os três campos abertos, o conteúdo passa de 830px numa
          área visível de 554px — a prévia da mensagem e o botão de enviar
          ficavam abaixo da dobra, sem nada indicando que havia mais. Rolagem
          silenciosa num modal é pior que um clique a mais, porque a pessoa
          decide sem saber do que não viu.

          Fechado é também o caminho comum: quem vai subir o que está no plano
          já disse tudo ao escolher.
        */}
        <button
          type="button"
          onClick={() => setDetalhando((atual) => !atual)}
          className="flex w-fit items-center gap-2 rounded-campo text-apoio font-medium text-signal-600 foco-visivel"
          aria-expanded={detalhando}
        >
          <Icone de={detalhando ? Ocultar : Adicionar} tamanho="acao" />
          {detalhando ? 'Pronto, já disse' : 'Quero detalhar o pedido'}
        </button>

        <div className={cn('flex flex-col gap-5', !detalhando && 'hidden')}>
          {daLista === undefined ? (
            <Campo
              rotulo="O que você quer anunciar?"
              apoio="Um produto, um serviço, uma promoção. Pode escrever do seu jeito."
              placeholder="Rodízio de pizza às quartas"
              value={oQue}
              onChange={(e) => setOQue(e.target.value)}
            />
          ) : null}

          <Campo
            rotulo="Quanto quer investir?"
            apoio={
              daLista === undefined
                ? 'Opcional. O agente sugere um valor se você não souber.'
                : `Em branco, vale o ${daLista.verba} do plano. O agente confirma antes de cobrar.`
            }
            placeholder={daLista?.verba ?? 'R$ 500,00'}
            inputMode="decimal"
            value={verba}
            onChange={(e) => setVerba(e.target.value)}
          />

          <AreaDeTexto
            rotulo="Mais alguma coisa?"
            apoio="Data, horário, uma condição — o que o agente precisa saber."
            placeholder="Só até o fim do mês, e de manhã."
            rows={2}
            value={observacao}
            onChange={(e) => setObservacao(e.target.value)}
          />
        </div>

        {/*
          O que vai ser enviado, à vista antes de enviar.

          Não é enfeite: a pessoa está prestes a sair do portal para outro app,
          e lá a mensagem aparece como se ela tivesse escrito. Mandar sem
          mostrar é escrever em nome de alguém.
        */}
        <div className="rounded-campo bg-mist p-4">
          <p className="text-micro font-medium text-muted">A mensagem que vai</p>
          <p className="mt-2 whitespace-pre-line text-apoio text-ink">{mensagem}</p>
        </div>

        {href === undefined ? (
          <Alerta tom="atencao">
            O número do agente não está configurado neste ambiente. Defina{' '}
            <code>WHATSAPP_NUMERO_DO_AGENTE</code> para o botão funcionar.
          </Alerta>
        ) : null}
      </div>
    </Modal>
  );
}
