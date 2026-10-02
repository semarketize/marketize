import type { OpcaoDeEscolha } from '@marketize/ui';

/**
 * As oito perguntas do onboarding, uma por tela.
 *
 * **São as mesmas de `/comecar`**, e isso é o ponto: o quiz não pergunta mais
 * nem menos, só pergunta de outro jeito. `/comecar` passa a ser a tela de
 * revisão — o destino que "Revisar as respostas" de Meu negócio já prometia.
 *
 * Os dados ficam separados do componente porque a lista é longa e porque é ela
 * que muda: acrescentar uma pergunta aqui não deveria exigir abrir o fluxo.
 */

export type TipoDePergunta = 'escolha' | 'texto-curto' | 'texto-livre';

export type Pergunta = {
  id: string;
  /** A pergunta, do jeito que alguém falaria. Vira o `<h1>` da tela. */
  titulo: string;
  /** Por que estamos perguntando. Uma linha, sempre — ninguém responde no escuro. */
  apoio: string;
  tipo: TipoDePergunta;
  /** Só para `escolha`. */
  opcoes?: OpcaoDeEscolha[];
  /** Só para os tipos de texto. */
  placeholder?: string;
  /** Só para `texto-livre`. */
  limite?: number;
  /**
   * Pergunta que pode ficar em branco. **Uma só**, e é a de verba: quem ainda
   * não sabe quanto vai investir trava aqui e abandona, e esse é justamente o
   * número que a plataforma verifica por API depois (ADR-0009). Exigir agora
   * seria cobrar certeza sobre algo que o plano ainda vai propor.
   */
  opcional?: boolean;
};

const SEGMENTOS: OpcaoDeEscolha[] = [
  { valor: 'alimentacao', rotulo: 'Alimentação', descricao: 'Padaria, restaurante, lanchonete' },
  { valor: 'saude', rotulo: 'Saúde', descricao: 'Clínica, consultório, laboratório' },
  { valor: 'beleza', rotulo: 'Beleza', descricao: 'Salão, barbearia, estética' },
  { valor: 'varejo', rotulo: 'Loja física', descricao: 'Roupas, presentes, materiais' },
  { valor: 'servicos', rotulo: 'Serviços', descricao: 'Oficina, pet shop, academia' },
];

const RAIOS: OpcaoDeEscolha[] = [
  { valor: '3', rotulo: 'Até 3 km', descricao: 'Quem vem a pé ou mora perto' },
  { valor: '5', rotulo: 'Até 5 km', descricao: 'O bairro e os vizinhos' },
  { valor: '10', rotulo: 'Até 10 km', descricao: 'A região' },
  { valor: 'cidade', rotulo: 'A cidade inteira', descricao: 'Só vale se você entrega longe' },
];

export const PERGUNTAS: Pergunta[] = [
  {
    id: 'nome',
    titulo: 'Como se chama seu negócio?',
    apoio: 'É o nome que vai aparecer nos anúncios.',
    tipo: 'texto-curto',
    placeholder: 'Padaria Souza',
  },
  {
    id: 'segmento',
    titulo: 'O que você faz?',
    apoio: 'Define com quem a gente compara seus números.',
    tipo: 'escolha',
    opcoes: SEGMENTOS,
  },
  {
    id: 'endereco',
    titulo: 'Onde fica?',
    apoio: 'Serve para decidir até onde o anúncio aparece. O endereço não vai para o anúncio.',
    tipo: 'texto-curto',
    placeholder: 'Rua Pernambuco, 1200 — Savassi, Belo Horizonte',
  },
  {
    id: 'raio',
    titulo: 'Até onde vale a pena aparecer?',
    apoio: 'Pagar para aparecer longe demais é pagar por quem nunca vai entrar.',
    tipo: 'escolha',
    opcoes: RAIOS,
  },
  {
    id: 'clientes',
    titulo: 'Quem entra na sua loja num dia comum?',
    apoio:
      'Escreva do seu jeito, sem termo técnico. É isto que o agente lê para montar a estratégia.',
    tipo: 'texto-livre',
    placeholder: 'De manhã é gente indo trabalhar, comprando pão e café. À tarde esvazia bastante.',
    limite: 600,
  },
  {
    id: 'carro-chefe',
    titulo: 'O que você mais vende?',
    apoio: 'O produto que já funciona é o mais barato de anunciar.',
    tipo: 'texto-curto',
    placeholder: 'Pão na chapa e pão de queijo',
  },
  {
    id: 'meta',
    titulo: 'Se desse tudo certo em três meses, o que teria mudado?',
    apoio:
      'Mais gente à tarde? Mais encomenda? Fila menor de manhã? Quanto mais concreto, melhor o plano.',
    tipo: 'texto-livre',
    placeholder: 'Queria encher a tarde. De manhã já vende sozinho.',
    limite: 600,
  },
  {
    id: 'verba',
    titulo: 'Quanto você pode investir por mês?',
    apoio:
      'Só a verba de anúncio. A taxa de gestão vem depois, calculada sobre ela, e você vê a conta antes de pagar.',
    tipo: 'texto-curto',
    placeholder: 'R$ 1.200,00',
    opcional: true,
  },
];
