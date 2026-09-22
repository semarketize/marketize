/**
 * Formas de dado usadas pelas telas enquanto não há banco.
 *
 * **Não são o schema.** O schema mora em `packages/db` e responde ao Drizzle,
 * à RLS e à Q6 ainda em aberto. Estes tipos existem para as telas terem o que
 * renderizar; quando os dados reais chegarem, os componentes já estarão certos
 * e só a origem muda.
 *
 * Dinheiro em `string` de propósito, e já formatado em pt-BR: o invariante do
 * projeto é `numeric(14,2)`, nunca float, e deixar o número solto aqui
 * convidaria alguém a somar em JavaScript — que é onde o centavo se perde.
 */

/** fluxo-e-navegacao.md §1 — a espinha dorsal do produto. */
export type EstadoDaConta =
  | 'cadastrada'
  | 'verificada'
  | 'contexto_parcial'
  | 'contexto_completo'
  | 'plano_estrategico_pronto'
  | 'plano_midia_pronto'
  | 'ativando'
  | 'aguardando_pagamento_fee'
  | 'ativa';

export type EstadoDaCampanha = 'rascunho' | 'em_revisao' | 'ativa' | 'pausada' | 'encerrada';

export type Conta = {
  id: string;
  nome: string;
  segmento: string;
  cidade: string;
  estado: EstadoDaConta;
  verbaMensal: string;
  feeAplicado: string;
  faixaDeFee: string;
  desde: string;
};

export type Campanha = {
  id: string;
  contaId: string;
  nome: string;
  plataforma: 'Meta' | 'Google';
  estado: EstadoDaCampanha;
  criadaPorAgente: boolean;
  verba: string;
  gasto: string;
  resultados: number;
  custoPorResultado: string;
  variacao?: { valor: string; sentido: 'subiu' | 'desceu'; leitura: 'boa' | 'ruim' };
  criativo: string;
};

/**
 * Quem mandou. Decide como a mensagem é atribuída na leitura e se cabe
 * responder: `equipe` é gente do outro lado (mandou pelo painel gestor) e
 * abre conversa; `agente` e `sistema` informam, e não há a quem responder.
 */
export type OrigemDaNotificacao = 'equipe' | 'agente' | 'sistema';

export type Notificacao = {
  id: string;
  titulo: string;
  /** Uma linha, para a lista do painel. */
  resumo: string;
  /**
   * O texto inteiro, para a leitura.
   *
   * Existe separado do `resumo` porque mensagem de gente não cabe numa linha
   * de lista — e cortar com reticências o que um operador escreveu é perder
   * justamente o conteúdo que fez valer a pena notificar.
   */
  mensagem: string;
  /** Relativo, já formatado — "há 2h", "ontem". Data absoluta é do backend. */
  quando: string;
  lida: boolean;
  origem: OrigemDaNotificacao;
  /** Quem assina, quando a origem é `agente` (§4 — atribuição de IA). */
  agente?: 'Estrategista' | 'Gestor de Mídia';
  /** O objeto de que a notificação fala, quando ela fala de um. */
  destino?: { href: string; rotulo: string };
};

export type Solicitacao = {
  id: string;
  contaId: string;
  tipo: string;
  descricao: string;
  estado: 'pendente' | 'aprovado' | 'rejeitado';
  abertaEm: string;
  idadeEmHoras: number;
  devolutiva?: string;
  automatica: boolean;
};

/**
 * O estado de um projeto — fluxo-e-navegacao.md §5.1 (revisão de 17/09/2026).
 *
 * Deliberadamente **não** é o estado da campanha: um projeto pode estar
 * concluído com a campanha encerrada, ou no ar sem anúncio nenhum, só com
 * posts. Amarrar os dois faria o projeto virar outro nome para campanha, que é
 * exatamente o que a separação existe para evitar.
 */
export type EstadoDoProjeto = 'em_producao' | 'no_ar' | 'concluido';

/**
 * Um trabalho agrupado — o que o negócio pediu e tudo que aquilo produziu.
 *
 * É a peça que faltava entre "solicitação" (o pedido) e "campanha" (um dos
 * resultados). Um projeto de Dia das Mães rende criativos, uma campanha de
 * anúncio e posts; olhar só a campanha perde os outros dois, e olhar criativo
 * por criativo perde o motivo de eles existirem.
 *
 * As ligações são por id, não por objeto embutido: o mesmo criativo pode
 * aparecer em mais de um projeto, e duplicá-lo aqui faria duas cópias
 * divergirem na primeira edição.
 */
export type Projeto = {
  id: string;
  nome: string;
  /** O que este trabalho quer conseguir, em uma frase. */
  objetivo: string;
  estado: EstadoDoProjeto;
  criadoEm: string;
  /** Imagem de capa da biblioteca — normalmente o criativo principal. */
  capa: string;
  criativos: string[];
  campanhas: string[];
  /**
   * Quantos posts orgânicos saíram daqui. Número e não lista porque o
   * Gerenciagram ainda não existe: quando existir, vira `string[]` como os
   * outros, e a conta passa a sair do tamanho do array.
   */
  posts: number;
};

export type Criativo = {
  id: string;
  contaId: string;
  nome: string;
  formato: 'quadrado' | 'retrato' | 'paisagem';
  aprovado: boolean;
  imagem: string;
};

export type EntradaDeAtividade = {
  id: string;
  contaId: string;
  agente: 'Estrategista' | 'Gestor de Mídia';
  acao: string;
  detalhe: string;
  quando: string;
  desfecho: 'executada' | 'aguardando' | 'bloqueada';
};

export type EntradaDeAuditoria = {
  id: string;
  operador: string;
  acao: string;
  alvo: string;
  quando: string;
};

export type Operador = {
  id: string;
  nome: string;
  email: string;
  papel: 'Operador' | 'Administrador';
  ultimoAcesso: string;
};

export type Aula = {
  id: string;
  /**
   * Os dois pedaços da URL: `/aprender/{moduloSlug}/{slug}`.
   *
   * Existem porque a rota de aula **descartava** os parâmetros e renderizava
   * sempre a mesma aula, para qualquer endereço. Sem um identificador que
   * venha da URL, não há como a página saber qual aula abrir — e o link que
   * a pessoa manda para alguém abriria conteúdo diferente do que ela viu.
   */
  moduloSlug: string;
  slug: string;
  modulo: string;
  titulo: string;
  duracao: string;
  concluidas: number;
  total: number;
  capa: string;
  /** Posição dentro do módulo, para "aula 2 de 4". */
  posicao: number;
  /** O corpo escrito da aula — metade deste público assiste sem som. */
  resumo: string;
  pontos: string[];
  /** O título da aula seguinte, quando existe uma. */
  proxima?: string;
};

/** Espelha `LinhaDoCalculo` do design system, para o pacote não depender da UI. */
export type LinhaDoCalculo = { rotulo: string; valor: string; detalhe?: string };

/* ───────────────────────── O universo do negócio ───────────────────────── */

/**
 * Produto e serviço são a **mesma** forma de dado com um rótulo diferente, e
 * isso é deliberado.
 *
 * A separação que importa para quem usa é só de vocabulário: a padaria cadastra
 * "pão de queijo", a clínica cadastra "limpeza". O que o agente faz com os dois
 * é idêntico — lê nome, descrição e preço para escrever o anúncio. Dois tipos
 * separados obrigariam toda tela e todo prompt a tratar os dois casos sem
 * nenhum ganho, e o primeiro negócio que vender os dois (padaria que faz bolo
 * por encomenda) já quebraria a divisão.
 */
export type TipoDeOferta = 'produto' | 'servico';

/**
 * O que o negócio vende — a matéria-prima de todo anúncio.
 *
 * `destaque` é o que o cliente elegeu como carro-chefe, não o que vendeu mais:
 * o segundo é métrica e vem do Ads, o primeiro é contexto e só o dono sabe.
 */
export type Oferta = {
  id: string;
  contaId: string;
  nome: string;
  tipo: TipoDeOferta;
  descricao: string;
  /** Formatado em pt-BR, ou "Sob consulta" quando não há preço fixo. */
  preco: string;
  destaque: boolean;
  imagem: string;
};

/**
 * A identidade do negócio — o que o Estrategista lê antes de escrever qualquer
 * coisa.
 *
 * `site` é opcional e é o campo com futuro: a intenção registrada é que colar a
 * URL passe a preencher segmento, ofertas e tom sozinho. Enquanto isso não
 * existe, o campo é só um endereço guardado — e a tela **não** promete a
 * extração automática, porque prometer função que não existe é o que faz a
 * pessoa parar de acreditar no resto da tela.
 */
export type Marca = {
  contaId: string;
  site?: string;
  logo?: string;
  instagram?: string;
  whatsapp?: string;
  /** Como o negócio fala. Vira instrução direta no prompt do Estrategista. */
  tomDeVoz: string;
  /** Quem o dono acha que é o cliente dele. O Ads depois confirma ou desmente. */
  publico: string;
};

/**
 * A pessoa, não o negócio.
 *
 * Existe separado de `Conta` porque são coisas diferentes que a interface
 * vinha tratando como uma só: o e-mail de login é de quem entra, o segmento é
 * do estabelecimento. No dia em que uma conta tiver dois sócios, `Conta`
 * continua uma e `Perfil` vira dois.
 */
export type Perfil = {
  id: string;
  contaId: string;
  nome: string;
  email: string;
  telefone: string;
  /** Se as notificações por e-mail estão ligadas. */
  avisosPorEmail: boolean;
  /** Se o resumo semanal de desempenho é enviado. */
  resumoSemanal: boolean;
};
