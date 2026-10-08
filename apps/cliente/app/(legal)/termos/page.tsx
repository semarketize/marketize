import { Documento } from '../Documento';

export const metadata = {
  title: 'Termos de uso · Marketize',
  description: 'As regras da relação entre você e a Marketize.',
};

/**
 * Escrito a partir do que o produto faz, não de um modelo genérico.
 *
 * As três seções que mais importam — quem é dono da conta de anúncios, como o
 * taxa é calculada e o que os agentes podem fazer sozinhos — saem direto do
 * `PRD.md`, do ADR-0003 §8 e do envelope de autonomia do ADR-0006. São
 * justamente as que um modelo de internet erraria, e as que o cliente vai
 * conferir se desconfiar de alguma coisa.
 */
export default function Termos() {
  return (
    <Documento
      titulo="Termos de uso"
      atualizadoEm="8 de outubro de 2026"
      resumo="As regras da relação entre você e a Marketize: o que a gente faz, o que você continua controlando e quanto isso custa."
    >
      <h2>1. Quem somos e o que fazemos</h2>
      <p>
        A Marketize é uma agência de marketing operada por agentes de inteligência artificial.
        Cuidamos da estratégia, da criação e da gestão dos seus anúncios na Meta — Facebook e
        Instagram —, com supervisão de uma equipe humana. Outras plataformas entram depois do
        lançamento.
      </p>
      <p>
        <strong>O atendimento acontece no WhatsApp.</strong> É ali que você pede, aprova e
        acompanha. Este painel é apoio, alcançado por um link que o agente manda — você não precisa
        entrar nele para o serviço funcionar.
      </p>

      <h2>2. A conta de anúncios é sua</h2>
      <p>
        Este é o ponto mais importante destes termos. A conta de anúncios, o Business Manager e tudo
        que existe dentro deles são criados em seu nome e permanecem seus.
      </p>
      <ul>
        <li>
          <span>
            A Marketize nunca é dona da sua conta de anúncios e nunca intermedia a verba de mídia —
            você paga as plataformas diretamente, com o seu meio de pagamento.
          </span>
        </li>
        <li>
          <span>
            Você nos concede acesso por autorização oficial da plataforma, e pode revogá-lo a
            qualquer momento, pela própria plataforma ou aqui pelo painel.
          </span>
        </li>
        <li>
          <span>
            Revogar o acesso interrompe nosso trabalho, mas não apaga nada: campanhas, histórico e
            criativos continuam na sua conta.
          </span>
        </li>
      </ul>

      <h2>3. Quanto custa</h2>
      <p>
        Não há taxa de adesão, mensalidade mínima nem fidelidade. Cobramos uma{' '}
        <strong>taxa de gestão</strong> percentual sobre a verba que você decide investir, e o
        percentual aparece antes de você aprovar qualquer coisa.
      </p>
      <ul>
        <li>
          <span>
            <strong>A taxa é paga antes de a campanha subir</strong>, por PIX, e integralmente. Não
            há cobrança recorrente nem cartão guardado: cada campanha tem a sua.
          </span>
        </li>
        <li>
          <span>
            A verba que você declara vira <strong>teto gravado na plataforma de anúncios</strong>, e
            a gente lê esse teto de volta antes de subir. É isso que faz o valor ser verificado por
            API, e não aceito na nossa palavra nem na sua.
          </span>
        </li>
        <li>
          <span>
            O percentual é definido pelo <strong>total do mês</strong>, não por campanha. Se o
            acumulado do mês cruzar uma faixa melhor, ela vale para trás: a diferença do que você já
            pagou volta como verba sem taxa, válida por 90 dias. A faixa nunca piora dentro do mês.
          </span>
        </li>
        <li>
          <span>
            Verba sem taxa é usada <strong>antes</strong> de qualquer cobrança nova.
          </span>
        </li>
        <li>
          <span>
            A memória de cálculo de cada cobrança fica disponível no painel, em Configurações →
            Cobranças, e o agente a manda na conversa se você pedir.
          </span>
        </li>
        <li>
          <span>
            <strong>A verba de mídia não passa por nós.</strong> Você paga a plataforma de anúncios
            diretamente, com o seu meio de pagamento. O que você paga à Marketize é exclusivamente a
            taxa de gestão.
          </span>
        </li>
      </ul>

      <h2>4. O que os agentes decidem, e o que você decide</h2>
      <p>
        Nem toda ação precisa passar por uma pessoa, e nem toda ação pode ser automática. São três
        níveis, e a diferença entre eles é <strong>quem decide</strong> — não quem executa.
      </p>
      <ul>
        <li>
          <span>
            <strong>O agente decide sozinho</strong> dentro de um envelope que você vê e pode mudar:
            teto de verba por campanha, teto acumulado no mês, limite de quantas campanhas por
            semana e prazo máximo. Fora do envelope, não executa.
          </span>
        </li>
        <li>
          <span>
            <strong>Você decide e o agente executa na hora</strong>, sem esperar ninguém. Trocar a
            arte e mudar quem vê o anúncio são deste nível quando o pedido é seu — o seu pedido é a
            aprovação. Por iniciativa do agente, as duas continuam bloqueadas.
          </span>
        </li>
        <li>
          <span>
            <strong>O que sobra passa por uma pessoa</strong> da nossa equipe antes de acontecer.
          </span>
        </li>
      </ul>
      <p>
        Uma regra atravessa os três:{' '}
        <strong>o que você escreve nunca vira alteração direta.</strong> O agente te mostra o que
        vai mudar, com o valor atual ao lado, e só a sua confirmação executa. Ações desse nível
        podem ser desfeitas por uma janela de tempo — e quando a plataforma não aceitar reverter, a
        tela diz isso antes de você confirmar.
      </p>
      <p>
        Toda ação de agente fica registrada, inclusive as que ele decidiu não tomar e as que a
        política bloqueou.
      </p>

      <h2>5. O que esperamos de você</h2>
      <ul>
        <li>
          <span>
            Que as informações sobre o seu negócio sejam verdadeiras. Os agentes escrevem os
            anúncios a partir delas, e informação errada vira anúncio errado.
          </span>
        </li>
        <li>
          <span>
            Que você tenha direito de usar as imagens e os vídeos que enviar, e que eles não violem
            as políticas de publicidade da Meta.
          </span>
        </li>
        <li>
          <span>
            Que o produto ou serviço anunciado seja lícito. Não trabalhamos com o que as plataformas
            proíbem.
          </span>
        </li>
      </ul>

      <h2>6. O que não prometemos</h2>
      <p>
        Nenhuma agência pode garantir resultado de anúncio, e nós não garantimos. O que garantimos é
        método, transparência do que foi feito e o custo por resultado sempre visível para você
        julgar. O desempenho depende de fatores fora do nosso controle — concorrência, sazonalidade
        e as próprias plataformas.
      </p>

      <h2>7. Encerrar</h2>
      <p>
        Você pode encerrar quando quiser, sem multa e sem aviso prévio. Pausamos o que está no ar,
        emitimos a cobrança proporcional ao que já foi gasto e devolvemos o controle integral da
        conta. Seus criativos e seu histórico continuam com você.
      </p>

      <h2>8. Mudanças nestes termos</h2>
      <p>
        Se algo mudar de forma relevante, avisamos pelo painel e por e-mail antes de a mudança
        valer. Continuar usando a plataforma depois disso significa concordar com a nova versão.
      </p>

      <h2>9. Falar com a gente</h2>
      <p>
        Qualquer dúvida sobre estes termos pode ser enviada pelo botão de ajuda dentro do painel — a
        resposta vem por escrito e fica guardada junto do pedido.
      </p>
    </Documento>
  );
}
