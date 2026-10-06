'use client';

import { useState } from 'react';
import {
  Alerta,
  AreaDeTexto,
  Assistente,
  Botao,
  Campo,
  GrupoDeOpcoes,
  Icone,
  Modal,
  NavegacaoDoAssistente,
  NumeroAnimado,
  centavosDe,
  mascaraDeDinheiro,
  type PassoDoAssistente,
} from '@marketize/ui';
import { Adicionar } from '@marketize/ui/icones';
import type { CampanhaPrevista, CicloDeInvestimento, VerbaSemTaxa } from '@marketize/core/dominio';
import { conversaCom } from '@marketize/core/conversa';
import { calcularCobranca } from '@marketize/core/taxa';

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
  ciclo,
  saldo,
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
  /** O ciclo do mês. A faixa sai dele, nunca da campanha isolada (ADR-0009). */
  ciclo?: CicloDeInvestimento;
  /** Verba com a gestão já paga. Entra antes de qualquer cobrança nova. */
  saldo?: VerbaSemTaxa;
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
          {...(ciclo !== undefined ? { ciclo } : {})}
          {...(saldo !== undefined ? { saldo } : {})}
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
  ciclo,
  saldo,
  aoFechar,
}: {
  previstas: CampanhaPrevista[];
  negocio: string;
  numero: string | undefined;
  ciclo?: CicloDeInvestimento;
  saldo?: VerbaSemTaxa;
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

  const [passo, setPasso] = useState(0);

  const opcoes = [
    ...previstas.map((c) => ({
      valor: c.nome,
      rotulo: c.nome,
      // O objetivo é o que decide entre duas campanhas; a verba aparece
      // separada, à direita, porque número e frase competem quando estão na
      // mesma linha corrida — a mesma razão que tirou os três números da
      // frase na home.
      descricao: c.objetivo,
      visual: (
        <span className="shrink-0 text-corpo font-medium text-ink tabular-nums">{c.verba}</span>
      ),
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

  /**
   * A estimativa da taxa sobre a verba em jogo.
   *
   * Usa o ciclo, não a campanha isolada: o ADR-0009 fixa a faixa pelo
   * acumulado do mês, e calcular sobre a campanha sozinha daria um número que
   * a cobrança real não confirma — pior que não mostrar.
   */
  const emCentavos = verbaEmCentavos(verba, daLista?.verba);
  const cobranca =
    emCentavos === undefined || ciclo === undefined ? undefined : estimar(emCentavos, ciclo, saldo);

  const href = numero === undefined ? undefined : conversaCom(numero, mensagem);

  /**
   * Três passos, e nenhum deles executa coisa alguma.
   *
   * **Não é o assistente que saiu daqui.** Aquele tinha cinco passos e
   * *fazia*: calculava a taxa sobre o valor digitado e cobrava — o que o
   * invariante proíbe, porque taxa não sai de número informado pelo cliente.
   * Este monta uma mensagem. A diferença não é de tamanho, é de o que
   * acontece no fim.
   *
   * Por que etapas, e não tudo numa tela: as três perguntas são de naturezas
   * diferentes — o que subir é escolha, quanto investir é decisão de dinheiro,
   * e conferir é revisão. Juntas, a de dinheiro ficava escondida atrás de um
   * "quero detalhar" que metade das pessoas não abria, e a revisão disputava
   * atenção com os campos ainda editáveis.
   *
   * O terceiro passo existe porque a mensagem vai sair em nome da pessoa, num
   * app que não é este. Mandar sem mostrar é escrever por alguém.
   */
  const passos: PassoDoAssistente[] = [
    {
      id: 'o-que',
      titulo: 'O que você quer subir?',
      ...(previstas.length > 0
        ? { descricao: 'Seu plano de mídia já prevê estas. Dá para pedir outra coisa também.' }
        : {}),
      pronto: escolhida !== OUTRA || oQue.trim() !== '',
      conteudo:
        previstas.length === 0 ? (
          <div className="flex flex-col gap-5">
            <Alerta tom="informacao">
              Você ainda não tem plano de mídia aprovado. Pode falar com o agente mesmo assim: é na
              conversa que o plano nasce.
            </Alerta>
            <Campo
              rotulo="O que você quer anunciar?"
              apoio="Um produto, um serviço, uma promoção. Pode escrever do seu jeito."
              placeholder="Rodízio de pizza às quartas"
              value={oQue}
              onChange={(e) => setOQue(e.target.value)}
            />
          </div>
        ) : (
          <div className="flex flex-col gap-5">
            <GrupoDeOpcoes
              rotulo="O que você quer subir"
              rotuloOculto
              opcoes={opcoes}
              valor={escolhida}
              aoEscolher={setEscolhida}
            />

            {/*
              O campo aparece com a escolha, e não atrás de um botão: "outra
              coisa" sem dizer qual manda ao agente "quero subir uma campanha
              nova" e nada mais — a escolha que menos informa é a que mais
              precisa do detalhe, e o passo não avança sem ele.
            */}
            {escolhida === OUTRA ? (
              <Campo
                rotulo="O que você quer anunciar?"
                apoio="Um produto, um serviço, uma promoção. Pode escrever do seu jeito."
                placeholder="Rodízio de pizza às quartas"
                value={oQue}
                onChange={(e) => setOQue(e.target.value)}
                autoFocus
              />
            ) : null}
          </div>
        ),
    },
    {
      id: 'quanto',
      titulo: 'Quanto você quer investir?',
      descricao: 'A taxa aparece aqui embaixo, antes de você pedir qualquer coisa.',
      // Sempre pronto: em branco vale a verba do plano, e exigir um número
      // onde já existe recomendação é pedir decisão que o agente já tomou.
      pronto: true,
      conteudo: (
        <div className="flex flex-col gap-5">
          <Campo
            rotulo="Verba"
            apoio={
              daLista === undefined
                ? 'Em branco, o agente sugere um valor.'
                : `Em branco, vale o ${daLista.verba} do plano.`
            }
            placeholder={daLista?.verba ?? 'R$ 500,00'}
            inputMode="numeric"
            value={verba}
            onChange={(e) => setVerba(mascaraDeDinheiro(e.target.value))}
          />

          {cobranca !== undefined ? (
            <div className="rounded-campo border border-line bg-paper p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <div>
                  <p className="text-corpo font-medium text-ink">Taxa de gestão</p>
                  <p className="text-micro text-muted">o que a Marketize cobra para operar isso</p>
                </div>
                <p className="text-titulo-de-card font-semibold text-ink tabular-nums">
                  {cobranca.bruto === undefined ? (
                    cobranca.rotulo
                  ) : (
                    <NumeroAnimado valor={cobranca.bruto} formato="dinheiro" />
                  )}
                </p>
              </div>
              <p className="mt-1 text-apoio text-muted">{cobranca.explicacao}</p>
            </div>
          ) : null}

          <AreaDeTexto
            rotulo="Mais alguma coisa?"
            apoio="Data, horário, uma condição — o que o agente precisa saber."
            placeholder="Só até o fim do mês, e de manhã."
            rows={2}
            value={observacao}
            onChange={(e) => setObservacao(e.target.value)}
          />
        </div>
      ),
    },
    {
      id: 'conferir',
      titulo: 'Confira o que vai ser enviado',
      descricao: 'Ela chega no WhatsApp como se você tivesse escrito — porque você escreveu.',
      pronto: href !== undefined,
      conteudo: (
        <div className="flex flex-col gap-5">
          <div className="rounded-campo bg-mist p-4">
            <p className="whitespace-pre-line text-corpo text-ink">{mensagem}</p>
          </div>

          {href === undefined ? (
            <Alerta tom="atencao">
              O número do agente não está configurado neste ambiente. Defina{' '}
              <code>WHATSAPP_NUMERO_DO_AGENTE</code> para o botão funcionar.
            </Alerta>
          ) : (
            <p className="text-apoio text-muted">
              Quem sobe a campanha é o agente. Ele confirma a verba e a taxa com você antes de
              qualquer cobrança — nada sobe sem a sua palavra.
            </p>
          )}
        </div>
      ),
    },
  ];

  return (
    <Modal
      aberto
      titulo="Subir uma campanha"
      aoFechar={aoFechar}
      tamanho="md"
      acoes={
        <NavegacaoDoAssistente
          passos={passos}
          atual={passo}
          aoIr={setPasso}
          aoConcluir={() => {
            // O `<a>` não dá para acionar daqui, então a navegação sai pelo
            // mesmo caminho que um clique nele teria aberto.
            if (href !== undefined) window.open(href, '_blank', 'noopener,noreferrer');
            aoFechar();
          }}
          rotuloDeConcluir="Abrir o WhatsApp"
          aoCancelar={aoFechar}
        />
      }
    >
      <Assistente passos={passos} atual={passo} />
    </Modal>
  );
}

/**
 * A verba em centavos, do campo ou do plano.
 *
 * `centavosDe` serve aos dois porque a máscara e o texto do plano têm a mesma
 * forma: "R$ 800,00" vindo do fixture passa pelo mesmo caminho do que a pessoa
 * digitou. Havia um segundo parser aqui, com outro regex — duas formas de ler
 * o mesmo formato é onde uma delas diverge.
 */
function verbaEmCentavos(digitado: string, doPlano: string | undefined): number | undefined {
  const bruto = digitado.trim() === '' ? (doPlano ?? '') : digitado;
  const centavos = centavosDe(bruto);
  return centavos !== undefined && centavos > 0 ? centavos : undefined;
}

/** A estimativa pronta para a tela, já em texto. */
function estimar(
  declarado: number,
  ciclo: CicloDeInvestimento,
  saldo: VerbaSemTaxa | undefined,
): { rotulo: string; bruto: number | undefined; explicacao: string } {
  const r = calcularCobranca({
    declarado,
    acumuladoTaxavel: ciclo.acumuladoTaxavel,
    saldoConsumido: ciclo.saldoConsumido,
    jaPago: ciclo.jaPago,
    saldoDisponivel: saldo?.valor ?? 0,
  });

  if (r.tipo !== 'calculada') {
    return {
      rotulo: 'a combinar',
      bruto: undefined,
      explicacao: 'Acima de R$ 1.000.000 no mês a taxa é negociada caso a caso.',
    };
  }

  if (r.aCobrar === 0) {
    // **Por que deu zero importa mais que o zero.**
    //
    // A primeira versão dizia "coberta pela sua verba já paga" sempre que
    // houvesse saldo — e mentia no caso mais comum: aqui o saldo era R$ 240
    // contra uma campanha de R$ 800, e o que zerou a conta foi outra coisa.
    //
    // Cruzar o degrau fez a faixa cair de 30% para 20%, e o ADR-0009 manda
    // isso valer **retroativamente**: o ciclo inteiro passou a dever menos do
    // que já tinha sido pago. Essa é a mecânica que sustenta a promessa de o
    // cliente nunca se sentir penalizado por investir mais — e esconder isso
    // atrás de "está coberto" é jogar fora a melhor notícia da tela.
    if (r.saldoUsado >= declarado) {
      return {
        rotulo: 'R$ 0,00',
        bruto: 0,
        explicacao: 'Coberta pelo seu crédito de verba, com a gestão já paga. Nada novo a cobrar.',
      };
    }

    if (r.verbaGerada > 0) {
      return {
        rotulo: 'R$ 0,00',
        bruto: 0,
        explicacao:
          `Com esta verba você cruza para a faixa de ${String(r.pontosBase / 100)}%, e ela vale ` +
          `para o mês inteiro. O que você já pagou cobre tudo — e ainda sobram ` +
          `${emReais(r.verbaGerada)} que voltam como crédito de verba.`,
      };
    }

    return {
      rotulo: 'R$ 0,00',
      bruto: 0,
      explicacao: 'O que você já pagou neste mês cobre esta verba. Nada novo a cobrar.',
    };
  }

  return {
    rotulo: emReais(r.aCobrar),
    bruto: r.aCobrar / 100,
    explicacao:
      `${String(r.pontosBase / 100)}% sobre o investimento somado do mês. ` +
      'O agente confirma antes de cobrar — nada sobe sem você aprovar.',
  };
}

const emReais = (centavos: number) =>
  (centavos / 100).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
  });
