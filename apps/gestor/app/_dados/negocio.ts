import 'server-only';

import { CAMPOS, ROTULOS, faltando, type CampoDoBriefing } from '@marketize/core/briefing';
import { contextoNoPainel, type ContextoNoPainel } from '@marketize/db';
import { banco } from './banco';
import { operadorDaSessao } from './excecoes';

/**
 * O contexto que os agentes leem antes de propor qualquer coisa.
 *
 * **Era `MARCA` e `OFERTAS` de fixture, e os dois tipos não existem no
 * produto.** A tela mostrava tom de voz, logo, Instagram e preço de produto —
 * nenhum desses campos é coletado em lugar nenhum. O que o agente realmente
 * junta são os oito campos de `Briefing`, gravados numa tabela **versionada**
 * (RF-08), e é isso que esta tela passa a mostrar: o que se sabe hoje, o que
 * ainda falta perguntar, e o que mudou de uma versão para a outra.
 *
 * `undefined` continua sendo um desfecho real: conta recém-criada ainda não
 * respondeu nada, e "esta conta não tem contexto" é informação, não falha.
 */

export type CampoNaTela = {
  campo: CampoDoBriefing;
  /** A pergunta como o agente a faz, com a inicial maiúscula para a tela. */
  rotulo: string;
  /** Já formatado — a verba vira `R$ 1.200`. Ausente quando ninguém respondeu. */
  valor?: string;
  /** `true` quando esta versão mudou o campo em relação à anterior. */
  mudou: boolean;
};

export type VersaoNaTela = {
  id: string;
  versao: number;
  origem: 'conversa' | 'portal';
  quando: string;
  campos: CampoNaTela[];
  /** Quantos campos esta versão mexeu. Zero na primeira, que é tudo novo. */
  mudancas: number;
};

export type PlanoNaTela = {
  estado: 'escrevendo' | 'pronto' | 'aprovado' | 'rejeitado' | 'falhou';
  resumo?: string;
  quando: string;
  /** A versão do briefing que o gerou, quando ela está no histórico mostrado. */
  versaoDoBriefing?: number;
  /** `true` quando o briefing mudou **depois** de o plano sair. */
  desatualizado: boolean;
};

export type ContextoDaConta = {
  versoes: VersaoNaTela[];
  /** O que o agente ainda não perguntou, na ordem em que vale a pena. */
  faltaPerguntar: Array<{ campo: CampoDoBriefing; rotulo: string }>;
  plano?: PlanoNaTela;
};

export async function contextoDaConta(contaId: string): Promise<ContextoDaConta | undefined> {
  const operador = await operadorDaSessao();
  if (operador === undefined) return undefined;

  const lido = await contextoNoPainel(banco(), operador, contaId);
  if (lido.versoes.length === 0 && lido.plano === undefined) return undefined;

  return paraTela(lido);
}

function paraTela(lido: ContextoNoPainel): ContextoDaConta {
  const corrente = lido.versoes[0];

  const versoes = lido.versoes.map((v, indice) => {
    // A anterior é a **próxima** na lista: ela vem da mais recente para a mais
    // antiga. A última do recorte não tem com quem comparar, e marcar tudo
    // como "mudou" ali seria inventar uma mudança que ninguém fez.
    const anterior = lido.versoes[indice + 1]?.dados;
    const campos = CAMPOS.map((campo) => {
      const valor = v.dados[campo];
      const mudou = anterior !== undefined && anterior[campo] !== valor;
      return {
        campo,
        rotulo: comMaiuscula(ROTULOS[campo]),
        ...(valor === null ? {} : { valor: formatar(campo, valor) }),
        mudou,
      };
    });

    return {
      id: v.id,
      versao: v.versao,
      origem: v.origem,
      quando: quando(v.criadoEm),
      campos,
      mudancas: campos.filter((c) => c.mudou).length,
    };
  });

  return {
    versoes,
    faltaPerguntar:
      corrente === undefined
        ? CAMPOS.map((campo) => ({ campo, rotulo: ROTULOS[campo] }))
        : faltando(corrente.dados).map((campo) => ({ campo, rotulo: ROTULOS[campo] })),
    ...(lido.plano === undefined
      ? {}
      : {
          plano: {
            estado: lido.plano.estado,
            ...(lido.plano.resumo === null ? {} : { resumo: lido.plano.resumo }),
            quando: quando(lido.plano.decididoEm ?? lido.plano.prontoEm ?? lido.plano.criadoEm),
            ...(lido.plano.versaoDoBriefing === undefined
              ? {}
              : { versaoDoBriefing: lido.plano.versaoDoBriefing }),
            // **A pergunta que traz o operador a esta tela.** "O anúncio não
            // combina mais com o negócio" quase sempre é isto: o cliente
            // contou algo novo depois de o plano ter saído, e ninguém gerou
            // outro.
            desatualizado:
              lido.plano.versaoDoBriefing !== undefined &&
              corrente !== undefined &&
              corrente.versao > lido.plano.versaoDoBriefing,
          },
        }),
  };
}

/**
 * A verba é o único campo numérico, e vira texto aqui.
 *
 * Em reais inteiros, sem centavos, porque é assim que ela é coletada — o
 * centavo não muda plano nenhum, e mostrar `R$ 1.200,00` sugeriria uma
 * precisão que a pergunta nunca teve.
 */
function formatar(campo: CampoDoBriefing, valor: string | number): string {
  if (campo !== 'verbaMensal') return String(valor);
  return Number(valor).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 0,
  });
}

function comMaiuscula(texto: string): string {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/**
 * Fuso fixado: a Hostinger roda em UTC, e uma versão gravada às 21h de São
 * Paulo apareceria como do dia seguinte.
 */
function quando(data: Date): string {
  return data.toLocaleString('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
