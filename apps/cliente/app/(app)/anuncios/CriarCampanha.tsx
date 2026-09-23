'use client';

import { useState } from 'react';
import {
  Alerta,
  Assistente,
  NavegacaoDoAssistente,
  Botao,
  Campo,
  Card,
  GrupoDeOpcoes,
  Icone,
  Medidor,
  Miniatura,
  Modal,
  useAvisos,
  type OpcaoDeEscolha,
  type PassoDoAssistente,
} from '@marketize/ui';
import { Adicionar, Aprovado, Automatico } from '@marketize/ui/icones';
import type { Criativo, Oferta } from '@marketize/fixtures';

/**
 * Criar campanha — e o que sai daqui é um **pedido**, não uma campanha.
 *
 * Esta é a decisão que o fluxo inteiro existe para respeitar. O ADR-0006 diz
 * que quem cria campanha é o agente, dentro de um envelope de limites, e que o
 * cliente aprova; o invariante do projeto diz que campanha só transiciona para
 * `ativa` por webhook server-side, sem nenhum caminho vindo do cliente. Um
 * assistente que montasse a campanha e a colocasse no ar transformaria a
 * Marketize numa ferramenta self-service e contrariaria os dois.
 *
 * O que o assistente faz é coletar **intenção** — o que anunciar, o que conta
 * como resultado, quanto investir, com qual arte — e entregar isso ao Gestor
 * de Mídia. A pessoa sente que subiu a campanha, e a arquitetura não muda.
 *
 * **O passo 3 é o que impede o pedido nascer inválido.** O teto do mês fica
 * visível enquanto a pessoa digita, com o quanto já está comprometido — em vez
 * de aceitar qualquer número e recusar depois, quando o erro já custou o
 * preenchimento inteiro.
 */
export function CriarCampanha({
  ofertas,
  criativos,
  verbaMensal,
  comprometido,
}: {
  ofertas: Oferta[];
  /** Só os aprovados. Oferecer um não aprovado é oferecer o que a plataforma recusa. */
  criativos: Criativo[];
  /** Em reais, já sem formatação — a conta do teto precisa somar. */
  verbaMensal: number;
  comprometido: number;
}) {
  const [aberto, setAberto] = useState(false);

  return (
    <>
      <Botao variante="primaria" onClick={() => setAberto(true)} aria-haspopup="dialog">
        <Icone de={Adicionar} tamanho="acao" />
        Criar campanha
      </Botao>

      {/* Montado sob condição: o conteúdo é formulário de cinco passos, e o
          `Modal` mantém filhos montados enquanto fechado. */}
      {aberto ? (
        <Fluxo
          ofertas={ofertas}
          criativos={criativos}
          verbaMensal={verbaMensal}
          comprometido={comprometido}
          aoFechar={() => setAberto(false)}
        />
      ) : null}
    </>
  );
}

const RESULTADOS: OpcaoDeEscolha[] = [
  {
    valor: 'mensagem',
    rotulo: 'Mandar mensagem no WhatsApp',
    descricao: 'O anúncio abre a conversa direto. É o que costuma sair mais barato por contato.',
  },
  {
    valor: 'ligacao',
    rotulo: 'Ligar para você',
    descricao: 'Bom para serviço que precisa de conversa antes de agendar.',
  },
  {
    valor: 'visita',
    rotulo: 'Ir até a loja',
    descricao: 'O anúncio mostra o endereço e o caminho. Mede visita, não clique.',
  },
  {
    valor: 'site',
    rotulo: 'Abrir o site',
    descricao: 'Só faz sentido se o site já vende ou agenda sozinho.',
  },
];

const PRAZOS: OpcaoDeEscolha[] = [
  { valor: '7', rotulo: '7 dias', descricao: 'Para data específica ou promoção curta.' },
  {
    valor: '14',
    rotulo: '14 dias',
    descricao: 'O prazo máximo que o agente usa sozinho. Dá tempo de a plataforma aprender.',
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

function Fluxo({
  ofertas,
  criativos,
  verbaMensal,
  comprometido,
  aoFechar,
}: {
  ofertas: Oferta[];
  criativos: Criativo[];
  verbaMensal: number;
  comprometido: number;
  aoFechar: () => void;
}) {
  const [passo, setPasso] = useState(0);
  const [oferta, setOferta] = useState('');
  const [resultado, setResultado] = useState('');
  const [verba, setVerba] = useState('');
  const [prazo, setPrazo] = useState('14');
  const [arte, setArte] = useState('agente');
  const [enviando, setEnviando] = useState(false);
  const [enviado, setEnviado] = useState(false);

  const avisar = useAvisos();

  const valor = Number.parseFloat(verba.replace(/\./g, '').replace(',', '.'));
  const valorValido = Number.isFinite(valor) && valor > 0;

  const disponivel = verbaMensal - comprometido;
  // O envelope do ADR-0006: até 20% da verba do mês numa campanha só.
  const tetoPorCampanha = verbaMensal * 0.2;

  const passaDoDisponivel = valorValido && valor > disponivel;
  const passaDoTeto = valorValido && valor > tetoPorCampanha;

  const erroDaVerba = !valorValido
    ? undefined
    : passaDoDisponivel
      ? `Sobram ${reais(disponivel)} da verba deste mês.`
      : passaDoTeto
        ? `O limite por campanha é ${reais(tetoPorCampanha)} — 20% da sua verba do mês.`
        : undefined;

  const ofertaEscolhida = ofertas.find((o) => o.id === oferta);
  const criativoEscolhido = criativos.find((c) => c.id === arte);

  /**
   * **Sem toast aqui.** A confirmação é o próprio modal, que substitui o
   * assistente e explica o que vem a seguir — o toast diria a mesma coisa um
   * segundo depois, em cima de uma tela que já respondeu. Toast é para o
   * desfecho que acontece longe dos olhos; este acontece no centro deles.
   *
   * O aviso volta a fazer sentido quando a pessoa **fecha** a confirmação: aí
   * ela já não vê mais nada, e o lembrete de onde a campanha foi parar tem
   * onde pousar.
   */
  const enviar = () => {
    setEnviando(true);
    window.setTimeout(() => {
      setEnviando(false);
      setEnviado(true);
    }, 800);
  };

  const fecharConfirmacao = () => {
    avisar({
      tom: 'informacao',
      mensagem: 'A campanha está em revisão',
      detalhe: 'Ela aparece na seção “Paradas e em revisão” até o agente devolver para aprovação.',
    });
    aoFechar();
  };

  if (enviado) {
    return (
      <Modal
        aberto
        titulo="Pedido enviado"
        aoFechar={fecharConfirmacao}
        tamanho="sm"
        acoes={
          <Botao variante="primaria" onClick={fecharConfirmacao}>
            Entendi
          </Botao>
        }
      >
        <div className="flex items-start gap-3">
          <Icone de={Aprovado} tamanho="acao" className="mt-0.5 shrink-0 text-aprovado" />
          <div className="flex flex-col gap-2">
            <p className="text-corpo text-ink">
              O Gestor de Mídia vai montar a campanha e devolver para você aprovar.
            </p>
            <p className="text-apoio text-muted">
              Ela aparece aqui em “Em revisão” enquanto isso. Nada vai ao ar, e nenhuma verba é
              gasta, antes da sua aprovação.
            </p>
          </div>
        </div>
      </Modal>
    );
  }

  const passos: PassoDoAssistente[] = [
    {
      id: 'oferta',
      titulo: 'O que você quer anunciar?',
      descricao: 'Sai do que você já cadastrou em Meu negócio — o agente lê a descrição e o preço.',
      pronto: oferta !== '',
      conteudo: (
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
      ),
    },
    {
      id: 'resultado',
      titulo: 'O que conta como resultado?',
      descricao:
        'É por este número que a campanha vai ser julgada — e é ele que aparece como “custo por resultado”.',
      pronto: resultado !== '',
      conteudo: (
        <GrupoDeOpcoes
          rotulo="O que a pessoa deve fazer"
          opcoes={RESULTADOS}
          valor={resultado}
          aoEscolher={setResultado}
        />
      ),
    },
    {
      id: 'verba',
      titulo: 'Quanto investir, e por quanto tempo?',
      pronto: valorValido && erroDaVerba === undefined,
      conteudo: (
        <div className="flex flex-col gap-6">
          {/*
            O teto fica visível **enquanto** a pessoa digita. Aceitar qualquer
            número e recusar no fim custaria o preenchimento inteiro, e é a
            forma mais rápida de fazer alguém desistir de um assistente.
          */}
          <Card className="flex flex-col gap-3">
            <Medidor
              rotulo="Verba deste mês"
              de={comprometido}
              ate={verbaMensal}
              descricao={`${reais(comprometido)} comprometidos de ${reais(verbaMensal)}`}
            />
            <p className="text-apoio text-muted">
              Sobram <span className="font-medium text-ink tabular-nums">{reais(disponivel)}</span>.
              O limite por campanha é{' '}
              <span className="font-medium text-ink tabular-nums">{reais(tetoPorCampanha)}</span> —
              vinte por cento da verba do mês.
            </p>
          </Card>

          <Campo
            rotulo="Quanto investir nesta campanha"
            apoio="Só a verba de anúncio, que você paga direto à plataforma. O fee é calculado sobre ela."
            inputMode="decimal"
            placeholder="400,00"
            required
            value={verba}
            onChange={(e) => setVerba(e.target.value)}
            {...(erroDaVerba !== undefined ? { erro: erroDaVerba } : {})}
            acessorio={<span className="pr-3 text-apoio text-muted">R$</span>}
          />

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
      id: 'arte',
      titulo: 'Com qual arte?',
      descricao: 'Só aparecem os criativos já aprovados para uso em anúncio.',
      pronto: arte !== '',
      conteudo: (
        <GrupoDeOpcoes
          rotulo="Criativo"
          opcoes={[
            {
              valor: 'agente',
              rotulo: 'Deixar o agente escolher',
              descricao:
                'Ele testa mais de um e fica com o que trouxer resultado mais barato. Você aprova antes de ir ao ar.',
              visual: (
                <span className="grid size-14 place-items-center rounded-midia bg-signal-50">
                  <Icone de={Automatico} tamanho="destaque" className="text-signal-600" />
                </span>
              ),
            },
            ...criativos.map((c) => ({
              valor: c.id,
              rotulo: c.nome,
              descricao: c.formato,
              visual: (
                <span className="block w-14">
                  <Miniatura src={c.imagem} alt={c.nome} proporcao="quadrado" />
                </span>
              ),
            })),
          ]}
          valor={arte}
          aoEscolher={setArte}
          colunas={2}
        />
      ),
    },
    {
      id: 'revisao',
      titulo: 'Confira antes de enviar',
      pronto: true,
      conteudo: (
        <div className="flex flex-col gap-6">
          <Card className="flex flex-col gap-4">
            <Linha rotulo="O que anunciar" valor={ofertaEscolhida?.nome ?? '—'} />
            <Linha
              rotulo="Resultado"
              valor={RESULTADOS.find((r) => r.valor === resultado)?.rotulo ?? '—'}
            />
            <Linha rotulo="Verba" valor={valorValido ? reais(valor) : '—'} />
            <Linha rotulo="Duração" valor={`${prazo} dias`} />
            <Linha
              rotulo="Arte"
              valor={arte === 'agente' ? 'O agente escolhe' : (criativoEscolhido?.nome ?? '—')}
            />
          </Card>

          {/*
            É aqui que o ADR-0006 fica honesto com quem usa. O assistente
            coleta intenção; quem monta a campanha é o agente, e quem aprova é
            a pessoa. Dizer isso agora — e não depois — é o que impede a
            expectativa de "já está no ar".
          */}
          <Alerta tom="informacao">
            Isto é um pedido, não uma campanha. O Gestor de Mídia monta a partir do que você
            escolheu e devolve para sua aprovação. Nada vai ao ar, e nenhuma verba é gasta, antes
            disso.
          </Alerta>
        </div>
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
      // A navegação vai no slot `acoes`, que o `Modal` mantém **fora** da área
      // rolável. Medido a 390px com ela dentro do corpo: o "Continuar" saía da
      // janela, que é exatamente o defeito que o teto de altura do `Modal`
      // existe para impedir.
      acoes={
        <NavegacaoDoAssistente
          passos={passos}
          atual={passo}
          aoIr={setPasso}
          aoConcluir={enviar}
          rotuloDeConcluir="Enviar para o agente"
          concluindo={enviando}
          aoCancelar={aoFechar}
        />
      }
    >
      <Assistente passos={passos} atual={passo} />
    </Modal>
  );
}

function Linha({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b border-line pb-3 last:border-b-0 last:pb-0">
      <span className="w-32 shrink-0 text-apoio text-muted">{rotulo}</span>
      <span className="min-w-0 flex-1 text-corpo text-ink">{valor}</span>
    </div>
  );
}
