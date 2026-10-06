'use client';

import { useCallback, useState } from 'react';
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
import { pedirPagamento, type RespostaDoPagamento } from './acoes';
import { PagamentoConfirmado, PainelDePix } from './PainelDePix';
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
   */
  const [oQue, setOQue] = useState('');
  const [verba, setVerba] = useState('');
  const [observacao, setObservacao] = useState('');

  const [passo, setPasso] = useState(0);

  /**
   * As três fases do modal, e por que não são cinco passos do assistente.
   *
   * O assistente deixa voltar, e voltar é o certo enquanto a pessoa só
   * **decide**: trocar a campanha, mudar a verba, reler. Depois de o PIX
   * existir há uma cobrança aberta do outro lado, e um botão "voltar" ali
   * prometeria desfazer o que não se desfaz assim.
   *
   * Por isso a navegação por passos cobre só a composição, e o pagamento é uma
   * vista própria dentro do mesmo modal — sem sair dele, que era a restrição.
   */
  const [fase, setFase] = useState<'compor' | 'pagando' | 'pago'>('compor');
  const [pagamento, setPagamento] = useState<RespostaDoPagamento | undefined>();
  const [enviando, setEnviando] = useState(false);
  const [negocioPago, setNegocioPago] = useState(negocio);

  const opcoes = [
    ...previstas.map((c) => ({
      valor: c.nome,
      rotulo: c.nome,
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

  const emCentavos = verbaEmCentavos(verba, daLista?.verba);
  const cobranca =
    emCentavos === undefined || ciclo === undefined ? undefined : estimar(emCentavos, ciclo, saldo);

  /**
   * Não há taxa a cobrar nesta verba.
   *
   * Acontece de verdade, e no caminho mais comum da conta demo: o crédito de
   * verba cobre, ou a faixa melhorou retroativamente e o ciclo já estava pago.
   * Quando é o caso, **o passo de pagamento não pede pagamento** — pedir forma
   * de pagamento para uma cobrança de zero, e prometer um PIX que não vem, é a
   * tela mentindo sobre o que o botão faz.
   */
  const nadaACobrar = cobranca?.bruto === 0;

  /**
   * A referência da cobrança, quando ela existe.
   *
   * É o que faz o agente não cobrar duas vezes: ele recebe esta string na
   * mensagem, acha a cobrança, vê que está paga e sobe a campanha. Sem ela, a
   * conversa recomeçaria do "quanto você quer investir?".
   */
  const referencia =
    pagamento?.ok === true && pagamento.situacao !== 'negociado' ? pagamento.referencia : undefined;

  /**
   * A mensagem, montada em linhas.
   *
   * Em linhas e não num parágrafo: o agente vai ler isto, e três informações
   * numa frase corrida é onde uma delas se perde. Quem recebe no WhatsApp
   * também lê melhor — a quebra de linha é a formatação que o canal tem.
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
    ...(referencia === undefined ? [] : ['', `Taxa de gestão já paga. Pedido: ${referencia}`]),
  ];

  const href = numero === undefined ? undefined : conversaCom(numero, linhas.join('\n'));

  const aoPagar = useCallback((nome: string) => {
    setNegocioPago(nome);
    setFase('pago');
  }, []);

  /** Cria o pedido e a cobrança. O valor da taxa é calculado no servidor. */
  const gerarCobranca = async () => {
    if (emCentavos === undefined) return;

    setEnviando(true);
    const resposta = await pedirPagamento({
      ...(daLista === undefined ? {} : { plano: daLista.nome }),
      verbaEmCentavos: emCentavos,
      ...(oQue.trim() === '' ? {} : { oQue }),
      ...(observacao.trim() === '' ? {} : { observacao }),
    });
    setEnviando(false);

    setPagamento(resposta);

    // Nada a cobrar é desfecho, não erro: o crédito de verba cobriu, ou a
    // faixa melhorou retroativamente e o ciclo já estava pago.
    if (resposta.ok && resposta.situacao === 'nada_a_cobrar') setFase('pago');
    else if (resposta.ok && resposta.situacao === 'cobrar') setFase('pagando');
  };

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
      descricao: 'A taxa aparece aqui embaixo, antes de você pagar qualquer coisa.',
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
      id: 'como-pagar',
      titulo: nadaACobrar ? 'Não há taxa a pagar desta vez' : 'Como você prefere pagar?',
      descricao: nadaACobrar
        ? 'Confirme o pedido e o agente sobe a campanha.'
        : 'A taxa é paga antes, e a verba você paga direto à Meta depois.',
      pronto: emCentavos !== undefined,
      conteudo: (
        <div className="flex flex-col gap-5">
          {nadaACobrar ? null : (
            <GrupoDeOpcoes
              rotulo="Forma de pagamento"
              rotuloOculto
              opcoes={[
                {
                  valor: 'pix',
                  rotulo: 'PIX',
                  descricao: 'O código aparece aqui mesmo e confirma em segundos.',
                },
                {
                  valor: 'cartao',
                  rotulo: 'Cartão de crédito',
                  /*
                  **Diz a verdade em vez de prometer uma saída que não existe.**
                  O ADR-0018 mediu que nenhum provedor oferece iframe de captura
                  de cartão, e um formulário nosso traria teste de intrusão
                  anual. Até essa decisão, o cartão não existe — e mandar a
                  pessoa "falar com o agente" sobre algo que ele ainda não sabe
                  fazer seria pior que a ausência.
                */
                  descricao: 'Em breve. Por enquanto o PIX é o caminho, e é mais rápido.',
                  desabilitada: true,
                },
              ]}
              valor="pix"
              aoEscolher={() => undefined}
            />
          )}

          {cobranca !== undefined ? (
            <div className="rounded-campo bg-mist p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <p className="text-corpo text-ink">Taxa de gestão</p>
                <p className="text-corpo font-semibold text-ink tabular-nums">{cobranca.rotulo}</p>
              </div>
              {/*
                A explicação vem junto, e não só no passo anterior. Um "R$ 0,00"
                sozinho na tela onde se decide pagar faz a pessoa procurar a
                pegadinha — e a razão do zero é a melhor notícia que a tela tem.
              */}
              <p className="mt-1 text-apoio text-muted">{cobranca.explicacao}</p>
              <p className="mt-2 text-apoio text-muted">
                A verba de anúncio não passa por aqui — ela é paga direto à Meta, pela sua conta.
              </p>
            </div>
          ) : null}

          {pagamento?.ok === false ? (
            <Alerta tom="erro">{MOTIVO[pagamento.motivo]}</Alerta>
          ) : pagamento?.ok === true && pagamento.situacao === 'negociado' ? (
            <Alerta tom="informacao">
              Acima de R$ 1.000.000 no mês a taxa é negociada caso a caso. Fale com o agente e ele
              encaminha.
            </Alerta>
          ) : null}
        </div>
      ),
    },
  ];

  if (fase === 'pagando' && pagamento?.ok === true && pagamento.situacao === 'cobrar') {
    return (
      <Modal
        aberto
        titulo="Pague a taxa para a campanha subir"
        aoFechar={aoFechar}
        tamanho="md"
        // Há uma cobrança aberta do outro lado. Fechar sem querer, clicando
        // fora, é perder de vista um PIX que já está correndo contra o relógio.
        fecharNoBackdrop={false}
        acoes={
          <Botao variante="secundaria" onClick={aoFechar}>
            Fechar
          </Botao>
        }
      >
        <PainelDePix
          referencia={pagamento.referencia}
          valor={pagamento.valor}
          pix={pagamento.pix}
          venceEm={pagamento.venceEm}
          andaime={pagamento.andaime}
          aoPagar={aoPagar}
        />
      </Modal>
    );
  }

  if (fase === 'pago') {
    return (
      <Modal
        aberto
        titulo="Tudo certo"
        aoFechar={aoFechar}
        tamanho="md"
        acoes={
          <>
            <Botao variante="secundaria" onClick={aoFechar}>
              Fechar
            </Botao>
            {href === undefined ? null : (
              <Botao
                variante="primaria"
                onClick={() => {
                  window.open(href, '_blank', 'noopener,noreferrer');
                  aoFechar();
                }}
              >
                Falar com o agente
              </Botao>
            )}
          </>
        }
      >
        <PagamentoConfirmado negocio={negocioPago} {...(href === undefined ? {} : { href })} />
      </Modal>
    );
  }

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
          aoConcluir={() => void gerarCobranca()}
          rotuloDeConcluir={nadaACobrar ? 'Confirmar o pedido' : 'Gerar o PIX'}
          concluindo={enviando}
          aoCancelar={aoFechar}
        />
      }
    >
      <Assistente passos={passos} atual={passo} />
    </Modal>
  );
}

/** O que a pessoa lê quando a criação da cobrança falha. Erro honesto, sempre. */
const MOTIVO: Record<'sem_sessao' | 'verba_invalida' | 'falha_no_provedor', string> = {
  sem_sessao: 'Sua sessão expirou. Peça um link novo ao agente e tente de novo.',
  verba_invalida: 'Confira o valor da verba — ele precisa ser maior que zero.',
  falha_no_provedor:
    'Não consegui falar com o provedor de pagamento. Nada foi cobrado — tente de novo em alguns instantes.',
};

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
    /*
      **A segunda frase mudou junto com o que o botão faz.** Ela dizia "o
      agente confirma antes de cobrar — nada sobe sem você aprovar", escrita
      quando este modal só montava uma mensagem. Agora ele cobra aqui, e
      prometer uma confirmação que não vem mais seria a tela mentindo sobre o
      próprio passo seguinte.
    */
    explicacao:
      `${String(r.pontosBase / 100)}% sobre o investimento somado do mês. ` +
      'Só a taxa é paga agora; a verba você paga direto à Meta.',
  };
}

const emReais = (centavos: number) =>
  (centavos / 100).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
  });
