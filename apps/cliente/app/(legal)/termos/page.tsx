import { Documento } from '../Documento';

export const metadata = {
  title: 'Termos de uso · Marketize',
  description: 'As regras da relação entre você e a Marketize.',
};

/**
 * Escrito a partir do que o produto faz, não de um modelo genérico.
 *
 * As três seções que mais importam — quem é dono da conta de anúncios, como o
 * fee é calculado e o que os agentes podem fazer sozinhos — saem direto do
 * `PRD.md`, do ADR-0003 §8 e do envelope de autonomia do ADR-0006. São
 * justamente as que um modelo de internet erraria, e as que o cliente vai
 * conferir se desconfiar de alguma coisa.
 */
export default function Termos() {
  return (
    <Documento
      titulo="Termos de uso"
      atualizadoEm="22 de setembro de 2026"
      resumo="As regras da relação entre você e a Marketize: o que a gente faz, o que você continua controlando e quanto isso custa."
    >
      <h2>1. Quem somos e o que fazemos</h2>
      <p>
        A Marketize é uma agência de marketing operada por agentes de inteligência artificial.
        Cuidamos da estratégia, da criação e da gestão dos seus anúncios em Meta e Google, com
        supervisão de uma equipe humana.
      </p>

      <h2>2. A conta de anúncios é sua</h2>
      <p>
        Este é o ponto mais importante destes termos. A conta de anúncios, o Business Manager e
        tudo que existe dentro deles são criados em seu nome e permanecem seus.
      </p>
      <ul>
        <li>
          <span>
            A Marketize nunca é dona da sua conta de anúncios e nunca intermedia a verba de mídia
            — você paga as plataformas diretamente, com o seu meio de pagamento.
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
        Não há taxa de adesão, mensalidade mínima nem fidelidade. Cobramos um fee percentual sobre
        o seu investimento em mídia, e o percentual é apresentado no plano de mídia antes de você
        aprovar qualquer coisa.
      </p>
      <ul>
        <li>
          <span>
            O fee é sempre calculado a partir de valores verificados na plataforma de anúncios,
            nunca de valor informado por você ou estimado por nós.
          </span>
        </li>
        <li>
          <span>
            A memória de cálculo de cada cobrança fica disponível no painel, em Configurações →
            Cobranças.
          </span>
        </li>
        <li>
          <span>
            A verba de mídia não passa por nós. O que você paga à Marketize é exclusivamente o
            fee.
          </span>
        </li>
      </ul>

      <h2>4. O que os agentes podem fazer sozinhos</h2>
      <p>
        Parte do trabalho é executada automaticamente, dentro de limites que você define e pode
        mudar quando quiser. Fora desses limites, nada acontece sem sua aprovação.
      </p>
      <ul>
        <li>
          <span>
            Trocar o criativo de um anúncio e mudar quem vê o anúncio <strong>sempre</strong>{' '}
            dependem de aprovação sua.
          </span>
        </li>
        <li>
          <span>
            A criação automática de campanha respeita um teto por campanha, um teto acumulado no
            mês, um limite de frequência e um prazo máximo — todos visíveis e ajustáveis no painel.
          </span>
        </li>
        <li>
          <span>
            Toda ação de agente fica registrada, inclusive as que ele decidiu não tomar e as que a
            política bloqueou.
          </span>
        </li>
      </ul>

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
            Que você tenha direito de usar as imagens e os vídeos que enviar, e que eles não
            violem as políticas de publicidade de Meta e Google.
          </span>
        </li>
        <li>
          <span>
            Que o produto ou serviço anunciado seja lícito. Não trabalhamos com o que as
            plataformas proíbem.
          </span>
        </li>
      </ul>

      <h2>6. O que não prometemos</h2>
      <p>
        Nenhuma agência pode garantir resultado de anúncio, e nós não garantimos. O que garantimos
        é método, transparência do que foi feito e o custo por resultado sempre visível para você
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
        Qualquer dúvida sobre estes termos pode ser enviada pelo botão de ajuda dentro do painel —
        a resposta vem por escrito e fica guardada junto do pedido.
      </p>
    </Documento>
  );
}
