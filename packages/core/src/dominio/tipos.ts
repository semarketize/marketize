/**
 * Formas de dado usadas pelas telas enquanto não há banco.
 *
 * **Não são o schema.** O schema mora em `packages/db` e responde ao Drizzle e
 * à RLS. Estes tipos existem para as telas terem o que renderizar; quando os
 * dados reais chegarem, os componentes já estarão certos e só a origem muda.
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
  /** O investimento **declarado** no ciclo — a base da faixa, não o teto de gasto. */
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

/**
 * Um item da caixa de entrada da operação (migration 0010).
 *
 * **Não é a mesma coisa que `Solicitacao`**, e por isso tem tipo próprio. A
 * `Solicitacao` nasceu como o pedido que o cliente escreve; isto é o que o
 * ADR-0010 §7 manda sobrar para o operador depois que os níveis 1 e 2 fazem o
 * trabalho — baixa confiança, erro de plataforma, teto estourado, conta
 * suspensa, pedido sem ação mapeada. A maioria não tem autor humano nenhum.
 *
 * `contaId` é **nulo** para quem conversou com o agente e ainda não se
 * cadastrou (ADR-0014) — e é justamente quem mais pede para falar com gente.
 */
export type Excecao = {
  id: string;
  tipo: string;
  severidade: 'alta' | 'media' | 'baixa';
  resumo: string;
  detalhe: Record<string, unknown>;
  /** Nulo para contato que ainda não é cliente. */
  contaId: string | null;
  contatoId: string | null;
  /** Quantas vezes a mesma situação se repetiu. 1 é "aconteceu uma vez". */
  vezes: number;
  abertaEm: string;
  idadeEmHoras: number;
};

/**
 * Uma exceção no **histórico de uma conta** — aberta ou fechada.
 *
 * A `Excecao` acima é o item da caixa de entrada, e por isso não tem estado:
 * ali tudo está aberto. Aqui o estado é o que a linha do tempo desenha, e a
 * devolutiva vem junto do pedido — "por que isso foi recusado" é a pergunta
 * que traz o operador a esta tela, e a resposta a dois cliques de distância
 * vira uma ligação para o suporte.
 */
export type ExcecaoNoHistorico = Excecao & {
  estado: 'aberta' | 'resolvida' | 'dispensada';
  /** O que a equipe respondeu. Só existe depois de fechada — o banco exige. */
  devolutiva?: string;
  fechadaEm?: string;
  /** Quem fechou, por extenso. Ausente enquanto está aberta. */
  fechadaPor?: string;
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

export type Criativo = {
  id: string;
  contaId: string;
  nome: string;
  formato: 'quadrado' | 'retrato' | 'paisagem';
  aprovado: boolean;
  imagem: string;
};

/**
 * O que aconteceu com a intenção que o agente emitiu.
 *
 * **Seis, e cada um leva o operador a uma coisa diferente.** A tentação é
 * juntar `sem_efeito` com `falhou` — os dois "não aconteceram" —, e é
 * exatamente a junção que não se pode fazer: "o cliente disse não" é o
 * produto funcionando, "o agente errou" é alguém ter de olhar. Com um
 * desfecho só, a tela pareceria cheia de erro num dia em que só houve
 * cliente pensando.
 *
 * `bloqueada` é a política recusando por iniciativa do agente (ADR-0010).
 * Fica no tipo porque a Fase 7/8 a preenche — hoje o worker ainda não chama
 * o motor de autonomia, e a tela diz isso em vez de fingir.
 */
export type DesfechoDaIntencao =
  'executada' | 'em_curso' | 'aguardando' | 'sem_efeito' | 'falhou' | 'bloqueada';

export type EntradaDeAtividade = {
  id: string;
  contaId: string;
  agente: 'Estrategista' | 'Gestor de Mídia';
  acao: string;
  detalhe: string;
  quando: string;
  desfecho: DesfechoDaIntencao;
};

export type EntradaDeAuditoria = {
  id: string;
  /** Quem agiu, por extenso. "Sistema" no que acontece sem ninguém. */
  operador: string;
  /**
   * O papel de quem agiu, quando houve pessoa.
   *
   * Ausente no que o sistema fez sozinho — a exceção que o worker abre, a
   * conversa que o prazo devolve. Existe porque a trilha guarda ação de
   * cliente junto com ação de equipe, e uma linha de cliente lida como se
   * fosse da equipe é a leitura errada mais fácil de fazer nesta tela.
   */
  papel?: 'cliente' | 'operador' | 'admin';
  acao: string;
  /** O que foi tocado, por extenso: "Padaria Souza · Ajuste de verba". */
  alvo: string;
  quando: string;
  /**
   * A conta afetada, quando há uma.
   *
   * Existe para a auditoria **por conta** poder filtrar sem casar strings de
   * `alvo` — que é como o filtro quebra no dia em que alguém renomeia uma
   * conta. Ausente nas ações que não pertencem a nenhuma (criar operador,
   * mexer em curso).
   */
  contaId?: string;
};

export type Operador = {
  id: string;
  nome: string;
  email: string;
  papel: 'Operador' | 'Administrador';
  ultimoAcesso: string;
};

/** Espelha `LinhaDoCalculo` do design system, para o pacote não depender da UI. */
export type LinhaDoCalculo = { rotulo: string; valor: string; detalhe?: string };

/* ─────────────────────────── Cursos e aulas ────────────────────────────── */

/**
 * Rascunho ou publicado — e este estado existe **só no curso**.
 *
 * Três interruptores independentes (curso, módulo, aula) criam estados que
 * ninguém consegue raciocinar — aula publicada dentro de módulo rascunho
 * dentro de curso publicado — e transformam a regra "o cliente só vê o
 * publicado" num E de três fatores que vai ser errado em algum lugar. Com um
 * só, a regra é um filtro num lugar.
 *
 * O que se perde: não dá para preparar uma aula dentro de um curso já no ar.
 * Para um catálogo de meia dúzia de cursos isso não é problema real; se um dia
 * for, a saída é `Aula.publicada?: boolean` com padrão verdadeiro e **um**
 * ponto de filtro no seletor.
 */
export type EstadoDePublicacao = 'rascunho' | 'publicado';

export type Aula = {
  id: string;
  /**
   * Único dentro do **curso**, não do módulo — é o último pedaço da URL
   * `/aprender/{curso}/{aula}`.
   *
   * Por que não é único por módulo: o gestor pode mover uma aula de módulo, e
   * com o módulo na URL isso quebraria todo link já compartilhado. Fora da
   * URL, mover vira operação barata.
   */
  slug: string;
  titulo: string;
  /**
   * Número, e não a string pré-formatada que o resto deste pacote usa.
   *
   * A regra geral aqui é entregar o valor já formatado — dinheiro solto
   * convida alguém a somar em JavaScript. Duração é o caso inverso: a página
   * do curso precisa dizer "12 aulas · 1 h 48 min", e somar `"6 min"` é
   * impossível. Quem formata é a tela, com `formatarDuracao`.
   */
  duracaoEmMinutos: number;
  capa: string;
  /** Ausente = aula ainda sem vídeo. É um estado que o gestor mostra. */
  video?: string;
  resumo: string;
  pontos: string[];
};

export type Modulo = {
  id: string;
  titulo: string;
  resumo?: string;
  aulas: Aula[];
};

/**
 * Um curso com seus módulos e aulas **embutidos**, não ligados por id.
 *
 * Aqui é composição estrita — uma aula nunca pertence a
 * dois módulos, um módulo nunca pertence a dois cursos.
 *
 * O que embutir compra, e que é o motivo real da escolha: **a ordem vira
 * estrutura**. Não existe campo `posicao` em lugar nenhum; a ordem é a do
 * array, e a posição exibida é derivada do índice. Isso apaga a classe inteira
 * de bug "posições duplicadas ou com buraco" que um fixture escrito à mão com
 * dezenas de aulas produziria na primeira semana. No banco vira uma coluna
 * `ordem`, e o único lugar que sabe disso é o seletor.
 *
 * O custo — para editar uma aula é preciso descer curso → módulo → aula — fica
 * contido no reducer do gestor, e se paga uma vez só.
 */
export type Curso = {
  id: string;
  slug: string;
  titulo: string;
  descricao: string;
  /** 16/9 — o cartão nas prateleiras e na grade. */
  capa: string;
  /** 3/1 — a faixa do topo. É a proporção `capa` do design system. */
  banner: string;
  estado: EstadoDePublicacao;
  /**
   * ISO `AAAA-MM-DD`, divergindo do resto do pacote de propósito: a prateleira
   * "Adicionados recentemente" ordena por esta data, e `"há 3 dias"` não
   * ordena. Ausente enquanto rascunho.
   */
  publicadoEm?: string;
  atualizadoEm: string;
  modulos: Modulo[];
};

/**
 * O que o aluno já viu — e vive **fora** da aula, o que corrige o modelo
 * anterior (onde `concluidas`/`total` moravam dentro do que na prática era um
 * módulo).
 *
 * São donos diferentes: `Aula` é conteúdo autorado no gestor; progresso é do
 * aluno. Embutido, o gestor carregaria — e poderia editar — um campo que não é
 * dele. No banco a diferença é mais dura ainda: cursos, módulos e aulas são
 * tabelas globais sem `account_id`; progresso tem `account_id` e **exige**
 * política de RLS. Misturá-los num tipo só é como se erra.
 *
 * Lista de ids e não mapa de booleanos: ausência significa "não começou", que
 * é exatamente a forma do banco (uma linha por conclusão). Um
 * `Record<string, boolean>` inventaria a diferença entre `false` e ausente.
 */
export type ProgressoDoAluno = {
  contaId: string;
  aulasConcluidas: string[];
  /** A última aula aberta — o ponteiro do "continue de onde parou". */
  ultimaAula?: string;
};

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

/* ──────────────────────── Objetivo de campanha ─────────────────────────── */

/**
 * O que o dono do negócio quer conseguir — em português dele, com o objetivo
 * da plataforma guardado ao lado.
 *
 * **As duas coisas existem porque servem a leitores diferentes.** `rotulo` é o
 * que a pessoa lê e escolhe: "quero vender mais". `objetivoDaPlataforma` é o
 * que o Gestor de Mídia usa para configurar a campanha na Meta, e aparece na
 * tela como nota de rodapé — não para a pessoa decidir por ele, mas para ela
 * reconhecer o termo se já tiver visto em outro lugar.
 *
 * Traduzir num sentido só seria pior dos dois jeitos: mostrar "Conversões"
 * obriga o dono da padaria a aprender vocabulário de mídia antes de anunciar;
 * esconder o termo faz quem já sabe desconfiar de que a campanha não é real.
 */
export type ObjetivoDeCampanha = {
  id: string;
  rotulo: string;
  descricao: string;
  /** O nome que a Meta dá ao mesmo objetivo. */
  objetivoDaPlataforma: string;
  /** O que a campanha vai contar como resultado. */
  resultado: string;
};

/**
 * Um post que já existe no Instagram do negócio.
 *
 * Serve para a pessoa reaproveitar o que já publicou em vez de produzir arte
 * nova — e o que já teve engajamento orgânico costuma ser o melhor candidato a
 * virar anúncio. `curtidas` e `comentarios` existem para essa escolha ser
 * informada, não para virar métrica de campanha.
 */
export type PostDoInstagram = {
  id: string;
  imagem: string;
  legenda: string;
  publicadoEm: string;
  curtidas: number;
  comentarios: number;
};

/* ────────────────────────────── Planos ─────────────────────────────────── */

/**
 * Uma campanha **prevista** no plano de mídia, que ainda não existe na
 * plataforma.
 *
 * Não é `Campanha`: aquela tem id, estado, gasto e criativo, porque está no
 * ar. Esta é uma proposta — nome, quanto da verba leva, e **por quê**. A
 * justificativa é o que o Gestor de Mídia escreveu para o cliente decidir, e
 * sem ela o plano vira uma lista de números sem argumento.
 */
export type CampanhaPrevista = {
  nome: string;
  /** Já formatada: "R$ 800,00". */
  verba: string;
  /** Fatia da verba total do plano, de 0 a 100. */
  porcentagem: number;
  objetivo: string;
  justificativa: string;
};

/**
 * Quem assina um texto gerado.
 *
 * Os mesmos dois literais existem em `packages/ui`, no `BlocoDoAgente`, e a
 * duplicação é deliberada: o design system **não depende do domínio**, e
 * acoplá-lo para economizar uma linha seria pagar caro por pouco. O que impede
 * os dois de divergirem é um teste, não um import.
 */
export type Agente = 'Estrategista' | 'Gestor de Mídia';

/** O que o Gestor de Mídia propôs a partir do plano estratégico aprovado. */
export type PlanoDeMidia = {
  agente: Agente;
  /** Relativo, já formatado — "há 2 dias". */
  quando: string;
  resumo: string;
  campanhas: CampanhaPrevista[];
};

/* ─────────────────────── Relatório por período ─────────────────────────── */

export type PeriodoDeRelatorio = 'hoje' | '7dias' | '30dias' | 'mes';

/**
 * Os números de uma campanha **num recorte de tempo**.
 *
 * Vive fora de `Campanha` pelo mesmo motivo que o progresso do aluno vive fora
 * da aula: são coisas de donos diferentes. `Campanha` é configuração — nome,
 * verba, plataforma, estado —, e muda quando alguém decide mudar. Isto é
 * relatório: muda sozinho, o tempo todo, e depende de qual janela se está
 * olhando. Embutir um dentro do outro faria "a campanha" significar duas
 * coisas.
 *
 * No banco a separação é a mesma: uma tabela de campanha e uma de métricas
 * diárias, com a janela sendo um `where` sobre a data.
 */
export type MetricasDoPeriodo = {
  gasto: string;
  resultados: number;
  custoPorResultado: string;
  variacao?: { valor: string; sentido: 'subiu' | 'desceu'; leitura: 'boa' | 'ruim' };
  /** Quantas pessoas diferentes viram o anúncio. */
  alcance: number;
  /** Quantas vezes ele apareceu. Sempre ≥ `alcance`. */
  impressoes: number;
  cliques: number;
};

/**
 * Todas as métricas: por recorte de tempo, e dentro dele por campanha.
 *
 * Nessa ordem porque é a ordem da pergunta que a tela faz. Quem olha o
 * gerenciador escolhe um período e quer os números de todas as campanhas
 * naquela janela — o índice invertido obrigaria a varrer campanha por campanha
 * para montar a mesma resposta.
 *
 * Vive no domínio porque atravessa a fronteira: `_dados/` devolve, a página
 * passa por prop, e o componente de cliente consome. Declarado nos dois lados
 * seria o mesmo tipo em dois arquivos, livre para divergir sem ninguém notar.
 */
export type MetricasPorPeriodo = Record<PeriodoDeRelatorio, Record<string, MetricasDoPeriodo>>;

/**
 * As três leituras que se obtêm dividindo as métricas uma pela outra.
 *
 * Existem como função e não como campos no fixture por uma razão de
 * integridade: um `frequencia` guardado à mão poderia contradizer o
 * `impressoes / alcance` da mesma linha, e número de dinheiro que não bate com
 * a própria origem é o defeito mais difícil de perceber numa tela. Derivar é
 * a única forma de os dois nunca divergirem — é a mesma regra que faz o total
 * do resumo ser somado na tela em vez de guardado.
 *
 * **Por que estas três e não mais.** Cada uma responde a uma pergunta que muda
 * o que fazer:
 *
 * - `frequencia` acima de ~3 quer dizer que o anúncio está repetindo para as
 *   mesmas pessoas — é a causa mais comum de custo subindo sem nada ter
 *   mudado, e a saída é ampliar o público, não aumentar a verba.
 * - `ctr` baixo com alcance alto quer dizer que muita gente viu e ignorou: o
 *   problema é a arte ou a oferta, não o público.
 * - `conversao` baixa com `ctr` alto quer dizer que a promessa do anúncio não
 *   se cumpre depois do clique.
 *
 * Um CPM ou um CPC a mais não mudaria nenhuma decisão do dono da padaria, e o
 * piso de qualidade chama isso pelo nome: número que ocupa o lugar de um
 * número que decide.
 */
export type LeiturasDaCampanha = {
  /** Quantas vezes, em média, a mesma pessoa viu o anúncio. */
  frequencia: number;
  /** Fração de quem viu e clicou. 0–1. */
  ctr: number;
  /** Fração de quem clicou e virou resultado. 0–1. */
  conversao: number;
};

/* ────────────────────── Ciclo de investimento ──────────────────────────── */

/**
 * O estado do ciclo corrente — ADR-0009.
 *
 * **Em centavos, ao contrário do resto deste arquivo.** Os outros valores aqui
 * são `string` já formatada porque as telas só os exibem. Estes entram no
 * cálculo da taxa (`@marketize/core/taxa`), que trabalha em inteiro, e
 * convertê-los de "R$ 1.700,00" a cada render seria reintroduzir na borda o
 * float que o cálculo existe para evitar.
 */
export type CicloDeInvestimento = {
  /** "Setembro de 2026" — a mesma competência da tela de cobranças. */
  competencia: string;
  /** Verba declarada **e paga** no ciclo. */
  acumuladoTaxavel: number;
  /** Verba sem taxa já consumida no ciclo. */
  saldoConsumido: number;
  /** Taxa já cobrada no ciclo. */
  jaPago: number;
};

/**
 * Crédito de verba: gestão já paga, esperando ser usada.
 *
 * Não é saldo em dinheiro, e as três propriedades que o definem existem para
 * impedir essa leitura: tem validade, é consumido antes de qualquer cobrança
 * nova, e não é devolvido no encerramento (ADR-0009 §4).
 *
 * **Na tela chama-se "crédito de verba", e o termo foi escolhido contra dois
 * outros.** "Verba sem taxa" descreve o efeito e exige entender a taxa antes —
 * jargão nosso, não palavra de quem tem padaria. "Cashback" promete dinheiro
 * de volta, que é exatamente o que isto não é; e a palavra carrega a
 * expectativa de resgate, que o produto não cumpre.
 *
 * O nome do tipo continua `VerbaSemTaxa` porque é o que o cálculo faz com ele:
 * verba que não entra na base taxável. Renomear o tipo para acompanhar a tela
 * só trocaria onde a tradução acontece.
 */
export type VerbaSemTaxa = {
  /** Em centavos. */
  valor: number;
  /** De onde veio, em uma linha: "Sobra de agosto". */
  origem: string;
  /** DD/MM/AAAA. 90 dias a partir da apuração. */
  validoAte: string;
};
