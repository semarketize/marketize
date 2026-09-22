'use client';

import { useEffect, useRef, useState } from 'react';
import { Alerta, Botao, BlocoDoAgente, Card, Icone, Medidor, elo } from '@marketize/ui';
import { Atencao, Prazo, Seguir } from '@marketize/ui/icones';

/**
 * A geração do plano e as duas formas dela dar errado — §10.
 *
 * **Falha de streaming: retoma, nunca reinicia.** O §10 é enfático, e o motivo
 * é o momento: a pessoa esperou quarenta segundos vendo o texto nascer, e é
 * justamente aí que a expectativa está mais alta. Jogar fora o que já chegou e
 * começar do zero é o pior desfecho possível — pior que o erro em si, porque o
 * erro foi da máquina e o reinício é uma decisão nossa.
 *
 * Aqui isso é literal: `recebido` **não é limpo** no erro. O botão continua de
 * onde parou, e o que já apareceu na tela continua na tela enquanto a pessoa
 * decide. Foi esse detalhe que definiu a forma do componente — se o texto
 * vivesse dentro do bloco de erro, ele sumiria junto com o erro.
 *
 * **Agente indisponível é outra coisa, e por isso é outra tela.** Streaming que
 * cai é interrupção de algo que estava indo bem; modelo indisponível é não
 * começar. O §10 manda não prender a pessoa esperando: ela recebe a promessa
 * de aviso e vai embora fazer outra coisa.
 */
export type EstadoDaGeracao = 'gerando' | 'falhou' | 'indisponivel';

/** Quanto do plano já tinha chegado quando a conexão caiu. */
const PARCIAL = `Sua padaria vive de dois movimentos: o café da manhã, entre 6h e 9h, e a encomenda de bolo, que concentra em datas comemorativas. São públicos diferentes e exigem anúncios diferentes — tratar os dois como "clientes da padaria" é o erro que faz o custo por resultado subir sem ninguém entender por quê.

Para o café da manhã, o que funciona é alcance de bairro com raio curto e horário limitado`;

export function GeracaoDoPlano({ estado }: { estado: EstadoDaGeracao }) {
  if (estado === 'indisponivel') return <AgenteIndisponivel />;
  return <ComStreaming falhou={estado === 'falhou'} />;
}

/* ─────────────────────────────── Streaming ──────────────────────────────── */

function ComStreaming({ falhou }: { falhou: boolean }) {
  // O texto já recebido. **Nunca é zerado** — é isso que faz "retomar" ser
  // retomar de verdade, e não reiniciar com outro nome.
  const [recebido, setRecebido] = useState(falhou ? PARCIAL : '');
  const [correndo, setCorrendo] = useState(!falhou);
  const [erro, setErro] = useState(falhou);
  const posicao = useRef(falhou ? PARCIAL.length : 0);

  useEffect(() => {
    if (!correndo) return;

    const id = window.setInterval(() => {
      posicao.current = Math.min(posicao.current + 3, TEXTO_COMPLETO.length);
      setRecebido(TEXTO_COMPLETO.slice(0, posicao.current));

      if (posicao.current >= TEXTO_COMPLETO.length) setCorrendo(false);
    }, 24);

    return () => window.clearInterval(id);
  }, [correndo]);

  const retomar = () => {
    setErro(false);
    setCorrendo(true);
  };

  const proporcao = Math.round((recebido.length / TEXTO_COMPLETO.length) * 100);

  return (
    <div className="flex flex-col gap-6">
      {erro ? (
        <Alerta tom="atencao">
          A conexão caiu no meio da geração. O que já ficou pronto está guardado — ao continuar,
          o agente segue exatamente de onde parou, sem refazer nada.
        </Alerta>
      ) : null}

      <BlocoDoAgente agente="Estrategista" quando="agora">
        {/*
          `aria-busy` e `aria-live="polite"`: quem usa leitor de tela precisa
          saber que o texto está crescendo, sem ter cada caractere anunciado.
          `polite` espera a pessoa terminar o que está ouvindo.
        */}
        <div aria-busy={correndo} aria-live="polite" className="whitespace-pre-wrap text-corpo">
          {recebido}
          {correndo ? (
            // O cursor é o único sinal de que ainda vem mais. Sem ele, uma
            // pausa da rede é indistinguível de um plano que acabou curto.
            <span
              aria-hidden
              className="ml-0.5 inline-block h-[1.1em] w-[2px] translate-y-[0.15em] animate-pulse bg-signal-600 motion-reduce:animate-none"
            />
          ) : null}
        </div>
      </BlocoDoAgente>

      {correndo ? (
        <div className="max-w-(--medida-largura-de-cartao)">
          <Medidor
            rotulo="Escrevendo seu plano"
            de={proporcao}
            ate={100}
            descricao="Costuma levar menos de um minuto."
          />
        </div>
      ) : null}

      {erro ? (
        <div className="flex flex-wrap items-center gap-4">
          {/*
            "Continuar de onde parou", nunca "Tentar de novo": o rótulo é a
            promessa. "Tentar de novo" faria a pessoa achar que vai perder o
            que já leu, e algumas desistiriam em vez de clicar.
          */}
          <Botao variante="primaria" onClick={retomar}>
            <Icone de={Seguir} tamanho="acao" />
            Continuar de onde parou
          </Botao>
          <p className="text-apoio text-muted tabular-nums">
            {proporcao}% do plano já está escrito.
          </p>
        </div>
      ) : null}
    </div>
  );
}

/* ──────────────────────────── Agente indisponível ───────────────────────── */

/**
 * O §10 pede três coisas, e a terceira é a que costuma faltar: dizer que vai
 * demorar, **criar acompanhamento** e não deixar a pessoa esperando em tela.
 *
 * Por isso não há botão de "tentar de novo" em destaque. Ele convidaria a
 * pessoa a ficar batendo numa porta fechada; o que a tela oferece é ir embora
 * com a garantia de ser avisada.
 */
function AgenteIndisponivel() {
  return (
    <Card className="flex flex-col gap-5">
      <div className="flex items-start gap-3">
        <Icone de={Atencao} tamanho="acao" className="mt-0.5 shrink-0 text-pendente" />
        <div className="flex flex-col gap-2">
          <h2 className="text-titulo-de-card font-medium text-ink">
            O Estrategista está sobrecarregado agora
          </h2>
          <p className="max-w-[62ch] text-corpo text-muted">
            Seu plano entrou na fila e vai demorar mais que o normal. Nada do que você respondeu se
            perdeu, e você não precisa ficar nesta tela esperando.
          </p>
        </div>
      </div>

      <p className="flex items-start gap-2.5 border-t border-line pt-5 text-apoio text-muted">
        <Icone de={Prazo} tamanho="inline" className="mt-0.5 shrink-0" />
        <span className="max-w-[62ch]">
          Assim que ficar pronto, avisamos aqui no painel e por e-mail. Se passar de algumas horas,
          alguém da equipe entra em contato antes de você precisar perguntar.
        </span>
      </p>

      <a href="/" className={elo}>
        Voltar ao início
      </a>
    </Card>
  );
}

const TEXTO_COMPLETO = `${PARCIAL} — das 6h às 9h, não o dia inteiro. Fora dessa janela o anúncio aparece para quem não está decidindo onde tomar café, e cada impressão dessas é verba gasta sem chance de virar visita.

Para a encomenda de bolo, o movimento é outro: o público busca com antecedência e compara. Aqui vale anúncio que aparece na pesquisa, com prazo e faixa de preço visíveis, porque quem encomenda quer saber se cabe no orçamento antes de conversar.

O que **não** vamos fazer: campanha de alcance genérico para "moradores de Belo Horizonte". A cidade tem 2,5 milhões de pessoas e a sua padaria atende quem está a dez minutos a pé. Alcance amplo gastaria a verba do mês em uma semana sem trazer uma visita a mais.`;
