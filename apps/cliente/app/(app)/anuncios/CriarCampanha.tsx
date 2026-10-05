'use client';

import { useState } from 'react';
import {
  Alerta,
  Assistente,
  Botao,
  Campo,
  Card,
  GrupoDeOpcoes,
  Icone,
  Medidor,
  MemoriaDeCalculo,
  Miniatura,
  Modal,
  NavegacaoDoAssistente,
  Selo,
  TituloDeCard,
  cn,
  useAvisos,
  type OpcaoDeEscolha,
  type PassoDoAssistente,
} from '@marketize/ui';
import { Adicionar, Aprovado, Automatico, Fee, Gerenciagram, Imagem } from '@marketize/ui/icones';
import { calcularCobranca, faixaDe, incentivoDeFaixa } from '@marketize/core/taxa';
import type {
  CicloDeInvestimento,
  Criativo,
  ObjetivoDeCampanha,
  Oferta,
  PostDoInstagram,
  VerbaSemTaxa,
} from '@marketize/core/dominio';

/**
 * Criar campanha — do objetivo ao pagamento.
 *
 * **O objetivo abre o fluxo, e essa é a decisão que organiza o resto.** A
 * primeira pergunta de um assistente é a que define se a pessoa continua, e
 * "o que você quer anunciar" exige que ela já saiba o que um anúncio faz.
 * "Quero vender mais" não exige nada — e é ele que decide a configuração da
 * campanha na plataforma, o que conta como resultado e até que criativo faz
 * sentido. Perguntar o produto antes do objetivo é perguntar o detalhe antes
 * da direção.
 *
 * **Os objetivos são os da Meta, em português de quem tem loja.** O rótulo é
 * o que a pessoa escolhe; o nome técnico aparece como nota, para quem já viu
 * o termo reconhecê-lo. Traduzir num sentido só seria pior dos dois jeitos —
 * mostrar "Conversões" obriga o dono da padaria a aprender vocabulário de
 * mídia antes de anunciar, e esconder o termo faz quem já sabe desconfiar de
 * que a campanha não é real.
 *
 * **Termina em pagamento, e é isso que respeita o invariante.** O projeto diz
 * que campanha só transiciona para `ativa` por webhook server-side, sem
 * nenhum caminho vindo do cliente. Aqui o botão final pede o pagamento do fee;
 * quem ativa a campanha é a confirmação do provedor, que é justamente o evento
 * server-side. O botão "Publicar" só existe depois de pago, e o que ele
 * dispara é o pedido — não a transição.
 *
 * **O envelope do ADR-0006 não trava esta tela.** Aquele limite — 20% da verba
 * por campanha, 2 por semana, 14 dias — governa `criar_campanha`
 * **automático**, que é o que o agente faz sozinho. Uma campanha que a pessoa
 * pede e paga não é automática, e aplicar o teto do agente a ela seria
 * transformar um limite de autonomia em limite de produto. O teto de gasto do
 * mês (RF-34), esse sim, continua valendo: ele é do cliente sobre o sistema
 * inteiro.
 */
export function CriarCampanha({
  objetivos,
  ofertas,
  criativos,
  posts,
  verbaMensal,
  comprometido,
  ciclo,
  saldo,
  negocio,
}: {
  objetivos: ObjetivoDeCampanha[];
  ofertas: Oferta[];
  /** Só os aprovados. Oferecer um não aprovado é oferecer o que a plataforma recusa. */
  criativos: Criativo[];
  posts: PostDoInstagram[];
  /** Em reais, sem formatação — as contas de teto precisam somar. */
  verbaMensal: number;
  comprometido: number;
  /** O estado do ciclo. A faixa sai dele, não de uma constante (ADR-0009). */
  ciclo: CicloDeInvestimento;
  /** Verba com a gestão já paga, se houver. É consumida antes de qualquer cobrança. */
  saldo?: VerbaSemTaxa;
  /**
   * O nome do negócio, para o botão que publica.
   *
   * Um usuário pode ter vários negócios, e o invariante é nomear o negócio em
   * **toda** ação com dinheiro — nunca "confirma?", sempre "confirma na
   * Padaria Souza?". Antes isso vinha de graça da barra lateral, que mostrava
   * o nome o tempo todo; o ADR-0016 tirou a barra, e o nome passou a ter de
   * estar onde a decisão acontece.
   */
  negocio: string;
}) {
  const [aberto, setAberto] = useState(false);

  return (
    <>
      <Botao variante="primaria" onClick={() => setAberto(true)} aria-haspopup="dialog">
        <Icone de={Adicionar} tamanho="acao" />
        Criar campanha
      </Botao>

      {aberto ? (
        <Fluxo
          objetivos={objetivos}
          ofertas={ofertas}
          criativos={criativos}
          posts={posts}
          verbaMensal={verbaMensal}
          comprometido={comprometido}
          ciclo={ciclo}
          {...(saldo !== undefined ? { saldo } : {})}
          negocio={negocio}
          aoFechar={() => setAberto(false)}
        />
      ) : null}
    </>
  );
}

const PRAZOS: OpcaoDeEscolha[] = [
  { valor: '7', rotulo: '7 dias', descricao: 'Para data específica ou promoção curta.' },
  {
    valor: '14',
    rotulo: '14 dias',
    descricao: 'Dá tempo de a plataforma aprender quem responde. É o mais usado.',
  },
  { valor: '30', rotulo: '30 dias', descricao: 'Para o que vende o mês inteiro.' },
];

function reais(valor: number): string {
  return valor.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
  });
}

/** De onde a arte vem. Três origens, e cada uma com um custo diferente para a pessoa. */
type OrigemDaArte = 'biblioteca' | 'instagram' | 'agente';

/** Reais para centavos, para entrar no cálculo sem passar por float. */
function centavos(valor: number): number {
  return Math.round(valor * 100);
}

/** Centavos para o texto que a pessoa lê. */
function emReais(valor: number): string {
  return (valor / 100).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
  });
}

/** Pontos-base para porcentagem: 2000 → "20%". */
function porcento(pontosBase: number): string {
  return `${String(pontosBase / 100)}%`;
}

function Fluxo({
  objetivos,
  ofertas,
  criativos,
  posts,
  verbaMensal,
  comprometido,
  ciclo,
  saldo,
  negocio,
  aoFechar,
}: {
  objetivos: ObjetivoDeCampanha[];
  ofertas: Oferta[];
  criativos: Criativo[];
  posts: PostDoInstagram[];
  verbaMensal: number;
  comprometido: number;
  ciclo: CicloDeInvestimento;
  saldo?: VerbaSemTaxa;
  negocio: string;
  aoFechar: () => void;
}) {
  const [passo, setPasso] = useState(0);

  const [objetivo, setObjetivo] = useState('');
  const [oferta, setOferta] = useState('');
  const [origem, setOrigem] = useState<OrigemDaArte>('agente');
  const [arte, setArte] = useState('');
  const [verba, setVerba] = useState('');
  const [prazo, setPrazo] = useState('14');

  const [pago, setPago] = useState(false);
  const [publicando, setPublicando] = useState(false);
  const [publicado, setPublicado] = useState(false);

  const avisar = useAvisos();

  const valor = Number.parseFloat(verba.replace(/\./g, '').replace(',', '.'));
  const valorValido = Number.isFinite(valor) && valor > 0;

  const disponivel = verbaMensal - comprometido;
  const passaDoTeto = valorValido && valor > disponivel;

  /*
    A taxa sai de `@marketize/core/taxa`, não de uma multiplicação aqui.

    O ADR-0009 fixou que a faixa vem do **acumulado do ciclo**, que a verba sem
    taxa é consumida antes de qualquer cobrança e que cruzar um degrau devolve
    o excesso como verba. As três regras interagem, e reimplementá-las na tela
    é como a tela e o servidor passam a discordar sobre quanto alguém deve.
  */
  const saldoDisponivel = saldo?.valor ?? 0;

  const cobranca = calcularCobranca({
    declarado: valorValido ? centavos(valor) : 0,
    acumuladoTaxavel: ciclo.acumuladoTaxavel,
    saldoConsumido: ciclo.saldoConsumido,
    jaPago: ciclo.jaPago,
    saldoDisponivel,
  });

  /*
    O incentivo é calculado sobre o ciclo, **não** sobre o que a pessoa digitou:
    ele responde "o que acontece se eu investir mais", e essa resposta não muda
    conforme o campo é preenchido. `incentivoDeFaixa` devolve `undefined`
    quando subir de faixa não favorece o cliente — é invariante do projeto, e é
    por isso que a condição não é reescrita aqui.
  */
  const alvoDeFaixa = incentivoDeFaixa({
    acumuladoTaxavel: ciclo.acumuladoTaxavel,
    saldoConsumido: ciclo.saldoConsumido,
    saldoDisponivel,
  });

  /*
    O aviso some assim que o valor digitado alcança o que falta.

    Sem isso ele continuava dizendo "faltam R$ 300" enquanto o resumo, dois
    passos adiante, já mostrava a faixa nova aplicada — a tela pedindo algo que
    a pessoa acabou de fazer. Quem decide *se* existe alvo continua sendo
    `incentivoDeFaixa`; isto decide só até quando vale insistir.
  */
  const incentivo =
    alvoDeFaixa !== undefined && (!valorValido || centavos(valor) < alvoDeFaixa.falta)
      ? alvoDeFaixa
      : undefined;

  const aCobrar = cobranca.tipo === 'calculada' ? cobranca.aCobrar : 0;
  const negociado = cobranca.tipo === 'negociado';

  /* Taxa zerada não tem o que pagar — e um passo de pagamento pedindo R$ 0,00
     é a tela inventando uma etapa. Ver o passo `pagamento`. */
  const semCobranca = valorValido && !negociado && aCobrar === 0;

  const faixaDoCiclo = faixaDe(ciclo.acumuladoTaxavel + ciclo.saldoConsumido) ?? 0;
  const faixaDaCobranca = cobranca.tipo === 'calculada' ? cobranca.pontosBase : faixaDoCiclo;

  /**
   * As linhas do resumo, montadas condicionalmente.
   *
   * Uma linha de "verba sem taxa usada: R$ 0,00" ocupa espaço para informar
   * que nada aconteceu — e numa memória de cálculo cada linha é uma coisa que
   * a pessoa precisa conferir. Só aparece o que participou da conta.
   */
  const linhasDoCalculo =
    cobranca.tipo === 'calculada'
      ? [
          {
            rotulo: 'Verba desta campanha',
            valor: valorValido ? reais(valor) : '—',
            detalhe: 'Vai direto para a plataforma de anúncios.',
          },
          ...(ciclo.acumuladoTaxavel > 0
            ? [
                {
                  rotulo: `Já declarado em ${ciclo.competencia.toLowerCase()}`,
                  valor: emReais(ciclo.acumuladoTaxavel),
                  detalhe: `Taxa já paga: ${emReais(ciclo.jaPago)}`,
                },
              ]
            : []),
          ...(cobranca.saldoUsado > 0
            ? [
                {
                  rotulo: 'Verba sem taxa usada',
                  valor: `− ${emReais(cobranca.saldoUsado)}`,
                  detalhe: 'Você já pagou a gestão dela num mês anterior.',
                },
              ]
            : []),
          {
            rotulo: 'Faixa do mês',
            valor: porcento(cobranca.pontosBase),
            detalhe:
              cobranca.pontosBase < faixaDoCiclo
                ? `Caiu de ${porcento(faixaDoCiclo)} — vale para o mês inteiro`
                : 'Quanto maior o investimento do mês, menor a faixa.',
          },
          ...(cobranca.verbaGerada > 0
            ? [
                {
                  rotulo: 'Verba sem taxa que você ganha',
                  valor: emReais(cobranca.verbaGerada),
                  detalhe: `A faixa melhorou e você já tinha pago ${emReais(cobranca.excesso)} a mais.`,
                },
              ]
            : []),
        ]
      : [];

  const objetivoEscolhido = objetivos.find((o) => o.id === objetivo);
  const ofertaEscolhida = ofertas.find((o) => o.id === oferta);

  const nomeDaArte =
    origem === 'agente'
      ? 'O agente cria'
      : origem === 'biblioteca'
        ? (criativos.find((c) => c.id === arte)?.nome ?? '—')
        : (posts.find((p) => p.id === arte)?.legenda.slice(0, 40) ?? '—');

  const publicar = () => {
    setPublicando(true);
    window.setTimeout(() => {
      setPublicando(false);
      setPublicado(true);
    }, 900);
  };

  const fechar = () => {
    if (publicado) {
      avisar({
        tom: 'informacao',
        mensagem: 'A campanha entrou na fila de subida',
        detalhe: 'Ela aparece em “Paradas e em revisão” até a plataforma confirmar a veiculação.',
      });
    }
    aoFechar();
  };

  if (publicado) {
    return (
      <Modal
        aberto
        titulo="Campanha enviada para o ar"
        aoFechar={fechar}
        tamanho="sm"
        acoes={
          <Botao variante="primaria" onClick={fechar}>
            Entendi
          </Botao>
        }
      >
        <div className="flex items-start gap-3">
          <Icone de={Aprovado} tamanho="acao" className="mt-0.5 shrink-0 text-aprovado" />
          <div className="flex flex-col gap-2">
            <p className="text-corpo text-ink">
              O Gestor de Mídia está montando a campanha na sua conta de anúncios.
            </p>
            <p className="text-apoio text-muted">
              Ela costuma começar a rodar em algumas horas — a plataforma revisa todo anúncio novo
              antes de entregar. Você recebe um aviso aqui quando ela subir.
            </p>
          </div>
        </div>
      </Modal>
    );
  }

  const passos: PassoDoAssistente[] = [
    {
      id: 'objetivo',
      titulo: 'O que você quer conseguir?',
      descricao: 'É o que decide como a campanha é montada e o que conta como resultado.',
      pronto: objetivo !== '',
      conteudo: (
        <GrupoDeOpcoes
          rotulo="Objetivo da campanha"
          opcoes={objetivos.map((o) => ({
            valor: o.id,
            rotulo: o.rotulo,
            // O nome da plataforma vem junto, discreto: quem nunca viu ignora,
            // quem já viu reconhece.
            descricao: `${o.descricao} · Na Meta: ${o.objetivoDaPlataforma}`,
          }))}
          valor={objetivo}
          aoEscolher={setObjetivo}
        />
      ),
    },
    {
      id: 'oferta',
      titulo: 'O que você vai anunciar?',
      descricao:
        'Sai do que você cadastrou em Meu negócio. O agente lê a descrição e o preço para escrever o anúncio.',
      pronto: oferta !== '',
      conteudo: (
        <div className="flex flex-col gap-4">
          <GrupoDeOpcoes
            rotulo="Produto ou serviço"
            opcoes={ofertas.map((o) => ({
              valor: o.id,
              rotulo: o.nome,
              descricao: o.preco,
              visual:
                o.imagem === '' ? undefined : (
                  <span className="block w-14">
                    <Miniatura src={o.imagem} alt={o.nome} proporcao="quadrado" />
                  </span>
                ),
            }))}
            valor={oferta}
            aoEscolher={setOferta}
            colunas={2}
          />

          {/*
            Cadastrar dali mesmo, sem perder o que já foi preenchido. Mandar a
            pessoa para Meu negócio no meio do assistente custaria o fluxo
            inteiro — e "volte lá, cadastre, e comece de novo" é o tipo de
            instrução que faz alguém fechar a aba.
          */}
          <p className="border-t border-line pt-4 text-apoio text-muted">
            Não está na lista? Você pode cadastrar em Meu negócio e voltar — o que já foi escolhido
            aqui fica guardado enquanto esta janela estiver aberta.
          </p>
        </div>
      ),
    },
    {
      id: 'arte',
      titulo: 'Com qual arte?',
      descricao: 'A imagem ou o vídeo que as pessoas vão ver.',
      pronto: origem === 'agente' || arte !== '',
      conteudo: (
        <EscolhaDaArte
          origem={origem}
          aoTrocarOrigem={(nova) => {
            setOrigem(nova);
            setArte('');
          }}
          arte={arte}
          aoEscolherArte={setArte}
          criativos={criativos}
          posts={posts}
        />
      ),
    },
    {
      id: 'verba',
      titulo: 'Quanto investir, e por quanto tempo?',
      pronto: valorValido && !passaDoTeto,
      conteudo: (
        <div className="flex flex-col gap-6">
          <Card className="flex flex-col gap-3">
            <Medidor
              rotulo="Verba deste mês"
              de={comprometido}
              ate={verbaMensal}
              descricao={`${reais(comprometido)} comprometidos de ${reais(verbaMensal)}`}
            />
            <p className="text-apoio text-muted">
              Sobram <span className="font-medium text-ink tabular-nums">{reais(disponivel)}</span>{' '}
              do teto que você definiu. Ele vale para a verba de anúncio somada do mês — inclusive o
              que o agente cria sozinho.
            </p>
          </Card>

          <Campo
            rotulo="Quanto investir nesta campanha"
            apoio="Só a verba de anúncio, que vai direto para a plataforma. A taxa de gestão é calculada sobre ela e aparece no resumo."
            inputMode="decimal"
            placeholder="400,00"
            required
            value={verba}
            onChange={(e) => setVerba(e.target.value)}
            {...(passaDoTeto ? { erro: `Sobram ${reais(disponivel)} do teto deste mês.` } : {})}
            acessorio={<span className="pr-3 text-apoio text-muted">R$</span>}
          />

          {/*
            O incentivo de faixa. **Só existe quando a conta fecha a favor do
            cliente** — `incentivoDeFaixa` devolve `undefined` caso contrário,
            e a tela não tem permissão para reescrever essa condição.

            A tabela do MND tem degraus, e degrau cria zona onde declarar mais
            paga menos taxa: R$ 1.800 a 30% custa R$ 540 e R$ 2.000 a 20% custa
            R$ 400. Abaixo do ponto de virada a conta se inverte, e mostrar
            isso ali seria empurrar despesa que rende a nós.

            `Alerta` em tom de informação e não um `Card` comum: é uma notícia
            sobre dinheiro que a pessoa não pediu e não descobriria sozinha.
          */}
          {incentivo !== undefined ? (
            <Alerta tom="informacao">
              <p className="font-medium">Investindo um pouco mais, você paga menos</p>
              <p className="mt-2 max-w-[62ch]">
                Você já declarou{' '}
                <strong className="font-medium tabular-nums">
                  {emReais(ciclo.acumuladoTaxavel)}
                </strong>{' '}
                este mês, na faixa de {porcento(faixaDoCiclo)}. Declarando mais{' '}
                <strong className="font-medium tabular-nums">{emReais(incentivo.falta)}</strong>{' '}
                você entra na faixa de {porcento(incentivo.pontosBase)} — que vale para o mês
                inteiro, inclusive o que já foi pago.
              </p>
              <p className="mt-2 max-w-[62ch]">
                Resultado: esta campanha sai <strong className="font-medium">sem taxa</strong> e
                você ainda recebe{' '}
                <strong className="font-medium tabular-nums">
                  {emReais(incentivo.verbaGerada)}
                </strong>{' '}
                de verba sem taxa, porque pagou{' '}
                <span className="tabular-nums">{emReais(incentivo.economia)}</span> a mais do que a
                faixa nova cobra.
              </p>
            </Alerta>
          ) : null}

          <GrupoDeOpcoes
            rotulo="Por quanto tempo"
            opcoes={PRAZOS}
            valor={prazo}
            aoEscolher={setPrazo}
          />
        </div>
      ),
    },
    {
      id: 'resumo',
      titulo: 'Confira e veja quanto vai pagar',
      pronto: true,
      conteudo: (
        <div className="flex flex-col gap-6">
          <Card className="flex flex-col gap-4">
            <TituloDeCard>A campanha</TituloDeCard>
            <Linha rotulo="Objetivo" valor={objetivoEscolhido?.rotulo ?? '—'} />
            <Linha rotulo="O que anunciar" valor={ofertaEscolhida?.nome ?? '—'} />
            <Linha rotulo="Arte" valor={nomeDaArte} />
            <Linha rotulo="Duração" valor={`${prazo} dias`} />
            <Linha rotulo="Conta como resultado" valor={objetivoEscolhido?.resultado ?? '—'} />
          </Card>

          {/*
            A memória de cálculo aberta, não atrás de um "ver detalhes". É a
            mesma regra do plano de mídia: o §7 do fluxo trata a surpresa com
            o fee como o momento em que a confiança quebra, e guardá-lo para
            depois da decisão é produzir exatamente essa surpresa.

            **A base é a verba declarada** (ADR-0009), e o cálculo é do ciclo
            inteiro, não desta campanha: por isso as linhas mostram o que já
            foi declarado no mês e a faixa que isso produz. Um total sem essas
            linhas pareceria arbitrário — "por que R$ 82,00 sobre R$ 1.500?" só
            tem resposta quando o mês aparece junto.
          */}
          <Card className="flex flex-col gap-5">
            <div className="flex items-center gap-3">
              <Icone de={Fee} tamanho="destaque" className="text-signal-600" />
              <TituloDeCard>O que você vai pagar</TituloDeCard>
            </div>

            {negociado ? (
              <p className="max-w-[62ch] text-corpo text-ink">
                Acima de R$ 1.000.000 por mês a taxa é negociada caso a caso — não há percentual de
                tabela. A equipe entra em contato antes de qualquer cobrança.
              </p>
            ) : (
              <MemoriaDeCalculo
                linhas={linhasDoCalculo}
                total={{
                  rotulo: 'A pagar agora',
                  valor: emReais(aCobrar),
                  detalhe: semCobranca
                    ? 'A taxa deste mês já estava paga'
                    : `${porcento(faixaDaCobranca)} sobre o que ainda não foi taxado`,
                }}
                rodape="A verba de anúncio é cobrada pela plataforma, no seu meio de pagamento, conforme a campanha roda. A Marketize não toca nesse dinheiro."
              />
            )}
          </Card>
        </div>
      ),
    },
    {
      id: 'pagamento',
      titulo: semCobranca
        ? 'Não há taxa a pagar'
        : pago
          ? 'Pagamento confirmado'
          : 'Pagar a taxa de gestão para publicar',
      // Spread condicional: `exactOptionalPropertyTypes` recusa passar a prop
      // com `undefined` explícito.
      ...(pago || semCobranca
        ? {}
        : {
            descricao:
              'A campanha sobe assim que o pagamento for confirmado. Nada é cobrado da sua verba de anúncio agora.',
          }),
      /*
        O botão de publicar só destrava com o pagamento — e é isso que impede
        um caminho do cliente até a campanha ativa.

        **A exceção é taxa zero**, que o ADR-0009 tornou possível de duas
        maneiras: verba coberta por verba sem taxa, ou faixa que melhorou e
        deixou o ciclo já quitado. Exigir "pagamento" de R$ 0,00 seria a tela
        inventando uma etapa — e uma etapa que não tem como ser concluída.
      */
      pronto: pago || semCobranca,
      conteudo: semCobranca ? (
        <SemCobranca
          saldoUsado={cobranca.tipo === 'calculada' ? cobranca.saldoUsado : 0}
          verbaGerada={cobranca.tipo === 'calculada' ? cobranca.verbaGerada : 0}
        />
      ) : (
        <Pagamento valor={aCobrar / 100} pago={pago} aoConfirmar={() => setPago(true)} />
      ),
    },
  ];

  return (
    <Modal
      aberto
      titulo="Criar campanha"
      aoFechar={aoFechar}
      fecharNoBackdrop={false}
      tamanho="lg"
      acoes={
        <NavegacaoDoAssistente
          passos={passos}
          atual={passo}
          aoIr={setPasso}
          aoConcluir={publicar}
          rotuloDeConcluir={`Publicar em ${negocio}`}
          concluindo={publicando}
          aoCancelar={aoFechar}
        />
      }
    >
      <Assistente passos={passos} atual={passo} />
    </Modal>
  );
}

/**
 * O passo de pagamento quando não há o que pagar.
 *
 * Duas coisas do ADR-0009 produzem isto: a verba sem taxa cobrindo a
 * declaração inteira, e a faixa que melhorou deixando o ciclo já quitado. O
 * passo continua existindo em vez de sumir do assistente — um fluxo que muda
 * de tamanho conforme o valor digitado faria "passo 5 de 6" virar "passo 5 de
 * 5" no meio do preenchimento, e o indicador de progresso existe justamente
 * para não mudar de significado.
 */
function SemCobranca({ saldoUsado, verbaGerada }: { saldoUsado: number; verbaGerada: number }) {
  return (
    <div className="flex flex-col gap-6">
      <Card className="flex items-start gap-4">
        <Icone de={Aprovado} tamanho="destaque" className="mt-0.5 shrink-0 text-aprovado" />
        <div className="flex flex-col gap-2">
          <p className="text-corpo text-ink">
            {saldoUsado > 0
              ? 'Esta campanha está coberta pela sua verba sem taxa.'
              : 'A taxa deste mês já estava paga.'}
          </p>
          <p className="max-w-[62ch] text-apoio text-muted">
            {saldoUsado > 0
              ? `${emReais(saldoUsado)} de verba com a gestão já paga num mês anterior. Nada é cobrado agora.`
              : 'Ao entrar numa faixa melhor, o que você já pagou passou a cobrir o mês inteiro. Nada é cobrado agora.'}
          </p>
          {verbaGerada > 0 ? (
            <p className="max-w-[62ch] text-apoio text-muted">
              E sobraram{' '}
              <span className="font-medium text-ink tabular-nums">{emReais(verbaGerada)}</span> de
              verba sem taxa para o próximo mês.
            </p>
          ) : null}
        </div>
      </Card>

      <p className="max-w-[62ch] text-apoio text-muted">
        É só publicar. A campanha entra na fila de subida e a plataforma revisa antes de veicular.
      </p>
    </div>
  );
}

/* ─────────────────────────────── A arte ────────────────────────────────── */

const ORIGENS: OpcaoDeEscolha[] = [
  {
    valor: 'agente',
    rotulo: 'O agente cria para mim',
    descricao: 'Ele monta a partir das suas fotos e do que você cadastrou. Você aprova antes.',
  },
  {
    valor: 'biblioteca',
    rotulo: 'Usar um criativo meu',
    descricao: 'Da biblioteca de Meu negócio, entre os já aprovados para anúncio.',
  },
  {
    valor: 'instagram',
    rotulo: 'Usar um post do Instagram',
    descricao: 'O que já teve engajamento por lá costuma ir bem como anúncio.',
  },
];

function EscolhaDaArte({
  origem,
  aoTrocarOrigem,
  arte,
  aoEscolherArte,
  criativos,
  posts,
}: {
  origem: OrigemDaArte;
  aoTrocarOrigem: (origem: OrigemDaArte) => void;
  arte: string;
  aoEscolherArte: (id: string) => void;
  criativos: Criativo[];
  posts: PostDoInstagram[];
}) {
  return (
    <div className="flex flex-col gap-6">
      <GrupoDeOpcoes
        rotulo="De onde vem a arte"
        opcoes={ORIGENS}
        valor={origem}
        aoEscolher={(v) => aoTrocarOrigem(v as OrigemDaArte)}
      />

      {origem === 'agente' ? (
        <Card className="flex items-start gap-3 border-signal-200 bg-signal-50">
          <Icone de={Automatico} tamanho="destaque" className="mt-0.5 shrink-0 text-signal-600" />
          <p className="max-w-[58ch] text-corpo text-ink">
            O agente testa mais de uma arte e fica com a que trouxer resultado mais barato. Você vê
            cada uma antes de ir para o ar.
          </p>
        </Card>
      ) : null}

      {origem === 'biblioteca' ? (
        <GaleriaDeEscolha
          rotulo="Escolha um criativo"
          icone={Imagem}
          vazio="Nenhum criativo aprovado ainda. Envie fotos em Meu negócio."
          itens={criativos.map((c) => ({
            id: c.id,
            imagem: c.imagem,
            titulo: c.nome,
            apoio: c.formato,
          }))}
          escolhido={arte}
          aoEscolher={aoEscolherArte}
        />
      ) : null}

      {origem === 'instagram' ? (
        <GaleriaDeEscolha
          rotulo="Escolha um post"
          icone={Gerenciagram}
          vazio="Nenhum post encontrado no perfil conectado."
          itens={posts.map((p) => ({
            id: p.id,
            imagem: p.imagem,
            titulo: p.legenda,
            // Engajamento aparece para a escolha ser informada — o post que
            // foi bem organicamente costuma ser o melhor candidato a anúncio.
            apoio: `${String(p.curtidas)} curtidas · ${String(p.comentarios)} comentários · ${p.publicadoEm}`,
          }))}
          escolhido={arte}
          aoEscolher={aoEscolherArte}
        />
      ) : null}
    </div>
  );
}

/**
 * Uma grade de imagens onde se escolhe uma.
 *
 * Não usa `GrupoDeOpcoes` porque aqui a imagem **é** a escolha, e o texto é
 * acessório: a miniatura precisa ser grande o suficiente para a pessoa
 * reconhecer a foto, e o formato de linha daquele componente reduziria tudo a
 * um selo de 56px ao lado de um rótulo.
 *
 * Continua sendo rádio nativo pelos mesmos motivos — agrupamento, setas e
 * anúncio de posição de graça.
 */
function GaleriaDeEscolha({
  rotulo,
  icone,
  vazio,
  itens,
  escolhido,
  aoEscolher,
}: {
  rotulo: string;
  icone: typeof Imagem;
  vazio: string;
  itens: Array<{ id: string; imagem: string; titulo: string; apoio: string }>;
  escolhido: string;
  aoEscolher: (id: string) => void;
}) {
  if (itens.length === 0) {
    return (
      <Card className="flex items-start gap-3">
        <Icone de={icone} tamanho="destaque" className="mt-0.5 shrink-0 text-muted" />
        <p className="text-corpo text-muted">{vazio}</p>
      </Card>
    );
  }

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="text-apoio font-medium text-ink">{rotulo}</legend>

      <div className="grid grid-cols-2 gap-3 amplo:grid-cols-3">
        {itens.map((item) => {
          const marcado = item.id === escolhido;

          return (
            <label
              key={item.id}
              className={cn(
                'group flex cursor-pointer flex-col gap-2 rounded-container border p-2',
                'transition-colors duration-(--movimento-rapido) ease-out',
                marcado
                  ? 'border-signal-600 bg-signal-50'
                  : 'border-line hover:border-line-strong hover:bg-mist',
                'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-signal-600',
              )}
            >
              <input
                type="radio"
                name={rotulo}
                value={item.id}
                checked={marcado}
                onChange={() => aoEscolher(item.id)}
                className="sr-only"
              />

              <span className="relative block">
                <Miniatura src={item.imagem} alt={item.titulo} proporcao="quadrado" />

                {/* Selo e borda: cor sozinha não transmite estado (§2), e numa
                    grade de fotos parecidas a borda seria a única pista. */}
                {marcado ? (
                  <span className="absolute top-2 left-2">
                    <Selo tom="aprovado">Escolhido</Selo>
                  </span>
                ) : null}
              </span>

              <span className="flex flex-col gap-0.5 px-1 pb-1">
                <span className="line-clamp-2 text-apoio text-ink">{item.titulo}</span>
                <span className="text-micro text-muted tabular-nums">{item.apoio}</span>
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

/* ───────────────────────────── O pagamento ─────────────────────────────── */

/**
 * O passo que destrava a publicação.
 *
 * **Nada aqui cobra de verdade**, e a tela diz isso. O provedor de pagamento é
 * da Fase 6; fingir uma cobrança seria o único lugar deste produto onde
 * "parece que funcionou" custa mais caro que "não funcionou" — a pessoa
 * esperaria uma campanha que nunca sobe e uma fatura que nunca chega.
 *
 * O "Já paguei" existe para a revisão do fluxo conseguir chegar ao fim, e é
 * rotulado de forma a não passar por confirmação de pagamento real.
 */
function Pagamento({
  valor,
  pago,
  aoConfirmar,
}: {
  valor: number;
  pago: boolean;
  aoConfirmar: () => void;
}) {
  const [metodo, setMetodo] = useState<'pix' | 'cartao'>('pix');

  if (pago) {
    return (
      <Card className="flex items-start gap-3">
        <Icone de={Aprovado} tamanho="destaque" className="mt-0.5 shrink-0 text-aprovado" />
        <div className="flex flex-col gap-2">
          <p className="text-corpo text-ink">
            Taxa de <span className="font-medium tabular-nums">{reais(valor)}</span> confirmada.
          </p>
          <p className="text-apoio text-muted">
            Agora é só publicar. A campanha entra na fila de subida e a plataforma revisa antes de
            começar a entregar.
          </p>
        </div>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <Card className="flex flex-wrap items-baseline justify-between gap-3">
        <TituloDeCard>Taxa de gestão</TituloDeCard>
        <p className="text-titulo-de-pagina font-semibold text-ink tabular-nums">{reais(valor)}</p>
      </Card>

      <GrupoDeOpcoes
        rotulo="Como você prefere pagar"
        opcoes={[
          {
            valor: 'pix',
            rotulo: 'PIX',
            descricao: 'Confirmação em segundos. A campanha entra na fila assim que cair.',
          },
          {
            valor: 'cartao',
            rotulo: 'Cartão de crédito',
            descricao: 'Cobrança única, sem recorrência. Pode levar alguns minutos.',
          },
        ]}
        valor={metodo}
        aoEscolher={(v) => setMetodo(v as 'pix' | 'cartao')}
        colunas={2}
      />

      {metodo === 'pix' ? (
        <Card className="flex flex-col items-center gap-4">
          {/*
            A caixa do QR existe antes do código, e reserva o tamanho final:
            quando o provedor entrar, a imagem entra aqui sem nada saltar de
            posição (§4). A superfície de espera não recebe texto — a
            explicação fica embaixo dela.
          */}
          <div aria-hidden className="size-48 rounded-midia bg-(--midia-superficie-de-espera)" />
          <p className="max-w-[46ch] text-center text-apoio text-muted">
            Aqui aparece o QR Code para você pagar pelo aplicativo do banco, com o código
            copia-e-cola logo abaixo.
          </p>
        </Card>
      ) : (
        <Card className="flex flex-col gap-4">
          <div
            aria-hidden
            className="h-40 w-full rounded-midia bg-(--midia-superficie-de-espera)"
          />
          <p className="max-w-[52ch] text-apoio text-muted">
            Aqui abre o formulário do provedor de pagamento, dentro desta mesma janela. Os dados do
            cartão não passam pela Marketize.
          </p>
        </Card>
      )}

      <Alerta tom="atencao">
        O provedor de pagamento ainda não está ligado — nada foi cobrado e nenhuma cobrança
        aparecerá na sua fatura. Esta tela existe para revisar o fluxo.
      </Alerta>

      <Botao variante="secundaria" className="w-fit" onClick={aoConfirmar}>
        Simular pagamento confirmado
      </Botao>
    </div>
  );
}

function Linha({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b border-line pb-3 last:border-b-0 last:pb-0">
      <span className="w-36 shrink-0 text-apoio text-muted">{rotulo}</span>
      <span className="min-w-0 flex-1 text-corpo text-ink">{valor}</span>
    </div>
  );
}
