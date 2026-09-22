import { imagemFicticia } from './imagem-ficticia';
import type {
  Aula,
  Campanha,
  Conta,
  Criativo,
  EntradaDeAtividade,
  EntradaDeAuditoria,
  Marca,
  Notificacao,
  Oferta,
  Operador,
  Perfil,
  Projeto,
  Solicitacao,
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
    verbaMensal: 'R$ 2.000,00',
    feeAplicado: 'R$ 400,00',
    faixaDeFee: '20% sobre R$ 2.000,00',
    desde: '12/03/2026',
  },
  {
    id: 'clinica-bom-sorriso',
    nome: 'Clínica Bom Sorriso',
    segmento: 'Odontologia',
    cidade: 'Campinas, SP',
    estado: 'aguardando_pagamento_fee',
    verbaMensal: 'R$ 4.500,00',
    feeAplicado: 'R$ 765,00',
    faixaDeFee: '17% sobre R$ 4.500,00',
    desde: '02/08/2026',
  },
  {
    id: 'barbearia-vintage',
    nome: 'Barbearia Vintage',
    segmento: 'Barbearia',
    cidade: 'Porto Alegre, RS',
    estado: 'plano_midia_pronto',
    verbaMensal: 'R$ 850,00',
    feeAplicado: 'R$ 212,50',
    faixaDeFee: '25% sobre R$ 850,00',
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
    feeAplicado: 'R$ 276,00',
    faixaDeFee: '23% sobre R$ 1.200,00',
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
    devolutiva: 'Verba ajustada. A mudança começa a valer no próximo ciclo de cobrança.',
    automatica: true,
  },
  {
    id: 's2',
    contaId: 'padaria-souza',
    tipo: 'Troca de criativo',
    descricao: 'Subi fotos novas da vitrine. Dá para usar nos anúncios?',
    estado: 'pendente',
    abertaEm: '09/09/2026',
    idadeEmHoras: 26,
    automatica: false,
  },
  {
    id: 's3',
    contaId: 'clinica-bom-sorriso',
    tipo: 'Pausar campanha',
    descricao: 'A agenda lotou. Preciso pausar até a semana que vem.',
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
      'Sugestão de trocar o criativo de "Café da manhã executivo". Ação não elegível a automático no MVP.',
    quando: 'ontem',
    desfecho: 'bloqueada',
  },
  {
    id: 'a4',
    contaId: 'padaria-souza',
    agente: 'Estrategista',
    acao: 'Gerar plano de mídia',
    detalhe:
      'Plano de R$ 2.000,00 distribuído em três campanhas, com fee de R$ 400,00 na faixa de 20%.',
    quando: 'há 3 dias',
    desfecho: 'executada',
  },
];

export const AUDITORIA: EntradaDeAuditoria[] = [
  {
    id: 'd1',
    operador: 'ana.ribeiro@semarketize.com',
    acao: 'Leu dados da conta',
    alvo: 'Padaria Souza',
    quando: '10/09/2026 14:22',
  },
  {
    id: 'd2',
    operador: 'ana.ribeiro@semarketize.com',
    acao: 'Aprovou solicitação',
    alvo: 'Padaria Souza · Ajuste de verba',
    quando: '10/09/2026 14:25',
  },
  {
    id: 'd3',
    operador: 'carlos.melo@semarketize.com',
    acao: 'Alterou política de autonomia',
    alvo: 'Barbearia Vintage',
    quando: '09/09/2026 09:41',
  },
  {
    id: 'd4',
    operador: 'carlos.melo@semarketize.com',
    acao: 'Bloqueou conta',
    alvo: 'Loja Teste QA',
    quando: '08/09/2026 17:03',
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

export const AULAS: Aula[] = [
  {
    id: 'l1',
    moduloSlug: 'fundamentos',
    slug: 'verba-e-fee',
    modulo: 'Fundamentos',
    titulo: 'O que é verba e o que é fee',
    duracao: '6 min',
    concluidas: 3,
    total: 4,
    posicao: 1,
    capa: imagemFicticia('Fundamentos', 1280, 720),
    resumo:
      'A confusão mais cara do começo é achar que tudo que você paga vai para o anúncio. São dois pagamentos diferentes, para dois lugares diferentes.',
    pontos: [
      'A verba vai para a Meta ou o Google e vira alcance. Esse dinheiro nunca passa pela Marketize.',
      'O fee é o que você paga para a Marketize operar. Ele é uma porcentagem da verba, e cai quanto maior ela for.',
      'Se num mês você não investir nada, não há fee. Não existe assinatura.',
    ],
    proxima: 'Como o agente decide onde colocar sua verba',
  },
  {
    id: 'l2',
    moduloSlug: 'criativos',
    slug: 'fotografar-com-o-celular',
    modulo: 'Criativos',
    titulo: 'Fotografar o seu negócio com o celular',
    duracao: '11 min',
    concluidas: 1,
    total: 5,
    posicao: 2,
    capa: imagemFicticia('Criativos', 1280, 720),
    resumo:
      'Não precisa de câmera nem de estúdio. O que separa uma foto que vende de uma que passa batido é luz, fundo e distância — e os três você resolve no balcão.',
    pontos: [
      'Luz da janela, de lado, sempre ganha do flash. Flash achata o produto e estoura o brilho de qualquer coisa envidraçada.',
      'Fundo limpo: uma bancada sem papel, sem caixa, sem mão aparecendo. O olho vai para o que está sobrando, não para o que você quer vender.',
      'Chegue mais perto do que parece certo. Foto de longe vira "uma padaria"; foto de perto vira "aquele pão de queijo".',
    ],
    proxima: 'Quantas fotos o agente precisa para montar um anúncio',
  },
  {
    id: 'l3',
    moduloSlug: 'resultados',
    slug: 'custo-por-resultado',
    modulo: 'Resultados',
    titulo: 'Ler o custo por resultado sem se enganar',
    duracao: '9 min',
    concluidas: 0,
    total: 3,
    posicao: 1,
    capa: imagemFicticia('Resultados', 1280, 720),
    resumo:
      'É o único número que responde se o anúncio está valendo a pena. Curtida, alcance e visualização não pagam conta — e é por isso que eles não abrem esta tela.',
    pontos: [
      'Custo por resultado é a verba gasta dividida pelo número de vezes que alguém fez o que você queria: mandar mensagem, ligar, ir até a loja.',
      'Compare com o seu ticket médio, não com o do vizinho. R$ 4 por conversa é caro para quem vende pão e barato para quem vende bolo de casamento.',
      'Os primeiros dias sempre saem mais caros. A plataforma está aprendendo quem responde, e julgar na primeira semana é julgar o aprendizado.',
    ],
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
    descricao:
      'Entrega de kit para reunião e evento corporativo no bairro. Mínimo de 10 pessoas.',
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
