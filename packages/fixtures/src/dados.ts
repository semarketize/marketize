import { imagemFicticia } from './imagem-ficticia';
import type {
  Campanha,
  CicloDeInvestimento,
  Conta,
  Criativo,
  EntradaDeAtividade,
  EntradaDeAuditoria,
  Marca,
  MetricasDoPeriodo,
  Notificacao,
  ObjetivoDeCampanha,
  Oferta,
  Operador,
  Perfil,
  PeriodoDeRelatorio,
  PostDoInstagram,
  Projeto,
  Solicitacao,
  VerbaSemTaxa,
} from './tipos';

/**
 * Negócios fictícios do público real do PRD §4 — restaurante, clínica, loja,
 * barbearia. Nada de "Acme" nem de e-commerce: o produto foi desenhado para
 * quem tem endereço físico, e uma tela povoada de nomes genéricos esconde
 * justamente os problemas de tamanho de texto e de vocabulário que este
 * público traz.
 *
 * As contas cobrem estados diferentes de propósito (§1): a tela do gestor
 * precisa mostrar a fila em pontos distintos da jornada, não cinco contas
 * iguais.
 */
export const CONTAS: Conta[] = [
  {
    id: 'padaria-souza',
    nome: 'Padaria Souza',
    segmento: 'Padaria e confeitaria',
    cidade: 'Belo Horizonte, MG',
    estado: 'ativa',
    verbaMensal: 'R$ 1.700,00',
    feeAplicado: 'R$ 510,00',
    faixaDeFee: '30% sobre R$ 1.700,00',
    desde: '12/03/2026',
  },
  {
    id: 'clinica-bom-sorriso',
    nome: 'Clínica Bom Sorriso',
    segmento: 'Odontologia',
    cidade: 'Campinas, SP',
    estado: 'aguardando_pagamento_fee',
    verbaMensal: 'R$ 4.500,00',
    feeAplicado: 'R$ 900,00',
    faixaDeFee: '20% sobre R$ 4.500,00',
    desde: '02/08/2026',
  },
  {
    id: 'barbearia-vintage',
    nome: 'Barbearia Vintage',
    segmento: 'Barbearia',
    cidade: 'Porto Alegre, RS',
    estado: 'plano_midia_pronto',
    verbaMensal: 'R$ 850,00',
    feeAplicado: 'R$ 255,00',
    faixaDeFee: '30% sobre R$ 850,00',
    desde: '28/08/2026',
  },
  {
    id: 'restaurante-maré',
    nome: 'Restaurante Maré',
    segmento: 'Restaurante',
    cidade: 'Florianópolis, SC',
    estado: 'contexto_parcial',
    verbaMensal: '—',
    feeAplicado: '—',
    faixaDeFee: 'Ainda não calculado',
    desde: '05/09/2026',
  },
  {
    id: 'pet-shop-zoo',
    nome: 'Pet Shop Zoo',
    segmento: 'Pet shop',
    cidade: 'Recife, PE',
    estado: 'ativa',
    verbaMensal: 'R$ 1.200,00',
    feeAplicado: 'R$ 360,00',
    faixaDeFee: '30% sobre R$ 1.200,00',
    desde: '19/05/2026',
  },
];

export const CONTA_DEMO = CONTAS[0] as Conta;

export const CAMPANHAS: Campanha[] = [
  {
    id: 'c1',
    contaId: 'padaria-souza',
    nome: 'Pão na chapa — bairro Savassi',
    plataforma: 'Meta',
    estado: 'ativa',
    criadaPorAgente: false,
    verba: 'R$ 800,00',
    gasto: 'R$ 612,40',
    resultados: 148,
    custoPorResultado: 'R$ 4,14',
    variacao: { valor: '12%', sentido: 'desceu', leitura: 'boa' },
    criativo: imagemFicticia('Pão na chapa'),
  },
  {
    id: 'c2',
    contaId: 'padaria-souza',
    nome: 'Encomenda de bolo — datas comemorativas',
    plataforma: 'Meta',
    estado: 'ativa',
    criadaPorAgente: true,
    verba: 'R$ 400,00',
    gasto: 'R$ 118,90',
    resultados: 23,
    custoPorResultado: 'R$ 5,17',
    variacao: { valor: '8%', sentido: 'subiu', leitura: 'ruim' },
    criativo: imagemFicticia('Bolo de aniversário'),
  },
  {
    id: 'c3',
    contaId: 'padaria-souza',
    nome: 'Café da manhã executivo',
    plataforma: 'Google',
    estado: 'pausada',
    criadaPorAgente: false,
    verba: 'R$ 500,00',
    gasto: 'R$ 500,00',
    resultados: 61,
    custoPorResultado: 'R$ 8,20',
    criativo: imagemFicticia('Café executivo'),
  },
  {
    id: 'c4',
    contaId: 'padaria-souza',
    nome: 'Salgados para festa',
    plataforma: 'Meta',
    estado: 'em_revisao',
    criadaPorAgente: true,
    verba: 'R$ 300,00',
    gasto: 'R$ 0,00',
    resultados: 0,
    custoPorResultado: '—',
    criativo: imagemFicticia('Salgados'),
  },
];

/**
 * fluxo-e-navegacao.md §11 e RF-43 — o que chega por fora e leva de volta ao
 * objeto. Mistura lida e não lida de propósito: é o caso comum, e o painel
 * precisa diferenciar os dois por mais do que cor (§4, WCAG 1.4.1).
 *
 * As três origens estão representadas porque cada uma se lê diferente: `equipe`
 * é gente escrevendo pelo painel gestor e abre conversa; `agente` leva
 * atribuição de IA (§4); `sistema` só informa. A mensagem da equipe é longa de
 * propósito — é o caso que motivou existir uma leitura separada do resumo.
 */
export const NOTIFICACOES: Notificacao[] = [
  {
    id: 'n1',
    titulo: 'Recebemos suas fotos novas da vitrine',
    resumo: 'Duas servem para anúncio; a terceira está escura demais.',
    mensagem:
      'Olhamos as três fotos que você subiu ontem.\n\nAs duas da vitrine com o pão saindo do forno ficaram ótimas — já estão aprovadas e entram na campanha de Pão na chapa ainda hoje. A terceira, a do balcão de bolos, está escura demais para anúncio: o Instagram comprime a imagem e ela fica pior ainda no feed.\n\nSe der, tira outra do balcão de manhã, com a luz da rua entrando. Não precisa de equipamento nenhum, o celular resolve. Qualquer dúvida é só responder por aqui.',
    quando: 'há 20min',
    lida: false,
    origem: 'equipe',
  },
  {
    id: 'n2',
    titulo: 'Verba de Pão na chapa ajustada',
    resumo: 'De R$ 26,00 para R$ 32,00 por dia, dentro da política.',
    mensagem:
      'Subi a verba diária de "Pão na chapa — bairro Savassi" de R$ 26,00 para R$ 32,00.\n\nO motivo: nos últimos sete dias o custo por resultado ficou 12% abaixo da meta, e a campanha gastava toda a verba antes das 18h — ou seja, deixava de aparecer justamente no fim da tarde, que é quando o seu público procura padaria.\n\nO ajuste cabe no envelope de autonomia e não muda o seu fee: a verba do mês continua a mesma, só distribuída melhor ao longo do dia.',
    quando: 'há 2h',
    lida: false,
    origem: 'agente',
    agente: 'Gestor de Mídia',
    destino: { href: '/campanhas/c1', rotulo: 'Ver a campanha' },
  },
  {
    id: 'n3',
    titulo: 'Cobrança do fee de setembro disponível',
    resumo: 'R$ 400,00 — 20% sobre R$ 2.000,00 de verba.',
    mensagem:
      'A cobrança do fee de setembro está disponível: R$ 400,00, que é 20% sobre os R$ 2.000,00 de verba do mês.\n\nA memória de cálculo completa fica na página de cobranças, com o valor verificado direto na conta de anúncios.',
    quando: 'ontem',
    lida: true,
    origem: 'sistema',
    destino: { href: '/negocio/cobrancas', rotulo: 'Ver a cobrança' },
  },
];

export const SOLICITACOES: Solicitacao[] = [
  {
    id: 's1',
    contaId: 'padaria-souza',
    tipo: 'Ajuste de verba',
    descricao: 'Quero aumentar a verba da campanha de pão na chapa para R$ 1.000 no mês.',
    estado: 'aprovado',
    abertaEm: '02/09/2026',
    idadeEmHoras: 192,
    devolutiva:
      'Resolvido pelo agente, sem passar pela equipe: você confirmou a mudança e ela valeu na hora.',
    automatica: true,
  },
  /*
    As pendentes são **exceção**, não pedido comum — ADR-0010 §7.

    Antes eram "troca de criativo" e "pausar campanha", que agora executam sem
    operador nenhum. Deixá-las aqui faria a tela de supervisão contradizer a
    política que ela existe para supervisionar: o operador veria na fila
    justamente o que o produto promete resolver sozinho.

    O que sobrou são os casos que nenhum agente fecha: a plataforma recusou, e
    o pedido não mapeia para ação nenhuma.
  */
  {
    id: 's2',
    contaId: 'pet-shop-zoo',
    tipo: 'Erro na plataforma',
    descricao:
      'A Meta recusou a criação da campanha: a conta de anúncios não concluiu a verificação de negócio. O agente tentou duas vezes e parou.',
    estado: 'pendente',
    abertaEm: '09/09/2026',
    idadeEmHoras: 26,
    automatica: true,
  },
  {
    id: 's3',
    contaId: 'clinica-bom-sorriso',
    tipo: 'Outra coisa',
    descricao: 'A nota fiscal de setembro veio com o CNPJ da outra unidade. Dá para reemitir?',
    estado: 'pendente',
    abertaEm: '10/09/2026',
    idadeEmHoras: 4,
    automatica: false,
  },
  {
    id: 's4',
    contaId: 'barbearia-vintage',
    tipo: 'Alterar público',
    descricao: 'Os anúncios estão chegando em gente de outra cidade.',
    estado: 'rejeitado',
    abertaEm: '28/08/2026',
    idadeEmHoras: 320,
    devolutiva:
      'O raio já estava em 5 km. O problema era o endereço cadastrado, que corrigimos junto com você por telefone.',
    automatica: false,
  },
];

/**
 * Projetos — fluxo-e-navegacao.md §5.1 (revisão de 17/09/2026).
 *
 * Os quatro cobrem combinações diferentes de propósito, porque é isso que
 * distingue projeto de campanha:
 *
 *   - "Pão na chapa" tem criativos, anúncio e posts: o caso completo.
 *   - "Bolo por encomenda" nasceu de uma campanha criada pelo agente.
 *   - "Festa junina" **não tem anúncio nenhum** — só criativo e post. É o que
 *     prova que a biblioteca não é a lista de campanhas com outro nome.
 *   - "Café da manhã" está concluído com a campanha já encerrada.
 */
export const PROJETOS: Projeto[] = [
  {
    id: 'p1',
    nome: 'Pão na chapa pela manhã',
    objetivo: 'Encher a padaria entre 7h e 10h, que é quando sobra fôrma vazia.',
    estado: 'no_ar',
    criadoEm: '02/09/2026',
    capa: imagemFicticia('Pão na chapa'),
    criativos: ['k1', 'k2'],
    campanhas: ['c1'],
    posts: 4,
  },
  {
    id: 'p2',
    nome: 'Bolo por encomenda',
    objetivo: 'Pegar encomenda de aniversário e data comemorativa com antecedência.',
    estado: 'no_ar',
    criadoEm: '05/09/2026',
    capa: imagemFicticia('Bolo de aniversário'),
    criativos: ['k3'],
    campanhas: ['c2'],
    posts: 2,
  },
  {
    id: 'p3',
    nome: 'Festa junina do bairro',
    objetivo: 'Aparecer na busca por quentão e bolo de fubá na época, sem gastar verba.',
    estado: 'em_producao',
    criadoEm: '11/09/2026',
    capa: imagemFicticia('Festa junina'),
    criativos: ['k4', 'k5'],
    campanhas: [],
    posts: 6,
  },
  {
    id: 'p4',
    nome: 'Café da manhã executivo',
    objetivo: 'Vender combo de café e pão de queijo para escritório da região.',
    estado: 'concluido',
    criadoEm: '14/08/2026',
    capa: imagemFicticia('Café executivo'),
    criativos: ['k6'],
    campanhas: ['c3'],
    posts: 0,
  },
];

export const CRIATIVOS: Criativo[] = [
  {
    id: 'k1',
    contaId: 'padaria-souza',
    nome: 'Vitrine de manhã',
    formato: 'quadrado',
    aprovado: true,
    imagem: imagemFicticia('Vitrine de manhã'),
  },
  {
    id: 'k2',
    contaId: 'padaria-souza',
    nome: 'Pão saindo do forno',
    formato: 'retrato',
    aprovado: true,
    imagem: imagemFicticia('Pão no forno', 800, 1000),
  },
  {
    id: 'k3',
    contaId: 'padaria-souza',
    nome: 'Bolo de cenoura',
    formato: 'quadrado',
    aprovado: true,
    imagem: imagemFicticia('Bolo de cenoura'),
  },
  {
    id: 'k4',
    contaId: 'padaria-souza',
    nome: 'Fachada à noite',
    formato: 'paisagem',
    aprovado: false,
    imagem: imagemFicticia('Fachada à noite', 1280, 720),
  },
  {
    id: 'k5',
    contaId: 'padaria-souza',
    nome: 'Equipe da manhã',
    formato: 'quadrado',
    aprovado: false,
    imagem: imagemFicticia('Equipe da manhã'),
  },
  {
    id: 'k6',
    contaId: 'padaria-souza',
    nome: 'Café e pão de queijo',
    formato: 'retrato',
    aprovado: true,
    imagem: imagemFicticia('Café e pão de queijo', 800, 1000),
  },
];

export const ATIVIDADE: EntradaDeAtividade[] = [
  {
    id: 'a1',
    contaId: 'padaria-souza',
    agente: 'Gestor de Mídia',
    acao: 'Ajustar verba',
    detalhe:
      'Verba diária de "Pão na chapa" de R$ 26,00 para R$ 32,00. Custo por resultado 12% abaixo da meta.',
    quando: 'há 2 horas',
    desfecho: 'executada',
  },
  {
    id: 'a2',
    contaId: 'padaria-souza',
    agente: 'Gestor de Mídia',
    acao: 'Criar campanha',
    detalhe:
      'Campanha "Salgados para festa" criada com R$ 300,00, prazo de 14 dias. Dentro do envelope de 20% da verba.',
    quando: 'há 6 horas',
    desfecho: 'aguardando',
  },
  {
    id: 'a3',
    contaId: 'padaria-souza',
    agente: 'Gestor de Mídia',
    acao: 'Trocar criativo',
    detalhe:
      'Sugestão de trocar o criativo de "Café da manhã executivo". Por iniciativa do agente a ação não executa sozinha — virou sugestão para o cliente aplicar.',
    quando: 'ontem',
    desfecho: 'bloqueada',
  },
  {
    id: 'a4',
    contaId: 'padaria-souza',
    agente: 'Estrategista',
    acao: 'Gerar plano de mídia',
    detalhe:
      'Plano de R$ 1.200,00 distribuído em duas campanhas, com taxa de gestão de R$ 360,00 na faixa de 30%.',
    quando: 'há 3 dias',
    desfecho: 'executada',
  },

  /*
    Outras contas entram aqui porque a `/` do gestor virou **supervisão**
    (ADR-0010 §7): ela mostra o que os agentes estão fazendo na carteira
    inteira. Com atividade de uma conta só, a tela não exercita a pergunta que
    o operador faz ali — "está tudo normal?" — nem mostra como ela se lê com
    volume.
  */
  {
    id: 'a5',
    contaId: 'clinica-bom-sorriso',
    agente: 'Gestor de Mídia',
    acao: 'Trocar criativo',
    detalhe:
      'A cliente pediu pelo suporte e confirmou a troca. Arte "Clareamento — antes e depois" no lugar de "Fachada da clínica".',
    quando: 'há 40 minutos',
    desfecho: 'executada',
  },
  {
    id: 'a6',
    contaId: 'barbearia-vintage',
    agente: 'Gestor de Mídia',
    acao: 'Alterar público',
    detalhe:
      'O cliente pediu pelo suporte e confirmou. De 18–45 anos para homens de 20–40, mesmo raio de 2 km.',
    quando: 'há 1 hora',
    desfecho: 'executada',
  },
  {
    id: 'a7',
    contaId: 'pet-shop-zoo',
    agente: 'Gestor de Mídia',
    acao: 'Criar campanha',
    detalhe:
      'A API da Meta recusou: a conta de anúncios ainda não concluiu a verificação de negócio.',
    quando: 'há 3 horas',
    desfecho: 'bloqueada',
  },
];

export const AUDITORIA: EntradaDeAuditoria[] = [
  {
    id: 'd1',
    operador: 'ana.ribeiro@semarketize.com',
    acao: 'Leu dados da conta',
    alvo: 'Padaria Souza',
    quando: '10/09/2026 14:22',
    contaId: 'padaria-souza',
  },
  {
    id: 'd2',
    operador: 'ana.ribeiro@semarketize.com',
    acao: 'Aprovou solicitação',
    alvo: 'Padaria Souza · Ajuste de verba',
    quando: '10/09/2026 14:25',
    contaId: 'padaria-souza',
  },
  {
    id: 'd3',
    operador: 'carlos.melo@semarketize.com',
    acao: 'Alterou política de autonomia',
    alvo: 'Barbearia Vintage',
    quando: '09/09/2026 09:41',
    contaId: 'barbearia-vintage',
  },
  {
    id: 'd4',
    operador: 'carlos.melo@semarketize.com',
    acao: 'Bloqueou conta',
    alvo: 'Loja Teste QA',
    quando: '08/09/2026 17:03',
  },
  {
    id: 'd5',
    operador: 'ana.ribeiro@semarketize.com',
    acao: 'Leu o contexto do negócio',
    alvo: 'Padaria Souza · Tom de voz e público',
    quando: '11/09/2026 08:14',
    contaId: 'padaria-souza',
  },
  {
    id: 'd6',
    operador: 'carlos.melo@semarketize.com',
    acao: 'Leu dados da conta',
    alvo: 'Clínica Bom Sorriso',
    quando: '11/09/2026 10:02',
    contaId: 'clinica-bom-sorriso',
  },
];

export const OPERADORES: Operador[] = [
  {
    id: 'o1',
    nome: 'Ana Ribeiro',
    email: 'ana.ribeiro@semarketize.com',
    papel: 'Administrador',
    ultimoAcesso: 'há 12 minutos',
  },
  {
    id: 'o2',
    nome: 'Carlos Melo',
    email: 'carlos.melo@semarketize.com',
    papel: 'Operador',
    ultimoAcesso: 'ontem',
  },
  {
    id: 'o3',
    nome: 'Beatriz Nunes',
    email: 'beatriz.nunes@semarketize.com',
    papel: 'Operador',
    ultimoAcesso: 'há 3 dias',
  },
];

/* ───────────────────────── O universo do negócio ───────────────────────── */

/**
 * Sete ofertas, e a mistura é o ponto: a Padaria Souza vende pão no balcão
 * **e** faz bolo por encomenda. Se a grade só tivesse produtos, a coluna
 * "serviço" nunca seria vista numa revisão de tela — e é justamente ela que
 * carrega "Sob consulta" no lugar do preço.
 *
 * Duas sem imagem de propósito: é o caso mais comum no cadastro real, e a
 * tela precisa mostrar o que faz com ele antes de alguém descobrir na mão.
 */
export const OFERTAS: Oferta[] = [
  {
    id: 'o1',
    contaId: 'padaria-souza',
    nome: 'Pão de queijo',
    tipo: 'produto',
    descricao: 'Assado de hora em hora, das 6h às 19h. Vendido por peso ou na caixa de 12.',
    preco: 'R$ 48,00 / kg',
    destaque: true,
    imagem: imagemFicticia('Pão de queijo'),
  },
  {
    id: 'o2',
    contaId: 'padaria-souza',
    nome: 'Pão na chapa com café',
    tipo: 'produto',
    descricao: 'O combinado do café da manhã. Pão francês na chapa com manteiga e café coado.',
    preco: 'R$ 12,90',
    destaque: true,
    imagem: imagemFicticia('Pão na chapa'),
  },
  {
    id: 'o3',
    contaId: 'padaria-souza',
    nome: 'Bolo por encomenda',
    tipo: 'servico',
    descricao:
      'Aniversário, casamento e data comemorativa. Encomenda com 3 dias de antecedência, sabor e tamanho combinados por WhatsApp.',
    preco: 'Sob consulta',
    destaque: true,
    imagem: imagemFicticia('Bolo por encomenda'),
  },
  {
    id: 'o4',
    contaId: 'padaria-souza',
    nome: 'Sonho de creme',
    tipo: 'produto',
    descricao: 'Recheio de creme de baunilha, feito na casa. Sai do forno às 15h.',
    preco: 'R$ 7,50',
    destaque: false,
    imagem: imagemFicticia('Sonho de creme'),
  },
  {
    id: 'o5',
    contaId: 'padaria-souza',
    nome: 'Café da manhã para empresa',
    tipo: 'servico',
    descricao: 'Entrega de kit para reunião e evento corporativo no bairro. Mínimo de 10 pessoas.',
    preco: 'A partir de R$ 28,00 por pessoa',
    destaque: false,
    imagem: '',
  },
  {
    id: 'o6',
    contaId: 'padaria-souza',
    nome: 'Torta salgada',
    tipo: 'produto',
    descricao: 'Frango com catupiry ou palmito. Fatia no balcão ou torta inteira.',
    preco: 'R$ 14,00 a fatia',
    destaque: false,
    imagem: imagemFicticia('Torta salgada'),
  },
  {
    id: 'o7',
    contaId: 'padaria-souza',
    nome: 'Cesta de café da manhã',
    tipo: 'servico',
    descricao: 'Montada e entregue no endereço, com cartão escrito à mão.',
    preco: 'A partir de R$ 89,00',
    destaque: false,
    imagem: '',
  },
];

/**
 * A marca com o site **em branco** — e isso é a escolha, não um esquecimento.
 *
 * Preenchido, o campo de site seria um endereço parado numa tela, e a tela de
 * negócio ficaria sem mostrar o estado que ela mais vai encontrar: o negócio
 * de bairro que não tem site nenhum. É esse caso que precisa ficar bom, porque
 * é o caso da maioria dos clientes deste produto.
 */
export const MARCA: Marca = {
  contaId: 'padaria-souza',
  instagram: '@padariasouza',
  whatsapp: '(31) 99xxx-xxxx',
  tomDeVoz:
    'Próximo e direto, como quem atende no balcão. Sem superlativo e sem promessa de "o melhor da cidade" — o bairro conhece a padaria há 30 anos e desconfia de exagero.',
  publico:
    'Moradores da Savassi e de Funcionários, a pé ou de carro em até 10 minutos. De manhã, quem vai para o trabalho; no fim da tarde, famílias.',
};

export const PERFIL_DEMO: Perfil = {
  id: 'u1',
  contaId: 'padaria-souza',
  nome: 'Marcos Souza',
  email: 'marcos@padariasouza.com.br',
  telefone: '(31) 99xxx-xxxx',
  avisosPorEmail: true,
  resumoSemanal: false,
};

/* ──────────────────────── Objetivo de campanha ─────────────────────────── */

/**
 * Quatro objetivos, e quatro é o número máximo aqui.
 *
 * O §3 (Hick) diz que cada opção a mais custa tempo de decisão, e este é o
 * primeiro passo do assistente — o lugar onde desistir é mais barato para a
 * pessoa e mais caro para o produto. A Meta oferece seis objetivos; três deles
 * não fazem sentido para negócio de bairro (instalação de app, catálogo,
 * tráfego para site que não vende), e oferecê-los seria oferecer caminhos que
 * terminam em campanha mal configurada.
 */
export const OBJETIVOS: ObjetivoDeCampanha[] = [
  {
    id: 'vendas',
    rotulo: 'Quero vender mais',
    descricao: 'Para quem já tem o que vender pronto e quer o pedido entrando.',
    objetivoDaPlataforma: 'Vendas',
    resultado: 'pedido ou compra',
  },
  {
    id: 'contatos',
    rotulo: 'Quero mais gente falando comigo',
    descricao: 'Mensagem no WhatsApp, ligação ou orçamento. O mais usado por serviço.',
    objetivoDaPlataforma: 'Leads e mensagens',
    resultado: 'conversa iniciada',
  },
  {
    id: 'divulgar',
    rotulo: 'Quero divulgar o negócio',
    descricao: 'Para quem abriu agora ou mudou de endereço e precisa ser conhecido no bairro.',
    objetivoDaPlataforma: 'Reconhecimento',
    resultado: 'pessoa alcançada',
  },
  {
    id: 'seguidores',
    rotulo: 'Quero mais seguidores',
    descricao: 'Crescer o perfil para vender pelo Instagram depois, sem pagar por cada venda.',
    objetivoDaPlataforma: 'Engajamento',
    resultado: 'seguidor novo',
  },
];

/**
 * O que já está publicado no Instagram do negócio.
 *
 * Deliberadamente com engajamento desigual: o post que foi bem é o que a
 * pessoa deve reconhecer e escolher, e uma lista onde tudo teve o mesmo número
 * não ensina nada sobre a escolha.
 */
export const POSTS_DO_INSTAGRAM: PostDoInstagram[] = [
  {
    id: 'ig1',
    imagem: imagemFicticia('Pão saindo do forno'),
    legenda: 'Pão saindo do forno às 6h. Quem chega cedo pega quentinho 🥖',
    publicadoEm: '18/09/2026',
    curtidas: 342,
    comentarios: 28,
  },
  {
    id: 'ig2',
    imagem: imagemFicticia('Bolo de três andares'),
    legenda: 'Bolo de três andares para os 15 anos da Júlia. Encomenda com 3 dias 🎂',
    publicadoEm: '12/09/2026',
    curtidas: 891,
    comentarios: 76,
  },
  {
    id: 'ig3',
    imagem: imagemFicticia('Vitrine da manhã'),
    legenda: 'A vitrine às 7h da manhã. Bom dia, Savassi ☕',
    publicadoEm: '05/09/2026',
    curtidas: 127,
    comentarios: 9,
  },
  {
    id: 'ig4',
    imagem: imagemFicticia('Café e pão de queijo'),
    legenda: 'O combinado de todo dia: café coado e pão de queijo na chapa.',
    publicadoEm: '28/08/2026',
    curtidas: 205,
    comentarios: 14,
  },
];

/* ─────────────────────── Relatório por período ─────────────────────────── */

/**
 * As métricas de cada campanha em cada janela de tempo.
 *
 * **Os números precisam mudar de verdade entre os períodos**, e isso não é
 * capricho de fixture: um seletor que não altera nada é um controle que mente
 * — a pessoa clica em "30 dias", vê o mesmo número, e conclui que a
 * ferramenta está quebrada ou que o período não importa. É a mesma regra que
 * fez a barra de desenvolvimento só oferecer estados que a página sabe
 * renderizar.
 *
 * A progressão é plausível: o gasto acumula, o custo por resultado cai
 * conforme a plataforma aprende, e "hoje" é uma fatia pequena e barulhenta.
 */
export const METRICAS_POR_PERIODO: Record<PeriodoDeRelatorio, Record<string, MetricasDoPeriodo>> = {
  hoje: {
    c1: {
      gasto: 'R$ 41,20',
      resultados: 11,
      custoPorResultado: 'R$ 3,75',
      alcance: 820,
      impressoes: 1_240,
      cliques: 58,
    },
    c2: {
      gasto: 'R$ 12,40',
      resultados: 2,
      custoPorResultado: 'R$ 6,20',
      alcance: 240,
      impressoes: 830,
      cliques: 14,
    },
    c3: {
      gasto: 'R$ 0,00',
      resultados: 0,
      custoPorResultado: '—',
      alcance: 0,
      impressoes: 0,
      cliques: 0,
    },
    c4: {
      gasto: 'R$ 0,00',
      resultados: 0,
      custoPorResultado: '—',
      alcance: 0,
      impressoes: 0,
      cliques: 0,
    },
  },
  '7dias': {
    c1: {
      gasto: 'R$ 288,40',
      resultados: 71,
      custoPorResultado: 'R$ 4,06',
      variacao: { valor: '12%', sentido: 'desceu', leitura: 'boa' },
      alcance: 5_140,
      impressoes: 9_380,
      cliques: 397,
    },
    c2: {
      gasto: 'R$ 84,70',
      resultados: 15,
      custoPorResultado: 'R$ 5,65',
      variacao: { valor: '8%', sentido: 'subiu', leitura: 'ruim' },
      alcance: 1_680,
      impressoes: 5_620,
      cliques: 96,
    },
    c3: {
      gasto: 'R$ 0,00',
      resultados: 0,
      custoPorResultado: '—',
      alcance: 0,
      impressoes: 0,
      cliques: 0,
    },
    c4: {
      gasto: 'R$ 0,00',
      resultados: 0,
      custoPorResultado: '—',
      alcance: 0,
      impressoes: 0,
      cliques: 0,
    },
  },
  '30dias': {
    c1: {
      gasto: 'R$ 612,40',
      resultados: 148,
      custoPorResultado: 'R$ 4,14',
      variacao: { valor: '9%', sentido: 'desceu', leitura: 'boa' },
      alcance: 11_230,
      impressoes: 24_860,
      cliques: 903,
    },
    c2: {
      gasto: 'R$ 118,90',
      resultados: 23,
      custoPorResultado: 'R$ 5,17',
      variacao: { valor: '4%', sentido: 'desceu', leitura: 'boa' },
      alcance: 2_340,
      impressoes: 8_900,
      cliques: 141,
    },
    c3: {
      gasto: 'R$ 500,00',
      resultados: 61,
      custoPorResultado: 'R$ 8,20',
      alcance: 3_910,
      impressoes: 6_240,
      cliques: 212,
    },
    c4: {
      gasto: 'R$ 0,00',
      resultados: 0,
      custoPorResultado: '—',
      alcance: 0,
      impressoes: 0,
      cliques: 0,
    },
  },
  mes: {
    c1: {
      gasto: 'R$ 612,40',
      resultados: 148,
      custoPorResultado: 'R$ 4,14',
      variacao: { valor: '9%', sentido: 'desceu', leitura: 'boa' },
      alcance: 11_230,
      impressoes: 24_860,
      cliques: 903,
    },
    c2: {
      gasto: 'R$ 118,90',
      resultados: 23,
      custoPorResultado: 'R$ 5,17',
      alcance: 2_340,
      impressoes: 8_900,
      cliques: 141,
    },
    c3: {
      gasto: 'R$ 500,00',
      resultados: 61,
      custoPorResultado: 'R$ 8,20',
      alcance: 3_910,
      impressoes: 6_240,
      cliques: 212,
    },
    c4: {
      gasto: 'R$ 0,00',
      resultados: 0,
      custoPorResultado: '—',
      alcance: 0,
      impressoes: 0,
      cliques: 0,
    },
  },
};

/** O rótulo de cada janela, para a tela não remontar a frase à mão. */
export const ROTULO_DO_PERIODO: Record<PeriodoDeRelatorio, string> = {
  hoje: 'hoje',
  '7dias': 'últimos 7 dias',
  '30dias': 'últimos 30 dias',
  mes: 'este mês',
};

/* ────────────────────── Ciclo de investimento ──────────────────────────── */

/**
 * O ciclo corrente da conta demo.
 *
 * **A linha do tempo da Padaria Souza, escrita uma vez para todas as telas
 * seguirem a mesma:**
 *
 * 1. O Gestor de Mídia propôs um plano de **R$ 1.200** em duas campanhas
 *    (`PLANO_DE_MIDIA`). O cliente aprovou e pagou R$ 360 — 30%, porque o mês
 *    ainda não tinha chegado aos R$ 2.000.
 * 2. Ele mesmo criou "Café da manhã executivo" pelo assistente, +R$ 500. O
 *    acumulado foi a R$ 1.700 e a taxa somou R$ 150 — mesma faixa.
 * 3. O agente criou "Salgados para festa" sozinho, R$ 300, e ela está **em
 *    revisão**. Não entra no acumulado nem gerou cobrança: campanha
 *    auto-criada não fatura até o cliente confirmar a verba (ADR-0009).
 *
 * Daí os R$ 1.700 declarados e os R$ 510 pagos. Some a verba das três
 * campanhas que saíram do papel e o número bate; some as quatro e não bate,
 * que é o teste rápido de que alguém mexeu num lugar só.
 *
 * **O acumulado cai de propósito na zona morta** da tabela do MND: entre
 * R$ 1.333,34 e R$ 1.999,99, declarar mais custa menos taxa. É o único estado
 * em que o incentivo de faixa aparece, e ele precisa estar visível na tela
 * para ser revisado.
 */
export const CICLO_DEMO: CicloDeInvestimento = {
  competencia: 'Setembro de 2026',
  acumuladoTaxavel: 1_700_00,
  saldoConsumido: 0,
  jaPago: 510_00, // 30% sobre R$ 1.700 — a faixa de quem não chegou aos R$ 2.000
};

/** A sobra do ciclo anterior, dentro da validade de 90 dias. */
export const VERBA_SEM_TAXA_DEMO: VerbaSemTaxa = {
  valor: 240_00,
  origem: 'Sobra de agosto',
  validoAte: '30/11/2026',
};
