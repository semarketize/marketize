import { abrirExcecao, type Banco, type NovaExcecao } from '@marketize/db';

/**
 * As situações em que o produto promete gente — num lugar só.
 *
 * **Por que um catálogo e não `abrirExcecao` espalhado.** As chaves decidem o
 * que é "a mesma situação de novo" e o que é problema novo. Montadas em quinze
 * pontos diferentes, duas acabariam colidindo — e uma colisão de chave faz
 * dois problemas distintos virarem um, com o segundo texto perdido. Aqui elas
 * ficam lado a lado, onde a colisão se lê.
 *
 * As do portal (`pedido_de_ajuda`, `conexao_travada`) ficam no app do cliente,
 * e não aqui, porque este módulo é do worker. Colidir é impossível por
 * construção: toda chave começa pelo tipo, e os tipos dos dois lados são
 * disjuntos.
 *
 * **Nada aqui estoura para quem chamou.** Uma falha ao registrar a exceção não
 * pode engolir a resposta ao cliente: ele está esperando uma frase, e o aviso
 * ao operador é o segundo dever, não o primeiro. Falha vira linha de log com
 * marca fácil de procurar.
 */

type Dono = {
  /** Nulo para quem conversou e não se cadastrou — e é quem mais pede pessoa. */
  accountId?: string | undefined;
  contatoId?: string | undefined;
};

async function registrar(banco: Banco, nova: NovaExcecao): Promise<void> {
  try {
    await abrirExcecao(banco, nova);
  } catch (erro) {
    console.error(
      `[excecao:falhou] não consegui abrir "${nova.chave}": ${
        erro instanceof Error ? erro.message : String(erro)
      }`,
    );
  }
}

/** O dono da exceção, preferindo a conta quando existe — é por ela que a fila agrupa. */
function chaveDoDono(dono: Dono): string {
  return dono.accountId ?? dono.contatoId ?? 'sem-dono';
}

// ---------------------------------------------------------------------------
// Da conversa
// ---------------------------------------------------------------------------

/**
 * "Sua conta está suspensa no momento. Alguém da equipe já foi avisado."
 * (`conversa.ts`) — agora alguém é avisado de verdade.
 */
export async function contaSuspensa(
  banco: Banco,
  dono: Dono & { nome: string | null },
): Promise<void> {
  await registrar(banco, {
    chave: `conta_suspensa:${chaveDoDono(dono)}`,
    tipo: 'conta_suspensa',
    severidade: 'alta',
    resumo: `${dono.nome ?? 'Alguém'} escreveu, e a conta está suspensa`,
    accountId: dono.accountId,
    contatoId: dono.contatoId,
  });
}

/**
 * "Ainda estou aprendendo a responder por aqui — a equipe foi avisada."
 *
 * Em produção esta é a frase que todo mundo ouve enquanto não há crédito no
 * OpenRouter (L3). Uma linha por contato, e não uma global: a global diria
 * "o agente está mudo", e o que o operador precisa saber é **para quem**
 * ligar de volta.
 *
 * Cliente é severidade alta e quem só conversou é baixa, porque o primeiro já
 * confiou no produto e o segundo ainda está decidindo.
 */
export async function agenteSemModelo(
  banco: Banco,
  dono: Dono & { nome: string | null; ehCliente: boolean },
): Promise<void> {
  await registrar(banco, {
    chave: `agente_sem_modelo:${chaveDoDono(dono)}`,
    tipo: 'agente_sem_modelo',
    severidade: dono.ehCliente ? 'alta' : 'baixa',
    resumo: `${dono.nome ?? 'Alguém'} está conversando com as frases fixas — o modelo não respondeu`,
    accountId: dono.accountId,
    contatoId: dono.contatoId,
  });
}

/**
 * O agente parou de responder a este número: parece robô (`robos.ts`).
 *
 * **A fila é o caminho de volta de quem foi silenciado por engano.** O
 * silêncio vence sozinho, mas uma pessoa de verdade calada por seis horas
 * precisa de alguém olhando antes disso — e o robô de verdade precisa de
 * alguém que aperte "Bloquear", porque o código nunca bloqueia de vez.
 *
 * **O número vai sempre, com ou sem conta**, ao contrário de `pediuPessoa`:
 * aqui ele é o assunto da decisão. É o número que se bloqueia.
 *
 * Chave pelo contato, e não pela conta: o bloqueio é do número.
 */
export async function suspeitoDeRobo(
  banco: Banco,
  dono: Dono & {
    contatoId: string;
    nome: string | null;
    ehCliente: boolean;
    telefone: string;
    mensagem: string | undefined;
    motivo: string;
  },
): Promise<void> {
  await registrar(banco, {
    chave: `suspeito_de_robo:${dono.contatoId}`,
    tipo: 'suspeito_de_robo',
    // Cliente calado é cliente sem atendimento: alta. Quem só conversou pode
    // esperar o operador olhar a fila.
    severidade: dono.ehCliente ? 'alta' : 'media',
    resumo: `${dono.nome ?? 'Um número'} parece um robô, e o agente parou de responder`,
    detalhe: {
      motivo: dono.motivo,
      ...(dono.mensagem === undefined ? {} : { mensagem: dono.mensagem }),
      telefone: dono.telefone,
    },
    accountId: dono.accountId,
    contatoId: dono.contatoId,
  });
}

/**
 * A pessoa pediu para falar com alguém.
 *
 * Era `console.warn` em `webhook.ts:426`, com o comentário "sem fila de
 * atendimento humano ainda: a linha de log é o aviso". A fila existe agora.
 */
export async function pediuPessoa(
  banco: Banco,
  dono: Dono & { nome: string | null; mensagem: string; telefone: string },
): Promise<void> {
  await registrar(banco, {
    chave: `pediu_pessoa:${chaveDoDono(dono)}`,
    tipo: 'pediu_pessoa',
    severidade: 'alta',
    resumo: `${dono.nome ?? 'Alguém'} pediu para falar com a equipe`,
    detalhe: {
      mensagem: dono.mensagem,
      // **O número só entra quando não há conta**, e é por necessidade: sem
      // conta não há tela de conversa no painel, e o WhatsApp é o único
      // caminho de volta. Com conta, o painel chega pela conversa e guardar o
      // número aqui seria copiar dado pessoal para um lugar a mais sem ganho.
      ...(dono.accountId === undefined ? { telefone: dono.telefone } : {}),
    },
    accountId: dono.accountId,
    contatoId: dono.contatoId,
  });
}

/**
 * O modelo afirmou ter feito algo que só o nosso código faz.
 *
 * `afirmaExecucao` (`packages/agents/src/conversa.ts:342`) detecta "subi",
 * "pausei", "cobrei" e decidiu **não bloquear** — a resposta já foi boa o
 * bastante para ser mandada, e segurá-la deixaria a pessoa sem resposta por
 * causa de uma palavra. Mas o cliente acabou de ler que algo aconteceu, e
 * nada aconteceu: alguém precisa saber antes de ele cobrar o resultado.
 */
export async function agenteAfirmouExecucao(
  banco: Banco,
  dono: Dono & { texto: string },
): Promise<void> {
  await registrar(banco, {
    chave: `agente_afirmou_execucao:${chaveDoDono(dono)}`,
    tipo: 'agente_afirmou_execucao',
    severidade: 'alta',
    resumo: 'O agente disse ter executado algo que ele não executa',
    detalhe: { resposta: dono.texto },
    accountId: dono.accountId,
    contatoId: dono.contatoId,
  });
}

/** O Estrategista falhou. `falharPlano` gravava o estado e ninguém era avisado. */
export async function planoFalhou(
  banco: Banco,
  dono: Dono & { negocio: string; motivo: string },
): Promise<void> {
  await registrar(banco, {
    chave: `plano_falhou:${chaveDoDono(dono)}`,
    tipo: 'plano_falhou',
    severidade: 'media',
    resumo: `O plano estratégico da ${dono.negocio} não saiu`,
    detalhe: { motivo: dono.motivo },
    accountId: dono.accountId,
    contatoId: dono.contatoId,
  });
}

// ---------------------------------------------------------------------------
// Do pedido de campanha
// ---------------------------------------------------------------------------

/** "A criação de campanhas está pausada agora. A equipe já foi avisada." */
export async function escritaPausada(
  banco: Banco,
  dono: Dono & { negocio: string; oQuePediu: 'criar' | 'alterar' },
): Promise<void> {
  await registrar(banco, {
    chave: `escrita_pausada:${chaveDoDono(dono)}`,
    tipo: 'escrita_pausada',
    severidade: 'media',
    resumo: `A ${dono.negocio} tentou ${dono.oQuePediu === 'criar' ? 'subir campanha' : 'alterar a campanha'} com a escrita pausada`,
    detalhe: { pedido: dono.oQuePediu },
    accountId: dono.accountId,
    contatoId: dono.contatoId,
  });
}

/** "Falta a cobrança da taxa — e ela ainda não está ligada por aqui." */
export async function cobrancaDesligada(
  banco: Banco,
  dono: Dono & { negocio: string },
): Promise<void> {
  await registrar(banco, {
    chave: `cobranca_desligada:${chaveDoDono(dono)}`,
    tipo: 'cobranca_desligada',
    severidade: 'alta',
    resumo: `A ${dono.negocio} quer subir campanha e a cobrança não está ligada`,
    accountId: dono.accountId,
    contatoId: dono.contatoId,
  });
}

/** Acima de R$ 1.000.000 no ciclo a taxa é negociada caso a caso (ADR-0009). */
export async function taxaNegociada(
  banco: Banco,
  dono: Dono & { negocio: string; verbaEmCentavos: number },
): Promise<void> {
  await registrar(banco, {
    chave: `taxa_negociada:${chaveDoDono(dono)}`,
    tipo: 'taxa_negociada',
    severidade: 'alta',
    resumo: `A ${dono.negocio} declarou verba acima de R$ 1 milhão — taxa a negociar`,
    detalhe: { verbaEmCentavos: dono.verbaEmCentavos },
    accountId: dono.accountId,
    contatoId: dono.contatoId,
  });
}

/**
 * Falta CPF ou CNPJ para o Asaas gerar a cobrança.
 *
 * O cliente **não consegue consertar sozinho**: o portal manda "fale com a
 * equipe" (`ControlesDaConta.tsx:88`). Sem esta exceção, ele fica esperando
 * uma equipe que não sabe que ele existe.
 */
export async function cadastroIncompleto(
  banco: Banco,
  dono: Dono & { negocio: string },
): Promise<void> {
  await registrar(banco, {
    chave: `cadastro_incompleto:${chaveDoDono(dono)}`,
    tipo: 'cadastro_incompleto',
    severidade: 'alta',
    resumo: `A ${dono.negocio} não tem CPF nem CNPJ no cadastro, e o PIX depende disso`,
    accountId: dono.accountId,
    contatoId: dono.contatoId,
  });
}

// ---------------------------------------------------------------------------
// Da subida e do dinheiro
// ---------------------------------------------------------------------------

/** A campanha não subiu. Nada foi ligado nem gasto, e alguém precisa olhar. */
export async function campanhaFalhou(
  banco: Banco,
  dono: Dono & { negocio: string; erro: string; campanhaId?: string | undefined },
): Promise<void> {
  await registrar(banco, {
    chave: `campanha_falhou:${chaveDoDono(dono)}`,
    tipo: 'campanha_falhou',
    severidade: 'alta',
    resumo: `A campanha da ${dono.negocio} não subiu`,
    detalhe: {
      erro: dono.erro,
      ...(dono.campanhaId === undefined ? {} : { campanhaId: dono.campanhaId }),
    },
    accountId: dono.accountId,
    contatoId: dono.contatoId,
  });
}

/**
 * A Meta gravou um orçamento diferente do combinado, e o código parou antes de
 * ligar — é a trava do ADR-0009 funcionando. O ADR-0020 §6 já dizia que neste
 * caso "o operador é avisado"; até aqui, não era.
 */
export async function tetoNaoConfere(
  banco: Banco,
  dono: Dono & { negocio: string; detalhe: Record<string, unknown> },
): Promise<void> {
  await registrar(banco, {
    chave: `teto_nao_confere:${chaveDoDono(dono)}`,
    tipo: 'teto_nao_confere',
    severidade: 'alta',
    resumo: `A Meta gravou outro orçamento na ${dono.negocio} — parei antes de ligar`,
    detalhe: dono.detalhe,
    accountId: dono.accountId,
    contatoId: dono.contatoId,
  });
}

/**
 * "A equipe vai devolver os R$ X da taxa."
 *
 * A devolução automática existe (`devolverTaxa`), mas quando ela própria falha
 * o código "grita no log com o id da cobrança" — e a frase ao cliente promete
 * a equipe. Esta é a exceção que faz a promessa valer.
 */
export async function taxaADevolver(
  banco: Banco,
  dono: Dono & { negocio: string; cobrancaId: string; valorEmCentavos: number; porque: string },
): Promise<void> {
  await registrar(banco, {
    chave: `taxa_a_devolver:${dono.cobrancaId}`,
    tipo: 'taxa_a_devolver',
    severidade: 'alta',
    resumo: `A taxa da ${dono.negocio} precisa voltar, e a devolução automática não deu conta`,
    detalhe: {
      cobrancaId: dono.cobrancaId,
      valorEmCentavos: dono.valorEmCentavos,
      porque: dono.porque,
    },
    accountId: dono.accountId,
    contatoId: dono.contatoId,
  });
}

// ---------------------------------------------------------------------------
// Da conexão com a Meta
// ---------------------------------------------------------------------------

/**
 * O token vence em menos de uma semana.
 *
 * O token da Meta é de 60 dias, `estender()` existe em `packages/ads` e **nunca
 * é chamado** (`tasks/todo.md:291`). Quando ele vence a campanha para de
 * veicular, e a tela do cliente continua dizendo "Conectada" em JSX fixo. Sem
 * este aviso, o primeiro sinal é o cliente reclamando que o anúncio sumiu.
 *
 * A chave inclui o dia do vencimento, então renovar e vencer de novo depois
 * abre exceção nova em vez de reabrir a antiga.
 */
export async function tokenVencendo(
  banco: Banco,
  dono: Dono & { negocio: string; expiraEm: Date; diasQueFaltam: number },
): Promise<void> {
  await registrar(banco, {
    chave: `token_vencendo:${chaveDoDono(dono)}:${dono.expiraEm.toISOString().slice(0, 10)}`,
    tipo: 'token_vencendo',
    severidade: 'media',
    resumo: `O acesso da ${dono.negocio} à Meta vence em ${String(dono.diasQueFaltam)} dia(s)`,
    detalhe: { expiraEm: dono.expiraEm.toISOString(), diasQueFaltam: dono.diasQueFaltam },
    accountId: dono.accountId,
    contatoId: dono.contatoId,
  });
}

/** O token venceu. A campanha parou de veicular e o cliente ainda não sabe. */
export async function tokenVencido(banco: Banco, dono: Dono & { negocio: string }): Promise<void> {
  await registrar(banco, {
    chave: `token_vencido:${chaveDoDono(dono)}`,
    tipo: 'token_vencido',
    severidade: 'alta',
    resumo: `O acesso da ${dono.negocio} à Meta venceu — a campanha pode ter parado`,
    accountId: dono.accountId,
    contatoId: dono.contatoId,
  });
}

/**
 * Uma mensagem nossa não chegou no telefone da pessoa.
 *
 * **O cliente não sabe que perdeu nada.** Para ele a Marketize simplesmente
 * parou de responder — e a mensagem perdida é, com frequência, justamente a
 * que destrava o próximo passo: o link de conectar a conta, o código do PIX.
 *
 * A chave inclui o código do erro, não só o dono: 131036 num aparelho só e
 * 131026 de número inválido pedem ações diferentes, e juntá-los na mesma linha
 * da fila esconderia a segunda. O trecho do texto entra no detalhe porque é o
 * que diz **qual** mensagem se perdeu, que é a primeira pergunta de quem abre.
 */
export async function mensagemNaoChegou(
  banco: Banco,
  dono: Dono & { texto: string; codigo: number; motivo: string },
): Promise<void> {
  await registrar(banco, {
    chave: `mensagem_nao_chegou:${chaveDoDono(dono)}:${String(dono.codigo)}`,
    tipo: 'mensagem_nao_chegou',
    severidade: 'alta',
    /*
      O resumo diz o que o rótulo do tipo **não** diz. "A Meta não entregou uma
      mensagem nossa" já é o rótulo no cartão; repetir isso aqui gastaria a
      linha mais visível da fila com a informação que o operador acabou de ler.
      O que ele quer de relance é **qual** mensagem se perdeu.
    */
    resumo: `Erro ${String(dono.codigo)} — não chegou: "${primeiraLinha(dono.texto, 70)}"`,
    /*
      As duas chaves são nomeadas pelo que significam, não pelo que são.
      `mensagem` já quer dizer "o que a **pessoa** escreveu" em `pediu_pessoa`,
      e reaproveitá-la aqui para o que **a gente** mandou faria o rótulo do
      cartão mentir em metade da fila.
    */
    detalhe: {
      oQueAMetaDisse: dono.motivo,
      oQueNaoChegou: dono.texto.slice(0, 300),
    },
    accountId: dono.accountId,
    contatoId: dono.contatoId,
  });
}

/** O começo de um texto, numa linha, para caber no resumo da fila. */
function primeiraLinha(texto: string, limite: number): string {
  const limpo = texto.replace(/\s+/g, ' ').trim();
  return limpo.length <= limite ? limpo : `${limpo.slice(0, limite - 1).trimEnd()}…`;
}
