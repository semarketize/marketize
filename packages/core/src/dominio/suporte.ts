/**
 * O contrato da aba Suporte do gestor — o que a tela recebe.
 *
 * Datas em ISO, como em `Excecao`: atravessam a fronteira de servidor para
 * cliente sem virar objeto que o React não serializa. Quem monta isto é
 * `apps/gestor/app/_dados/conversas.ts`, a partir de `@marketize/db`.
 */

/** Os recortes da lista. A ordem é a do seletor: do que espera alguém para o que é só arquivo. */
export const FILTROS_DO_SUPORTE = [
  'todas',
  'pediram_gente',
  'com_a_equipe',
  'suspeitos',
  'clientes',
  'sem_cadastro',
  'bloqueados',
] as const;

export type FiltroDoSuporte = (typeof FILTROS_DO_SUPORTE)[number];

export type ContaNoSuporte = { id: string; nome: string };

export type ConversaNaListaDoSuporte = {
  contatoId: string;
  telefone: string;
  /** O nome do cadastro, ou o do perfil do WhatsApp. Nulo quando não há nenhum. */
  nome: string | null;
  cliente: boolean;
  contas: ContaNoSuporte[];
  ultima?: { papel: 'pessoa' | 'agente'; texto: string; em: string } | undefined;
  pediuPessoa: boolean;
  /** Quem da equipe está atendendo agora, se alguém está. */
  atendente?: string | undefined;
  suspeito: boolean;
  bloqueado: boolean;
};

export type FalaNoSuporte = {
  id: string;
  papel: 'pessoa' | 'agente';
  texto: string;
  em: string;
  /** Quem da equipe mandou pelo painel. Nulo na fala do agente. */
  equipe: string | null;
  /** O modelo que escreveu. Nulo nas frases fixas e na fala da equipe. */
  modelo: string | null;
  entrega: 'enviada' | 'entregue' | 'lida' | 'falhou' | null;
  entregaErro: string | null;
};

/** As marcas no meio da conversa: o que aconteceu fora das mensagens. */
export type EventoNoSuporte =
  | {
      tipo: 'excecao';
      em: string;
      tipoDaExcecao: string;
      resumo: string;
      estado: 'aberta' | 'resolvida' | 'dispensada';
    }
  | { tipo: 'assumida'; em: string; quem: string; motivo: string }
  | { tipo: 'devolvida'; em: string; peloPrazo: boolean }
  | { tipo: 'bloqueado'; em: string; motivo: string };

export type ConversaAbertaNoSuporte = {
  contatoId: string;
  telefone: string;
  nome: string | null;
  /** O nome que o WhatsApp entrega, quando difere do cadastro — ajuda a reconhecer a pessoa. */
  nomeDoPerfil: string | null;
  cliente: boolean;
  contas: ContaNoSuporte[];
  falas: FalaNoSuporte[];
  /** Verdadeiro quando a conversa tem mais falas do que as que vieram. */
  cortada: boolean;
  eventos: EventoNoSuporte[];
  atendimento?: { quem: string; motivo: string; desde: string; devolveEm: string } | undefined;
  bloqueio?:
    | {
        motivo: string;
        em: string;
        naMetaEm: string | null;
        metaRecusou: string | null;
        tentativas: number;
      }
    | undefined;
  /** O silêncio por suspeita de robô, se ainda estiver correndo. */
  silenciadoAte?: string | undefined;
  /** Há suspeita de robô aberta na fila. */
  suspeitaAberta: boolean;
  /** Até quando a Meta aceita texto livre nosso. Indefinido quando a pessoa nunca escreveu. */
  janelaAbertaAte?: string | undefined;
  primeiroContatoEm: string;
};
