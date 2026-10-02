import { Documento } from '../Documento';

export const metadata = {
  title: 'Política de privacidade · Marketize',
  description:
    'Que dados a Marketize trata, por quê, por quanto tempo e como você pede para apagar.',
};

/**
 * Ancorada na LGPD e nos requisitos que o produto já assumiu: base legal por
 * finalidade (RNF-07), exclusão por anonimização preservando o histórico
 * financeiro exigido por lei (RNF-08) e retenção definida por tipo de dado
 * (RNF-09).
 *
 * A seção sobre os agentes de IA existe porque ela é a pergunta que este
 * produto levanta e um modelo genérico não teria: a pessoa quer saber se o que
 * ela escreveu sobre o próprio negócio vai treinar modelo de terceiro.
 */
export default function Privacidade() {
  return (
    <Documento
      titulo="Política de privacidade"
      atualizadoEm="22 de setembro de 2026"
      resumo="Que dados a gente trata, para quê, por quanto tempo, e como você pede para apagar."
    >
      <h2>1. Que dados tratamos</h2>
      <ul>
        <li>
          <span>
            <strong>Cadastro:</strong> nome, e-mail e telefone de quem cria a conta.
          </span>
        </li>
        <li>
          <span>
            <strong>Negócio:</strong> segmento, cidade, produtos, serviços, preços, site e redes — o
            que você cadastra em Meu negócio.
          </span>
        </li>
        <li>
          <span>
            <strong>Criativos:</strong> as fotos e os vídeos que você envia.
          </span>
        </li>
        <li>
          <span>
            <strong>Desempenho:</strong> métricas das suas campanhas, lidas das plataformas de
            anúncios.
          </span>
        </li>
        <li>
          <span>
            <strong>Financeiro:</strong> o histórico de fees cobrados e a memória de cálculo de cada
            um.
          </span>
        </li>
      </ul>

      <h2>2. Por que tratamos cada um</h2>
      <p>
        Registramos a base legal de cada finalidade separadamente, como a LGPD exige. Em resumo:
        dados de cadastro e do negócio existem para executar o contrato com você; dados financeiros
        existem também para cumprir obrigação legal de guarda fiscal; e o uso para melhorar o
        produto acontece só de forma agregada, sem identificar ninguém.
      </p>

      <h2>3. Seus dados não treinam modelo de terceiro</h2>
      <p>
        Esta é a pergunta que uma agência operada por IA precisa responder direto. O que você
        escreve sobre o seu negócio é enviado ao modelo apenas para gerar a sua estratégia e os seus
        anúncios, sob contrato que veda o uso desse conteúdo para treinamento. Não vendemos seus
        dados e não os cedemos para fins publicitários de terceiros.
      </p>

      <h2>4. Com quem compartilhamos</h2>
      <ul>
        <li>
          <span>
            <strong>Meta e Google:</strong> o necessário para criar e gerenciar os anúncios na sua
            própria conta.
          </span>
        </li>
        <li>
          <span>
            <strong>Provedor de modelo de IA:</strong> o contexto do seu negócio, para gerar
            estratégia e criativos.
          </span>
        </li>
        <li>
          <span>
            <strong>Provedor de pagamento:</strong> o necessário para cobrar o fee.
          </span>
        </li>
        <li>
          <span>
            <strong>Infraestrutura:</strong> os serviços que hospedam a plataforma e o banco de
            dados.
          </span>
        </li>
      </ul>
      <p>
        Nenhum deles recebe mais do que precisa para a própria função, e todos estão sob contrato de
        tratamento de dados.
      </p>

      <h2>5. Por quanto tempo guardamos</h2>
      <p>
        O prazo é definido por tipo de dado, não um prazo único para tudo. Dados de cadastro e do
        negócio ficam enquanto a conta existir. Criativos ficam enquanto você não apagar. Dados
        financeiros seguem o prazo de guarda fiscal exigido por lei, mesmo depois de a conta ser
        encerrada.
      </p>

      <h2>6. Seus direitos</h2>
      <p>
        Você pode pedir a qualquer momento para confirmar o que tratamos, acessar, corrigir, levar
        seus dados para outro lugar ou apagá-los. O pedido vai pelo botão de ajuda dentro do painel,
        e a resposta vem por escrito.
      </p>

      <h3>Sobre apagar</h3>
      <p>
        Ao pedir exclusão, apagamos ou anonimizamos seus dados pessoais. O histórico financeiro é
        anonimizado, e não apagado, porque a guarda dele é obrigação legal — na prática, o registro
        da cobrança continua existindo sem estar mais ligado a você.
      </p>

      <h2>7. Segurança</h2>
      <p>
        As credenciais de acesso às plataformas de anúncios são armazenadas cifradas. Todo acesso de
        alguém da nossa equipe a dados de um cliente fica registrado, com quem acessou e quando. O
        isolamento entre contas é imposto pelo próprio banco de dados, não apenas pelo código da
        aplicação.
      </p>

      <h2>8. Cookies</h2>
      <p>
        Usamos o necessário para manter você logado e para entender o uso da plataforma de forma
        agregada. Não usamos cookies para publicidade nem para rastrear você fora daqui.
      </p>

      <h2>9. Encarregado de dados</h2>
      <p>
        Pedidos relacionados a dados pessoais podem ser enviados pelo botão de ajuda dentro do
        painel ou pelo canal indicado no e-mail de boas-vindas.
      </p>
    </Documento>
  );
}
