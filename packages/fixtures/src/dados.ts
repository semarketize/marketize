import { imagemFicticia } from './imagem-ficticia';
import type {
  Aula,
  Campanha,
  Conta,
  Criativo,
  EntradaDeAtividade,
  EntradaDeAuditoria,
  Notificacao,
  Operador,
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
    modulo: 'Fundamentos',
    titulo: 'O que é verba e o que é fee',
    duracao: '6 min',
    concluidas: 3,
    total: 4,
    capa: imagemFicticia('Fundamentos', 1280, 720),
  },
  {
    id: 'l2',
    modulo: 'Criativos',
    titulo: 'Fotografar o seu negócio com o celular',
    duracao: '11 min',
    concluidas: 1,
    total: 5,
    capa: imagemFicticia('Criativos', 1280, 720),
  },
  {
    id: 'l3',
    modulo: 'Resultados',
    titulo: 'Ler o custo por resultado sem se enganar',
    duracao: '9 min',
    concluidas: 0,
    total: 3,
    capa: imagemFicticia('Resultados', 1280, 720),
  },
];
