import { Documento } from '../Documento';

export const metadata = {
  title: 'Política de privacidade · Marketize',
  description:
    'Que dados a Marketize trata, com qual base legal, por quanto tempo e como você pede para apagar.',
};

/**
 * Ancorada na LGPD e no que o produto de fato faz.
 *
 * **O que mudou nesta revisão, e por quê.** A versão anterior dizia, na seção
 * 2, que "registramos a base legal de cada finalidade separadamente, como a
 * LGPD exige" — e então não registrava: dava um resumo de três linhas. Era a
 * afirmação mais arriscada do documento, porque descrevia uma conformidade que
 * o próprio texto não cumpria.
 *
 * Quatro vãos fechados aqui, e cada um existia porque o produto andou e o
 * documento não:
 *
 *   1. **Base legal por finalidade, uma por uma** (RNF-07). Agora é a §2, com
 *      o artigo de cada uma.
 *   2. **As publicações do Instagram** (ADR-0012, Risco 4). Ler o conteúdo
 *      orgânico do cliente é tratamento novo, e o documento não tinha uma
 *      palavra sobre isso — era a pendência aberta no `CLAUDE.md`. Ganhou
 *      seção própria porque a base legal dela é a única que é consentimento, e
 *      consentimento misturado no meio de uma lista não é informado.
 *   3. **Decisão automatizada e o direito de revisão** (LGPD art. 20). O
 *      produto é um agente que decide dentro de um envelope (ADR-0006,
 *      ADR-0010). Um documento de privacidade que não menciona isso descreve
 *      outro produto.
 *   4. **Transferência internacional** (art. 33). Meta, o provedor de modelo e
 *      a infraestrutura estão fora do Brasil, e o texto antigo listava os três
 *      sem dizer que o dado atravessa fronteira.
 *
 * Também entraram na §1 três dados que o produto já coleta e o documento não
 * citava: **CPF ou CNPJ** (ADR-0014 o tornou obrigatório), **o telefone e o
 * conteúdo da conversa no WhatsApp** (ADR-0013 moveu o produto para lá) e os
 * **códigos de entrada** (ADR-0015).
 *
 * **O que o advogado precisa confirmar**, e esta lista é o entregável desta
 * revisão tanto quanto o texto:
 *
 *   - se a base legal da leitura do Instagram é consentimento (art. 7º, I),
 *     como escrito aqui, ou execução de contrato (art. 7º, V) — a escolha muda
 *     a tela de `/ativar/conectar`, porque consentimento tem de ser colhido em
 *     destaque e ser revogável sem custo;
 *   - o fundamento da transferência internacional para cada destino (art. 33)
 *     — aqui está escrito "cláusulas contratuais", que é o caminho usual e
 *     precisa casar com o contrato que de fato assinamos com cada um;
 *   - o prazo de guarda fiscal aplicável ao nosso enquadramento (a §8 diz
 *     cinco anos, que é o usual, não uma conclusão nossa);
 *   - se o legítimo interesse invocado na auditoria e na segurança exige
 *     avaliação de impacto registrada (art. 10, §3);
 *   - a redação do direito de revisão de decisão automatizada (art. 20, §1),
 *     que pede informação clara sobre os critérios.
 */
export default function Privacidade() {
  return (
    <Documento
      titulo="Política de privacidade"
      atualizadoEm="13 de outubro de 2026"
      resumo="Que dados a gente trata, com qual base legal, por quanto tempo, e como você pede para apagar."
    >
      <h2>1. Que dados tratamos</h2>
      <ul>
        <li>
          <span>
            <strong>Cadastro:</strong> nome, e-mail, telefone e CPF — ou CNPJ, se você preferir
            cadastrar a empresa.
          </span>
        </li>
        <li>
          <span>
            <strong>Conversa no WhatsApp:</strong> seu número, o nome do seu perfil e o conteúdo das
            mensagens trocadas com o agente. O atendimento acontece ali, então a conversa é o
            registro do serviço.
          </span>
        </li>
        <li>
          <span>
            <strong>Negócio:</strong> segmento, cidade, produtos, serviços, preços, site e redes — o
            que você conta sobre o seu negócio.
          </span>
        </li>
        <li>
          <span>
            <strong>Criativos:</strong> as fotos e os vídeos que você envia, pelo portal ou pela
            conversa.
          </span>
        </li>
        <li>
          <span>
            <strong>Publicações do seu Instagram:</strong> só se você conectar a conta. Tem seção
            própria, a §3.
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
            <strong>Financeiro:</strong> o histórico de taxas cobradas e a memória de cálculo de
            cada uma.
          </span>
        </li>
        <li>
          <span>
            <strong>Acesso:</strong> os links e códigos de entrada que mandamos para você, e o
            registro de quando foram usados. Guardamos o resumo criptográfico do código, nunca o
            código.
          </span>
        </li>
      </ul>

      <h2>2. Por que tratamos cada um, e com qual base legal</h2>
      <p>
        A LGPD exige uma base legal por finalidade, não uma para o serviço todo. Abaixo está cada
        uma, com o artigo que a sustenta.
      </p>
      <ul>
        <li>
          <span>
            <strong>Criar e manter sua conta</strong> — cadastro, telefone, dados do negócio.
            Execução do contrato com você (art. 7º, V). Sem esses dados não há serviço a prestar.
          </span>
        </li>
        <li>
          <span>
            <strong>Atender você pelo WhatsApp</strong> — número, nome do perfil e mensagens.
            Execução do contrato (art. 7º, V). O canal é o produto: é por ali que você pede e a
            gente responde.
          </span>
        </li>
        <li>
          <span>
            <strong>Criar sua estratégia e seus anúncios</strong> — dados do negócio e criativos.
            Execução do contrato (art. 7º, V).
          </span>
        </li>
        <li>
          <span>
            <strong>Subir e acompanhar campanhas</strong> — dados do negócio, criativos e
            desempenho. Execução do contrato (art. 7º, V).
          </span>
        </li>
        <li>
          <span>
            <strong>Cobrar a taxa de gestão</strong> — nome, e-mail, CPF ou CNPJ e o valor. Execução
            do contrato (art. 7º, V) e, para a guarda do registro, cumprimento de obrigação legal
            (art. 7º, II). O CPF é exigido pelo nosso provedor de pagamento para emitir a cobrança.
          </span>
        </li>
        <li>
          <span>
            <strong>Entrar no portal</strong> — telefone, links e códigos. Execução do contrato
            (art. 7º, V).
          </span>
        </li>
        <li>
          <span>
            <strong>Proteger a sua conta</strong> — registro de tentativas de entrada e de códigos
            usados. Legítimo interesse (art. 7º, IX), e o interesse é impedir que alguém entre na
            sua conta tentando códigos em sequência.
          </span>
        </li>
        <li>
          <span>
            <strong>Registrar quem da nossa equipe acessou seus dados</strong> — identificação de
            quem acessou, o que acessou e quando. Legítimo interesse (art. 7º, IX) e cumprimento de
            obrigação legal (art. 7º, II). Esse registro existe a seu favor: é o que permite auditar
            um acesso indevido.
          </span>
        </li>
        <li>
          <span>
            <strong>Melhorar o produto</strong> — somente de forma agregada e anonimizada, sem
            identificar você. Dado anonimizado deixa de ser dado pessoal (art. 12).
          </span>
        </li>
      </ul>

      <h2>3. As publicações do seu Instagram</h2>
      <p>
        Isto só acontece se você conectar sua conta do Instagram, e vale separar porque é a única
        finalidade aqui cuja base legal é o seu consentimento (art. 7º, I) — não a execução do
        contrato.
      </p>
      <ul>
        <li>
          <span>
            <strong>O que lemos:</strong> a lista das suas publicações — imagem, legenda, data e o
            endereço público de cada uma. Não lemos mensagens diretas, seguidores nem comentários.
          </span>
        </li>
        <li>
          <span>
            <strong>Para quê:</strong> para você poder escolher uma publicação que já existe e
            transformá-la em anúncio, sem reenviar a imagem — e assim o anúncio herda as curtidas e
            os comentários que o post já tem.
          </span>
        </li>
        <li>
          <span>
            <strong>Por quanto tempo:</strong> a lista é consultada no momento em que você abre a
            galeria e não é copiada para os nossos servidores. O que guardamos, quando você escolhe
            uma publicação, é a referência dela — o identificador — para o anúncio poder apontar
            para o post.
          </span>
        </li>
        <li>
          <span>
            <strong>Como você revoga:</strong> desconectando a conta, nas configurações do painel ou
            direto no Instagram. A revogação vale para a frente e não tem custo; os anúncios que já
            usavam publicações suas param de poder ser recriados a partir delas.
          </span>
        </li>
      </ul>

      <h2>4. Decisões tomadas por agentes de IA</h2>
      <p>
        A Marketize é operada por agentes de inteligência artificial, e parte das decisões sobre as
        suas campanhas é tomada por eles. A LGPD te dá o direito de pedir revisão de decisão
        automatizada que afete seus interesses (art. 20), e aqui isso é concreto:
      </p>
      <ul>
        <li>
          <span>
            <strong>O que o agente decide sozinho</strong> fica dentro de um limite que você
            conhece: há teto de verba por campanha, teto acumulado no mês, limite de quantas
            campanhas por semana e prazo máximo. Trocar o público ou a arte por iniciativa dele
            nunca é automático.
          </span>
        </li>
        <li>
          <span>
            <strong>O que você pede, o agente executa</strong> — mas pedido escrito nunca vira
            alteração direta: ele te mostra o que vai mudar, com o valor atual ao lado, e só a sua
            confirmação executa.
          </span>
        </li>
        <li>
          <span>
            <strong>O que sobra passa por uma pessoa</strong> da nossa equipe antes de acontecer.
          </span>
        </li>
        <li>
          <span>
            <strong>Para pedir revisão</strong> de qualquer decisão automatizada, fale com o agente
            ou use o botão de ajuda no painel. A resposta explica o critério que levou àquela
            decisão e é dada por uma pessoa.
          </span>
        </li>
      </ul>

      <h2>5. Seus dados não treinam modelo de terceiro</h2>
      <p>
        Esta é a pergunta que uma agência operada por IA precisa responder direto. O que você
        escreve sobre o seu negócio é enviado ao modelo apenas para gerar a sua estratégia e os seus
        anúncios, sob contrato que veda o uso desse conteúdo para treinamento. Não vendemos seus
        dados e não os cedemos para fins publicitários de terceiros.
      </p>

      <h2>6. Com quem compartilhamos</h2>
      <ul>
        <li>
          <span>
            <strong>Meta Platforms (Facebook, Instagram e WhatsApp):</strong> o necessário para
            criar e gerenciar os anúncios na sua própria conta, e para entregar as mensagens do
            WhatsApp.
          </span>
        </li>
        <li>
          <span>
            <strong>
              OpenRouter, e o fornecedor do modelo de IA que ele aciona (hoje, a Anthropic):
            </strong>{' '}
            a conversa e o contexto do seu negócio, para responder, gerar a estratégia e montar as
            campanhas. Cada chamada pede um fornecedor que não guarda o conteúdo.
          </span>
        </li>
        <li>
          <span>
            <strong>Asaas:</strong> nome, e-mail, telefone, CPF ou CNPJ e o valor, para emitir a
            cobrança da taxa de gestão.
          </span>
        </li>
        <li>
          <span>
            <strong>Supabase e Hostinger:</strong> o banco de dados e os arquivos que você envia
            (Supabase), e a hospedagem da plataforma (Hostinger).
          </span>
        </li>
      </ul>
      <p>
        Nenhum deles recebe mais do que precisa para a própria função, e todos estão sob contrato de
        tratamento de dados. Nenhum deles recebe seus dados para usar por conta própria.
      </p>

      <h2>7. Seus dados saem do Brasil</h2>
      <p>
        Parte dos serviços acima opera fora do país, então seus dados atravessam fronteira — e a
        LGPD exige que a gente diga isso e com qual fundamento (art. 33). A transferência acontece
        para a Meta, para o provedor de modelo de IA e para a infraestrutura que hospeda a
        plataforma, e é feita com base nas cláusulas contratuais de proteção de dados firmadas com
        cada um. O provedor de pagamento é brasileiro e o banco de dados fica em região da América
        do Sul.
      </p>

      <h2>8. Por quanto tempo guardamos</h2>
      <p>O prazo é por tipo de dado, não um prazo único para tudo:</p>
      <ul>
        <li>
          <span>
            <strong>Cadastro e dados do negócio:</strong> enquanto a conta existir.
          </span>
        </li>
        <li>
          <span>
            <strong>Conversa no WhatsApp:</strong> enquanto a conta existir, porque é o registro do
            que foi pedido e do que foi feito.
          </span>
        </li>
        <li>
          <span>
            <strong>Criativos:</strong> enquanto você não apagar.
          </span>
        </li>
        <li>
          <span>
            <strong>Desempenho das campanhas:</strong> enquanto a conta existir.
          </span>
        </li>
        <li>
          <span>
            <strong>Financeiro:</strong> cinco anos após a cobrança, por obrigação de guarda fiscal,
            mesmo que a conta seja encerrada antes.
          </span>
        </li>
        <li>
          <span>
            <strong>Links e códigos de entrada:</strong> quinze minutos de validade, e o registro é
            apagado depois de vencido.
          </span>
        </li>
        <li>
          <span>
            <strong>Registro de acesso da nossa equipe:</strong> cinco anos, porque auditoria que se
            apaga não serve de auditoria.
          </span>
        </li>
      </ul>

      <h2>9. Seus direitos</h2>
      <p>
        Você pode pedir a qualquer momento para confirmar o que tratamos, acessar, corrigir, levar
        seus dados para outro lugar, revogar um consentimento, saber com quem compartilhamos, ou
        apagar. Também pode pedir revisão de decisão automatizada, como está na §4. O pedido vai
        pelo agente no WhatsApp ou pelo botão de ajuda no painel, e a resposta vem por escrito.
      </p>

      <h3>Sobre apagar</h3>
      <p>
        Ao pedir exclusão, apagamos ou anonimizamos seus dados pessoais. O histórico financeiro é
        anonimizado, e não apagado, porque a guarda dele é obrigação legal — na prática, o registro
        da cobrança continua existindo sem estar mais ligado a você.
      </p>

      <h2>10. Segurança</h2>
      <p>
        As credenciais de acesso às plataformas de anúncios são armazenadas cifradas, e as senhas da
        nossa equipe nunca são guardadas em texto legível. Todo acesso de alguém da nossa equipe a
        dados de um cliente fica registrado, com quem acessou e quando. O isolamento entre contas é
        imposto pelo próprio banco de dados, não apenas pelo código da aplicação — uma falha no
        código resulta em acesso negado, não em acesso a outra conta.
      </p>

      <h2>11. Cookies</h2>
      <p>
        Usamos o necessário para manter você logado e para entender o uso da plataforma de forma
        agregada. Não usamos cookies para publicidade nem para rastrear você fora daqui.
      </p>

      <h2>12. Encarregado de dados</h2>
      <p>
        Pedidos relacionados a dados pessoais podem ser enviados pelo botão de ajuda dentro do
        painel, pelo agente no WhatsApp, ou pelo canal indicado no e-mail de boas-vindas. Se a
        resposta não resolver, você pode reclamar à Autoridade Nacional de Proteção de Dados.
      </p>
    </Documento>
  );
}
