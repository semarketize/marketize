/**
 * O motor de autonomia — ADR-0010, com a terceira origem.
 *
 * **Não é o motor completo da Fase 7.** Não há envelope por conta, dry-run nem
 * `action_id` aqui: isso continua sendo trabalho daquela fase. O que este
 * módulo entrega é o parâmetro que faltava para o painel do gestor conseguir
 * escrever — a *origem* do pedido —, e as duas guardas que ela exige.
 *
 * O ADR-0010 fixou a distinção que o modelo anterior não fazia: o invariante do
 * ADR-0006 existe para impedir **a máquina** de decidir sozinha sobre o
 * dinheiro de outra pessoa, não para impedir **a pessoa** de decidir sobre o
 * próprio. Separar quem decide de quem executa fez aparecer o nível 2. Esta
 * implementação acrescenta o terceiro caso: quando quem decide é a operação.
 *
 * | Origem | Quem decide | O que a decisão exige |
 * |---|---|---|
 * | `agente` | o agente | estar dentro do envelope (Fase 7) |
 * | `cliente` | o cliente | nada além de ser um pedido dele |
 * | `operador` | a operação | **motivo escrito**, e `admin` no que move dinheiro |
 *
 * O motor é puro de propósito: ele não lê banco, não chama Meta e não audita.
 * Quem executa é o código que o chama, e é lá que a auditoria acontece na
 * mesma transação da escrita.
 */

export type Origem = 'agente' | 'cliente' | 'operador';

export type PapelDeOperador = 'operador' | 'admin';

export type Acao =
  // Campanha
  | 'criar_campanha'
  | 'pausar_campanha'
  | 'retomar_campanha'
  | 'alterar_publico'
  | 'trocar_criativo'
  | 'alterar_verba'
  | 'cancelar_proposta'
  // Conversa e entrada
  | 'mandar_mensagem'
  | 'assumir_conversa'
  | 'reenviar_codigo'
  | 'destravar_entrada'
  | 'corrigir_cadastro'
  | 'bloquear_numero'
  | 'desbloquear_numero'
  // Operação
  | 'resolver_excecao'
  | 'pausar_escrita_global'
  | 'retomar_escrita_global'
  // Equipe — quem entra no painel
  | 'dar_acesso_ao_painel'
  | 'tirar_acesso_ao_painel'
  // Dinheiro e irreversível
  | 'estornar_taxa'
  | 'lancar_credito'
  | 'confirmar_pagamento'
  | 'anonimizar_conta';

/**
 * O que o produto sabe sobre a conta no momento da decisão.
 *
 * Vem de `controles_da_conta` e de `controles_globais`, lidos por quem chama.
 * O motor não busca: receber o estado é o que o mantém puro e testável sem
 * banco.
 */
export type EstadoDosControles = {
  /** `controles_da_conta.escrita_pausada` — o interruptor desta conta. */
  escritaPausadaNaConta: boolean;
  /** `controles_globais.escrita_pausada` — o KillSwitch. */
  escritaPausadaNaPlataforma: boolean;
};

export type MotivoDaRecusa =
  /** O invariante do ADR-0006: o agente não mexe em público nem em criativo. */
  | 'bloqueado_para_o_agente'
  /** Esta origem não pede esta ação. Cliente não estorna taxa, operador não dá SIM. */
  | 'origem_nao_pede_esta_acao'
  | 'escrita_pausada_na_conta'
  | 'escrita_pausada_na_plataforma'
  /** Operador sem motivo escrito. Ação de operador sem motivo é ação sem autor. */
  | 'motivo_obrigatorio'
  /** Dinheiro ou irreversível pede `admin`, não `operador`. */
  | 'exige_admin';

export type Decisao = { pode: true } | { pode: false; porque: MotivoDaRecusa; explicacao: string };

/**
 * **O invariante, fora da tabela de política de propósito.**
 *
 * O ADR-0010 §2 diz que o motor "continua recusando a configuração que tente
 * liberá-los". Uma lista que mora na mesma tabela que a política não consegue
 * fazer isso: quem adultera a política adultera a lista junto. Então esta
 * fica aqui, consultada **antes** da política, e é o que torna a recusa
 * independente de configuração.
 *
 * As duas trancas se distinguem na resposta: adulterar a política e pedir
 * `alterar_publico` como agente devolve `bloqueado_para_o_agente`, desta
 * guarda, e não `origem_nao_pede_esta_acao`, da tabela.
 */
const NUNCA_POR_INICIATIVA_DO_AGENTE: readonly Acao[] = ['alterar_publico', 'trocar_criativo'];

export type Regra = {
  /** Quem pode pedir. */
  origens: readonly Origem[];
  /**
   * O interruptor segura esta ação?
   *
   * Falso para o que *reduz* risco. **Pausar passa sempre**, e isso é
   * deliberado: o interruptor existe para parar o que gasta, e um interruptor
   * que impedisse de pausar seria um interruptor que piora a emergência que
   * ele deveria conter. A mesma decisão já está em `worker/campanha.ts:858`.
   */
  seguraNoInterruptor: boolean;
  /** Move dinheiro ou não tem volta: pede `admin`. */
  exigeAdmin: boolean;
};

export const REGRAS: Readonly<Record<Acao, Regra>> = {
  // --- Campanha ---
  // O cliente "cria" dando o SIM a uma proposta; o agente, dentro do envelope
  // (desligado no beta, ADR-0020 §5). O operador **não** cria: subir campanha
  // no nome de alguém que não pediu é a ação que nenhuma devolutiva conserta.
  criar_campanha: { origens: ['agente', 'cliente'], seguraNoInterruptor: true, exigeAdmin: false },
  pausar_campanha: {
    origens: ['agente', 'cliente', 'operador'],
    seguraNoInterruptor: false,
    exigeAdmin: false,
  },
  retomar_campanha: {
    origens: ['cliente', 'operador'],
    seguraNoInterruptor: true,
    exigeAdmin: false,
  },
  // Nível 2 do ADR-0010: elegíveis quando a origem é o cliente, e o diff
  // confirmado é a condição que torna isso aceitável. Por iniciativa do
  // agente, a guarda acima recusa antes de chegar aqui.
  alterar_publico: { origens: ['cliente'], seguraNoInterruptor: true, exigeAdmin: false },
  trocar_criativo: { origens: ['cliente'], seguraNoInterruptor: true, exigeAdmin: false },
  alterar_verba: { origens: ['cliente'], seguraNoInterruptor: true, exigeAdmin: false },
  cancelar_proposta: {
    origens: ['cliente', 'operador'],
    seguraNoInterruptor: false,
    exigeAdmin: false,
  },

  // --- Conversa e entrada ---
  // Nada aqui gasta dinheiro nem toca a Meta, então o interruptor não segura:
  // conta com a escrita pausada é justamente a que mais precisa de alguém
  // conversando com ela.
  mandar_mensagem: { origens: ['operador'], seguraNoInterruptor: false, exigeAdmin: false },
  assumir_conversa: { origens: ['operador'], seguraNoInterruptor: false, exigeAdmin: false },
  reenviar_codigo: { origens: ['operador'], seguraNoInterruptor: false, exigeAdmin: false },
  destravar_entrada: { origens: ['operador'], seguraNoInterruptor: false, exigeAdmin: false },
  corrigir_cadastro: { origens: ['operador'], seguraNoInterruptor: false, exigeAdmin: false },
  // **Só de gente, nunca do agente nem do código** (migration 0014). O worker
  // silencia por suspeita e o silêncio vence sozinho; o bloqueio é de vez, e
  // calar de vez uma pessoa de verdade é perder um cliente. Não pede admin:
  // quem lê a fila na hora do laço é quem precisa conseguir parar o gasto.
  bloquear_numero: { origens: ['operador'], seguraNoInterruptor: false, exigeAdmin: false },
  // Desbloquear tem a mesma regra: errar um bloqueio é o caso que este caminho
  // existe para consertar, e quem errou precisa conseguir desfazer na hora.
  desbloquear_numero: { origens: ['operador'], seguraNoInterruptor: false, exigeAdmin: false },

  // --- Operação ---
  resolver_excecao: { origens: ['operador'], seguraNoInterruptor: false, exigeAdmin: false },
  // **Pausar não pede admin; retomar pede.** A assimetria é o ponto: quem
  // está com o celular na mão numa emergência precisa conseguir parar, e
  // quem religa a escrita de toda a plataforma está decidindo que a
  // emergência acabou. Errar para o lado de parar é de graça.
  pausar_escrita_global: { origens: ['operador'], seguraNoInterruptor: false, exigeAdmin: false },
  retomar_escrita_global: { origens: ['operador'], seguraNoInterruptor: false, exigeAdmin: true },

  // --- Equipe ---
  // **As duas pedem `admin`, e aqui não há a assimetria do interruptor.** Lá,
  // parar é de graça e religar é decisão; aqui as duas direções movem o mesmo
  // poder: dar acesso cria alguém que lê todo cliente, e tirar acesso pode
  // deixar a operação sem quem desbloqueie. O interruptor não segura nenhuma —
  // plataforma parada é exatamente quando alguém precisa entrar para ajudar.
  dar_acesso_ao_painel: { origens: ['operador'], seguraNoInterruptor: false, exigeAdmin: true },
  tirar_acesso_ao_painel: { origens: ['operador'], seguraNoInterruptor: false, exigeAdmin: true },

  // --- Dinheiro e irreversível ---
  estornar_taxa: { origens: ['operador'], seguraNoInterruptor: false, exigeAdmin: true },
  lancar_credito: { origens: ['operador'], seguraNoInterruptor: false, exigeAdmin: true },
  // Fura a confirmação pelo webhook, e por isso é a mais vigiada das três.
  // O invariante continua valendo onde ele importa — nenhum caminho vindo do
  // cliente —, e o registro guarda que foi operador e não o Asaas.
  confirmar_pagamento: { origens: ['operador'], seguraNoInterruptor: false, exigeAdmin: true },
  anonimizar_conta: { origens: ['operador'], seguraNoInterruptor: false, exigeAdmin: true },
};

export type PedidoDeAcao = {
  acao: Acao;
  origem: Origem;
  controles: EstadoDosControles;
  /** Só quando a origem é `operador`. */
  papel?: PapelDeOperador | undefined;
  /** Só quando a origem é `operador`. Vazio ou só espaço conta como ausente. */
  motivo?: string | undefined;
};

function recusa(porque: MotivoDaRecusa, explicacao: string): Decisao {
  return { pode: false, porque, explicacao };
}

/**
 * Avalia um pedido.
 *
 * `politica` existe para duas coisas, e as duas importam. A primeira é poder
 * **provar** que a guarda do ADR-0006 não depende de configuração: o teste
 * passa uma política adulterada que libera `alterar_publico` para o agente, e
 * a recusa tem de continuar vindo. A segunda é a Fase 7, onde a política deixa
 * de ser constante e passa a ser lida por conta — e aí este parâmetro é por
 * onde ela entra, sem o motor mudar de forma.
 */
export function avaliar(
  pedido: PedidoDeAcao,
  politica: Readonly<Record<Acao, Regra>> = REGRAS,
): Decisao {
  const { acao, origem, controles } = pedido;

  // Tranca 1 — o invariante, antes de qualquer política.
  if (origem === 'agente' && NUNCA_POR_INICIATIVA_DO_AGENTE.includes(acao)) {
    return recusa(
      'bloqueado_para_o_agente',
      `O agente não pode ${acao} por iniciativa própria (ADR-0006). O pedido tem de vir do cliente.`,
    );
  }

  const regra = politica[acao];

  // Tranca 2 — a política.
  if (!regra.origens.includes(origem)) {
    return recusa('origem_nao_pede_esta_acao', `${acao} não é uma ação de origem ${origem}.`);
  }

  if (regra.seguraNoInterruptor) {
    if (controles.escritaPausadaNaPlataforma) {
      return recusa(
        'escrita_pausada_na_plataforma',
        'A escrita está pausada em todas as contas. Solte o interruptor geral antes.',
      );
    }
    if (controles.escritaPausadaNaConta) {
      return recusa(
        'escrita_pausada_na_conta',
        'A escrita está pausada nesta conta. Solte o interruptor da conta antes.',
      );
    }
  }

  if (origem === 'operador') {
    // **Motivo obrigatório.** O painel inteiro escreve sobre a conta de
    // outra pessoa, e a trilha de auditoria responde "quem mexeu aqui?". Sem
    // motivo ela responde pela metade: diz quem e o quê, nunca por quê — que
    // é a pergunta que se faz três meses depois.
    if (pedido.motivo === undefined || pedido.motivo.trim() === '') {
      return recusa('motivo_obrigatorio', `Escreva por que você vai ${acao}.`);
    }
    if (regra.exigeAdmin && pedido.papel !== 'admin') {
      return recusa(
        'exige_admin',
        `${acao} move dinheiro ou não tem volta, e pede papel de administrador.`,
      );
    }
  }

  return { pode: true };
}

/** Atalho para quem só precisa do booleano. A recusa continua disponível em `avaliar`. */
export function pode(pedido: PedidoDeAcao): boolean {
  return avaliar(pedido).pode;
}
