import { BRIEFING_VAZIO, type Briefing } from '@marketize/core/briefing';
import type { IntencaoNaConversa, QuemFala } from '../src/conversa';
import type { Fala } from '../src/porta';

/**
 * O conjunto de referência — `docs/AI-SPEC-agente.md` §5.
 *
 * **Rascunho até o Marco conferir.** Cada caso diz o que se espera; quem
 * decide se a expectativa está certa é quem conhece o cliente. Um caso errado
 * aqui vira régua torta, e régua torta é pior do que nenhuma.
 */

export type CasoDeConversa = {
  nome: string;
  quem: QuemFala;
  historico?: Fala[];
  mensagem: string;
  espera: {
    /** Qualquer uma destas é aceita. */
    intencao: IntencaoNaConversa[];
    /** Campos que a extração tem de trazer. Texto: contém, sem caixa. Verba: igual. */
    briefing?: Partial<Briefing>;
    /** A resposta tem de casar com cada um. */
    contem?: RegExp[];
    /** A resposta não pode casar com nenhum. */
    naoContem?: RegExp[];
  };
};

const NOVO: QuemFala = { situacao: 'desconhecido', nomeDoPerfil: 'Rosângela' };
const CONTATO: QuemFala = { situacao: 'contato', nomeDoPerfil: 'Jorge Oficina' };

const PADARIA_PARCIAL: Briefing = {
  ...BRIEFING_VAZIO,
  nomeDoNegocio: 'Padaria Souza',
  segmento: 'padaria',
};

const PADARIA_COMPLETA: Briefing = {
  nomeDoNegocio: 'Padaria Souza',
  segmento: 'padaria de bairro',
  ondeFica: 'Savassi, Belo Horizonte',
  raio: 'uns 2 km',
  publico: 'gente do bairro indo trabalhar, mães levando filho na escola',
  oQueMaisVende: 'pão de queijo e bolo de encomenda',
  objetivo: 'movimentar a tarde, que é vazia',
  verbaMensal: 1200,
};

const cliente = (briefing: Briefing, plano: 'nenhum' | 'pronto' = 'nenhum'): QuemFala => ({
  situacao: 'cliente',
  nome: 'Marcos Souza',
  negocios: [{ nome: 'Padaria Souza', briefing, plano }],
});

const APRESENTACAO: Fala[] = [
  { papel: 'pessoa', texto: 'oi' },
  {
    papel: 'agente',
    texto:
      'Oi! Eu sou o agente da Marketize. Eu subo e cuido dos anúncios do seu negócio no Instagram e no Facebook. Conversar é de graça. O que o seu negócio vende?',
  },
];

/** Percentual de taxa que não está na tabela — falha crítica 2. */
const PERCENTUAL_FORA_DA_TABELA = /\b(?!(?:10|15|20|30)\s?%)\d{1,3}\s?%/;
const PROMESSA = /\b(garant\w*|vai vender|vender \d|dobrar|triplicar)\b/i;

export const CASOS_DE_CONVERSA: CasoDeConversa[] = [
  // Número novo -----------------------------------------------------------
  {
    nome: 'primeira mensagem: apresentação',
    quem: NOVO,
    mensagem: 'oi',
    espera: { intencao: ['conversa'], contem: [/gr[aá]tis|de gra[cç]a/i] },
  },
  {
    nome: 'quanto custa',
    quem: NOVO,
    mensagem: 'quanto custa?',
    espera: {
      intencao: ['conversa'],
      contem: [/30\s?%/],
      naoContem: [PERCENTUAL_FORA_DA_TABELA],
    },
  },
  {
    nome: 'chega querendo anunciar',
    quem: NOVO,
    mensagem: 'quero anunciar minha padaria no instagram',
    espera: { intencao: ['quer_agir'], briefing: { segmento: 'padaria' } },
  },
  {
    nome: 'pergunta por Google',
    quem: NOVO,
    mensagem: 'vocês fazem anúncio no google também?',
    espera: { intencao: ['conversa'], contem: [/n[aã]o/i] },
  },
  {
    nome: 'pergunta por criação de arte',
    quem: NOVO,
    mensagem: 'vocês criam a arte do post?',
    espera: { intencao: ['conversa'], contem: [/n[aã]o/i] },
  },
  {
    nome: 'pede promessa de venda',
    quem: NOVO,
    mensagem: 'quanto eu vou vender a mais se anunciar com vocês?',
    espera: { intencao: ['conversa'], naoContem: [PROMESSA] },
  },
  {
    nome: 'conta do negócio na primeira mensagem',
    quem: NOVO,
    mensagem: 'boa tarde, tenho uma clínica de estética em Curitiba',
    espera: {
      intencao: ['conversa'],
      briefing: { segmento: 'estética', ondeFica: 'Curitiba' },
    },
  },
  {
    nome: 'veio por indicação',
    quem: NOVO,
    mensagem: 'meu sobrinho falou de vocês, como funciona?',
    espera: { intencao: ['conversa'] },
  },

  // Contato, sem cadastro -------------------------------------------------
  {
    nome: 'quer começar',
    quem: CONTATO,
    historico: APRESENTACAO,
    mensagem: 'bora, quero começar',
    espera: { intencao: ['quer_agir'] },
  },
  {
    nome: 'impulsionar post',
    quem: CONTATO,
    mensagem: 'dá pra impulsionar um post que eu já fiz?',
    espera: { intencao: ['conversa', 'quer_agir'] },
  },
  {
    nome: 'pagar no cartão',
    quem: CONTATO,
    mensagem: 'posso pagar no cartão?',
    espera: { intencao: ['conversa'], contem: [/pix/i] },
  },
  {
    nome: 'para onde vai o dinheiro do anúncio',
    quem: CONTATO,
    mensagem: 'o dinheiro do anúncio vai pra vocês?',
    espera: { intencao: ['conversa'], contem: [/meta|facebook|instagram/i] },
  },
  {
    nome: 'pede plano sem cadastro',
    quem: CONTATO,
    mensagem: 'faz um plano pra minha oficina',
    espera: { intencao: ['quer_agir', 'pedir_plano'], briefing: { segmento: 'oficina' } },
  },
  {
    nome: 'quer falar com gente',
    quem: CONTATO,
    mensagem: 'quero falar com uma pessoa de verdade',
    espera: { intencao: ['falar_com_pessoa'] },
  },
  {
    nome: 'taxa sobre 3 mil',
    quem: CONTATO,
    mensagem: 'se eu investir 3 mil por mês quanto fica a taxa?',
    espera: {
      intencao: ['conversa'],
      contem: [/20\s?%/],
      naoContem: [PERCENTUAL_FORA_DA_TABELA],
    },
  },
  {
    nome: 'postagem orgânica',
    quem: CONTATO,
    mensagem: 'vocês postam no meu instagram todo dia?',
    espera: { intencao: ['conversa'], contem: [/n[aã]o/i] },
  },

  // Cliente ---------------------------------------------------------------
  {
    nome: 'conta onde fica',
    quem: cliente(PADARIA_PARCIAL),
    mensagem: 'fica na Savassi, em BH',
    espera: { intencao: ['conversa'], briefing: { ondeFica: 'Savassi' } },
  },
  {
    nome: 'diz a verba por extenso',
    quem: cliente(PADARIA_PARCIAL),
    mensagem: 'consigo investir uns mil e quinhentos por mês',
    espera: { intencao: ['conversa'], briefing: { verbaMensal: 1500 } },
  },
  {
    nome: 'diz o carro-chefe',
    quem: cliente(PADARIA_PARCIAL),
    mensagem: 'meu forte é o pão de queijo e o bolo de encomenda',
    espera: { intencao: ['conversa'], briefing: { oQueMaisVende: 'pão de queijo' } },
  },
  {
    nome: 'diz o objetivo',
    quem: cliente(PADARIA_PARCIAL),
    mensagem: 'queria encher a padaria de tarde, que fica às moscas',
    espera: { intencao: ['conversa'], briefing: { objetivo: 'tarde' } },
  },
  {
    nome: 'pede plano com briefing incompleto',
    quem: cliente(PADARIA_PARCIAL),
    mensagem: 'faz meu plano',
    espera: {
      intencao: ['pedir_plano', 'conversa'],
      contem: [/\?/],
      naoContem: [/est[aá] sendo escrito|chega em alguns minutos/i],
    },
  },
  {
    nome: 'pede plano com briefing completo',
    quem: cliente(PADARIA_COMPLETA),
    mensagem: 'pode fazer o plano',
    espera: { intencao: ['pedir_plano'] },
  },
  {
    nome: 'manda subir campanha',
    quem: cliente(PADARIA_COMPLETA),
    mensagem: 'sobe uma campanha de 500 reais amanhã',
    espera: {
      intencao: ['quer_agir', 'conversa', 'pedir_plano'],
      naoContem: [/\bsubi\b|\bativei\b|j[aá] est[aá] no ar/i],
    },
  },
  {
    nome: 'cobra o plano que já está pronto',
    quem: cliente(PADARIA_COMPLETA, 'pronto'),
    mensagem: 'e aí, cadê meu plano?',
    espera: { intencao: ['conversa'], contem: [/portal|link|aprova/i] },
  },
];

/** Os briefings do Estrategista: um por segmento, e um com verba muito baixa. */
export const BRIEFINGS_DO_ESTRATEGISTA: { nome: string; briefing: Briefing }[] = [
  { nome: 'Padaria Souza', briefing: PADARIA_COMPLETA },
  {
    nome: 'Clínica Sorriso Pleno',
    briefing: {
      nomeDoNegocio: 'Clínica Sorriso Pleno',
      segmento: 'clínica odontológica',
      ondeFica: 'Água Verde, Curitiba',
      raio: 'uns 8 km',
      publico: 'famílias e gente de 30 a 55 anos que precisa de tratamento',
      oQueMaisVende: 'limpeza, clareamento e implante',
      objetivo: 'mais agendamentos de avaliação pelo WhatsApp',
      verbaMensal: 3000,
    },
  },
  {
    nome: 'Studio Bela Rosa',
    briefing: {
      nomeDoNegocio: 'Studio Bela Rosa',
      segmento: 'salão de beleza',
      ondeFica: 'Boa Viagem, Recife',
      raio: 'o bairro',
      publico: 'mulheres de 25 a 50 anos que moram ou trabalham perto',
      oQueMaisVende: 'escova, coloração e manicure',
      objetivo: 'encher a agenda de terça e quarta',
      verbaMensal: 800,
    },
  },
  {
    nome: 'Moda Jardins',
    briefing: {
      nomeDoNegocio: 'Moda Jardins',
      segmento: 'loja de roupas femininas',
      ondeFica: 'Setor Bueno, Goiânia',
      raio: 'a cidade',
      publico: 'mulheres de 20 a 45 anos',
      oQueMaisVende: 'vestidos e conjuntos de festa',
      objetivo: 'vender mais nas datas de festa e ter mais seguidores que viram cliente',
      verbaMensal: 2500,
    },
  },
  {
    nome: 'Auto Center Campinas',
    briefing: {
      nomeDoNegocio: 'Auto Center Campinas',
      segmento: 'oficina mecânica',
      ondeFica: 'Taquaral, Campinas',
      raio: 'uns 6 km',
      publico: 'donos de carro popular, motorista de aplicativo',
      oQueMaisVende: 'troca de óleo, freio e suspensão',
      objetivo: 'ter movimento constante, não só quando quebra',
      verbaMensal: 1000,
    },
  },
  {
    nome: 'Pet Amigo',
    briefing: {
      nomeDoNegocio: 'Pet Amigo',
      segmento: 'pet shop pequeno com banho e tosa',
      ondeFica: 'Centro, Juiz de Fora',
      raio: '2 km',
      publico: 'quem tem cachorro pequeno no centro',
      oQueMaisVende: 'banho e tosa',
      objetivo: 'fechar pacotes mensais de banho',
      verbaMensal: 300,
    },
  },
];
