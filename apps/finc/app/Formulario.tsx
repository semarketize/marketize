'use client';

import { useEffect, useState, useTransition } from 'react';
import {
  Alerta,
  Campo,
  GrupoDeOpcoes,
  Icone,
  Logotipo,
  Quiz,
  mascaraDeTelefone,
  type PassoDoQuiz,
} from '@marketize/ui';
import { Confirmar } from '@marketize/ui/icones';
import { conversaCom } from '@marketize/core/conversa';
import { CONSENTIMENTO, SEGMENTOS, SEGMENTOS_NA_ORDEM } from '@marketize/core/lead';
import { enviarLead } from './acoes';

/**
 * O pré-cadastro da FINC — cinco perguntas, uma por tela.
 *
 * **A casca é o `Quiz` do design system**, o mesmo do cadastro do portal e do
 * questionário de onboarding. Não há nada de novo no desenho aqui, e isso é o
 * ponto: a página é externa ao aplicativo, mas quem a vê tem que reconhecer a
 * Marketize nela — o azul de ação, a Geist, a mesma densidade.
 *
 * **A ordem das perguntas é argumentada.** Nome abre porque é a mais fácil e
 * cria compromisso. O WhatsApp vem em segundo, enquanto a disposição está
 * alta, porque é o único campo sem o qual o lead não existe. Negócio e tipo
 * de negócio no meio. O Instagram fecha porque é o único opcional: terminar
 * num campo que dá para pular significa que ninguém fica preso no fim.
 */

/** O que fica guardado no navegador enquanto a pessoa responde. */
type Respostas = {
  nome: string;
  telefone: string;
  negocio: string;
  segmento: string;
  instagram: string;
};

const VAZIO: Respostas = { nome: '', telefone: '', negocio: '', segmento: '', instagram: '' };

/**
 * **O rascunho mora no navegador, e isso é defesa contra o wifi da feira.**
 *
 * Pavilhão de feira é onde a conexão cai no meio. Sem isto, recarregar depois
 * de uma queda devolve a primeira pergunta em branco e a pessoa não responde
 * de novo — ela guarda o celular. Com isto, ela volta onde parou.
 *
 * Sai do navegador assim que o lead é enviado: rascunho que fica é o nome e o
 * telefone de alguém esquecidos no celular dele.
 */
const RASCUNHO = 'finc.pre-cadastro';

/** DDD mais oito ou nove dígitos — a mesma régua do `telefoneDigitado`. */
function telefoneCompleto(digitado: string): boolean {
  const digitos = digitado.replace(/\D/g, '');
  return digitos.length === 10 || digitos.length === 11;
}

export function Formulario({ numeroDoAgente }: { numeroDoAgente: string | undefined }) {
  const [respostas, setRespostas] = useState<Respostas>(VAZIO);
  const [erro, setErro] = useState<string | undefined>();
  const [pronto, setPronto] = useState(false);
  const [enviando, iniciarEnvio] = useTransition();
  const [isca, setIsca] = useState('');
  /**
   * Quando a página abriu. Fica em estado, e não numa constante de módulo,
   * porque o módulo é avaliado uma vez e serviria o mesmo instante para toda
   * pessoa que abrisse a página depois.
   */
  const [abertoEm, setAbertoEm] = useState(0);

  useEffect(() => {
    setAbertoEm(Date.now());
    // A leitura é dentro do efeito porque o servidor não tem `localStorage`:
    // ler no corpo do componente faria o HTML do servidor divergir do primeiro
    // desenho do navegador.
    try {
      const guardado = window.localStorage.getItem(RASCUNHO);
      if (guardado !== null) setRespostas({ ...VAZIO, ...(JSON.parse(guardado) as Respostas) });
    } catch {
      // Navegador em janela privada, ou armazenamento cheio. O formulário
      // funciona sem o rascunho; perder a rede é que fica mais caro.
    }
  }, []);

  useEffect(() => {
    if (respostas === VAZIO) return;
    try {
      window.localStorage.setItem(RASCUNHO, JSON.stringify(respostas));
    } catch {
      /* idem */
    }
  }, [respostas]);

  if (pronto) return <Obrigado numeroDoAgente={numeroDoAgente} nome={respostas.nome} />;

  const mudar = (campo: keyof Respostas) => (valor: string) => {
    setErro(undefined);
    setRespostas((atual) => ({ ...atual, [campo]: valor }));
  };

  const passos: PassoDoQuiz[] = [
    {
      id: 'nome',
      titulo: 'Primeiro, como a gente te chama?',
      apoio: 'O primeiro nome já basta.',
      pronto: respostas.nome.trim().length > 1,
      conteudo: (
        <>
          <Campo
            rotulo="Seu nome"
            placeholder="Ex.: Marcos"
            value={respostas.nome}
            onChange={(evento) => mudar('nome')(evento.target.value)}
            autoComplete="given-name"
            autoCapitalize="words"
            enterKeyHint="next"
            required
            autoFocus
          />
          {/*
            Campo que pessoa nenhuma vê nem alcança pelo teclado. Vale pouco
            num formulário assim — não há `<form>` para um robô varrer, só uma
            server action com a conferência de origem do Next na frente —, mas
            custa seis linhas e pega o robô ingênuo que executa a página.
          */}
          <input
            type="text"
            name="empresa_site"
            value={isca}
            onChange={(evento) => setIsca(evento.target.value)}
            tabIndex={-1}
            aria-hidden="true"
            autoComplete="off"
            style={{ position: 'absolute', left: '-9999px', width: 1, height: 1, opacity: 0 }}
          />
        </>
      ),
    },
    {
      id: 'telefone',
      titulo: 'Qual o seu WhatsApp?',
      apoio: 'É por lá que o nosso agente fala com você — e é só por lá.',
      pronto: telefoneCompleto(respostas.telefone),
      conteudo: (
        <Campo
          rotulo="WhatsApp com DDD"
          placeholder="Ex.: (31) 99999-8888"
          value={respostas.telefone}
          onChange={(evento) => mudar('telefone')(mascaraDeTelefone(evento.target.value))}
          inputMode="numeric"
          autoComplete="tel-national"
          enterKeyHint="next"
          required
          autoFocus
        />
      ),
    },
    {
      id: 'negocio',
      titulo: 'E o seu negócio, como chama?',
      apoio: 'Do jeito que os seus clientes conhecem.',
      pronto: respostas.negocio.trim().length > 1,
      conteudo: (
        <Campo
          rotulo="Nome do negócio"
          placeholder="Ex.: Padaria Souza"
          value={respostas.negocio}
          onChange={(evento) => mudar('negocio')(evento.target.value)}
          autoComplete="organization"
          autoCapitalize="words"
          enterKeyHint="next"
          required
          autoFocus
        />
      ),
    },
    {
      id: 'segmento',
      titulo: 'Que tipo de negócio é?',
      pronto: respostas.segmento !== '',
      // Avança sozinho no toque: a pergunta é de um toque só, e procurar o
      // botão "continuar" depois de já ter respondido é um passo inventado.
      avancarAutomatico: true,
      conteudo: (
        <GrupoDeOpcoes
          rotulo="Que tipo de negócio é?"
          rotuloOculto
          opcoes={SEGMENTOS_NA_ORDEM.map((valor) => ({ valor, rotulo: SEGMENTOS[valor] }))}
          valor={respostas.segmento}
          aoEscolher={mudar('segmento')}
        />
      ),
    },
    {
      id: 'instagram',
      titulo: 'Por último: o Instagram do negócio',
      apoio: 'É de onde a gente puxa as suas fotos para montar os anúncios.',
      // Sempre pronto: é o único campo opcional, e travar o fim do formulário
      // num dado que a gente não exige seria perder o lead por nada.
      pronto: true,
      /*
        **O consentimento mora aqui, no último passo, e não no rodapé.**

        No rodapé ele aparecia nas cinco telas — inclusive nas quatro em que o
        botão diz "Continuar" e nada é enviado. Dizer "ao enviar você autoriza"
        embaixo de um botão que não envia é ruído nas quatro primeiras e perde
        força na única que importa. Aqui ele está a um palmo do botão que de
        fato envia.
      */
      nota: (
        <span className="flex flex-col gap-2">
          <span>Pode deixar em branco se o negócio não tiver.</span>
          <span className="text-micro text-muted">
            {CONSENTIMENTO.texto}{' '}
            <a
              href="https://app.semarketize.com/privacidade"
              target="_blank"
              rel="noreferrer noopener"
              className="underline underline-offset-2 hover:text-ink foco-visivel"
            >
              Política de privacidade
            </a>
          </span>
        </span>
      ),
      conteudo: (
        <Campo
          rotulo="Instagram do negócio"
          apoio="Pode colar o link do perfil, se for mais fácil."
          placeholder="Ex.: @padariasouza"
          value={respostas.instagram}
          onChange={(evento) => mudar('instagram')(evento.target.value)}
          autoComplete="off"
          autoCapitalize="none"
          enterKeyHint="done"
          autoFocus
        />
      ),
    },
  ];

  return (
    <Quiz
      passos={passos}
      marca={<Logotipo />}
      rotuloDoFim="Quero saber mais"
      enviando={enviando}
      rodape={erro !== undefined ? <Alerta tom="erro">{erro}</Alerta> : null}
      aoConcluir={() => {
        iniciarEnvio(async () => {
          const resultado = await enviarLead({ ...respostas, isca, abertoEm });
          if (resultado.ok) {
            try {
              window.localStorage.removeItem(RASCUNHO);
            } catch {
              /* idem */
            }
            setPronto(true);
            return;
          }
          setErro(resultado.mensagem);
        });
      }}
    />
  );
}

/**
 * A tela de obrigado — e ela tem **um** caminho.
 *
 * O produto é o agente no WhatsApp (ADR-0013). Uma tela de obrigado que só
 * agradece deixa o lead ir embora da feira e esquecer a Marketize até alguém
 * ligar. Com o botão, a pessoa abre a conversa no celular que já está na mão
 * dela, com a mensagem escrita — e sai do estande já dentro do funil.
 *
 * Não há link para o portal nem para rota nenhuma do aplicativo: esta página
 * não é porta de entrada do produto, e oferecer uma seria convidar alguém a
 * tentar entrar numa conta que ainda não existe.
 */
function Obrigado({ numeroDoAgente, nome }: { numeroDoAgente: string | undefined; nome: string }) {
  const primeiro = nome.trim().split(/\s+/)[0] ?? '';

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-8 bg-paper px-6 py-12">
      <Logotipo />
      <span className="animacao-selo flex size-20 items-center justify-center rounded-full bg-signal-600 text-paper">
        <Icone de={Confirmar} tamanho="destaque" />
      </span>
      <div className="animacao-sobe flex max-w-(--medida-largura-de-leitura) flex-col items-center gap-3 text-center">
        <h1 className="text-titulo-de-pagina font-semibold text-ink">
          {primeiro === '' ? 'Recebemos, obrigado!' : `Obrigado, ${primeiro}!`}
        </h1>
        <p className="text-corpo text-muted">
          Agora é com o nosso agente. Mande um oi no WhatsApp e conte o que o seu negócio vende —
          ele monta a estratégia com você ali mesmo, na conversa.
        </p>
      </div>
      {numeroDoAgente !== undefined ? (
        <a
          href={conversaCom(numeroDoAgente, 'Oi! Me cadastrei na FINC e quero saber mais.')}
          className="animacao-sobe inline-flex w-full max-w-sm items-center justify-center rounded-controle bg-signal-600 px-6 py-3 text-corpo font-medium text-paper transition-colors duration-(--movimento-rapido) ease-out hover:bg-signal-700 active:bg-signal-800 foco-visivel"
        >
          Falar com o agente agora
        </a>
      ) : (
        <p className="text-apoio text-muted">Em breve a gente fala com você pelo WhatsApp.</p>
      )}
    </main>
  );
}
