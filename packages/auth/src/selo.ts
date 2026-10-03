import { createHmac, timingSafeEqual } from 'node:crypto';
import type { PortDeAutenticacao, Sessao, SessaoLida } from './port';

/**
 * A sessão como selo assinado — o adapter que o port descreve.
 *
 * Formato: `corpo.assinatura`, os dois em base64url. O corpo é JSON legível;
 * a assinatura é HMAC-SHA256 sobre ele.
 *
 * **O corpo não é segredo, e não precisa ser.** Ele diz quem é a pessoa e em
 * qual conta ela está — coisas que ela já sabe. O que a assinatura garante é
 * que ela não pode *mudar* esses valores: trocar o `accountId` para o de outro
 * negócio invalida o selo, e sem o selo válido o `comContexto()` nunca recebe
 * aquele id. Cifrar o corpo acrescentaria uma chave para administrar sem
 * fechar nenhum buraco.
 *
 * JWT faria o mesmo com mais superfície: algoritmo negociável no próprio
 * token, `alg: none` histórico, e uma biblioteca a mais. Aqui o algoritmo é
 * fixo no código e não há o que negociar.
 */

type Corpo = {
  u: string;
  a: string;
  p: Sessao['papel'];
  /** Emissão e expiração em segundos, para o corpo ficar curto. */
  em: number;
  ex: number;
};

const SEPARADOR = '.';

function base64url(valor: string): string {
  return Buffer.from(valor, 'utf8').toString('base64url');
}

function assinar(corpo: string, segredo: string): string {
  return createHmac('sha256', segredo).update(corpo).digest('base64url');
}

export class SegredoAusente extends Error {
  override readonly name = 'SegredoAusente';
  constructor() {
    super('SEGREDO_DA_SESSAO não está definida. Ver .env.example.');
  }
}

/**
 * 30 dias.
 *
 * Longo de propósito. Este público abre o portal uma vez por mês, quando o
 * agente manda um link — uma sessão de horas significaria pedir link novo toda
 * vez, e pedir link toda vez é o que faz alguém desistir de abrir. A renovação
 * deslizante estende enquanto houver uso, e ação sensível pede link novo de
 * qualquer jeito (ADR-0014 §4).
 */
export const VALIDADE_PADRAO_EM_DIAS = 30;

export function criarPortDeSessao({
  segredo,
  validadeEmDias = VALIDADE_PADRAO_EM_DIAS,
  agora = () => Date.now(),
}: {
  segredo: string;
  validadeEmDias?: number;
  /** Injetável para teste. */
  agora?: () => number;
}): PortDeAutenticacao {
  if (segredo.trim() === '') throw new SegredoAusente();

  return {
    selar(sessao: Sessao): string {
      const emitidaEm = Math.floor(agora() / 1000);
      const corpo: Corpo = {
        u: sessao.userId,
        a: sessao.accountId,
        p: sessao.papel,
        em: emitidaEm,
        ex: emitidaEm + validadeEmDias * 24 * 60 * 60,
      };

      const codificado = base64url(JSON.stringify(corpo));
      return `${codificado}${SEPARADOR}${assinar(codificado, segredo)}`;
    },

    abrir(selo: string): SessaoLida | undefined {
      const partes = selo.split(SEPARADOR);
      if (partes.length !== 2) return undefined;

      const [codificado, recebida] = partes;
      if (codificado === undefined || recebida === undefined) return undefined;

      // Comparação em tempo constante: `===` vaza, pelo tempo de resposta,
      // quantos bytes iniciais coincidiram, e é assim que se forja uma
      // assinatura por tentativa.
      const esperada = Buffer.from(assinar(codificado, segredo), 'base64url');
      const dada = Buffer.from(recebida, 'base64url');
      if (dada.length !== esperada.length) return undefined;
      if (!timingSafeEqual(dada, esperada)) return undefined;

      let corpo: Corpo;
      try {
        corpo = JSON.parse(Buffer.from(codificado, 'base64url').toString('utf8')) as Corpo;
      } catch {
        return undefined;
      }

      if (
        typeof corpo.u !== 'string' ||
        typeof corpo.a !== 'string' ||
        typeof corpo.em !== 'number' ||
        typeof corpo.ex !== 'number' ||
        !['cliente', 'operador', 'admin'].includes(corpo.p)
      ) {
        return undefined;
      }

      const agoraEmSegundos = Math.floor(agora() / 1000);
      if (corpo.ex <= agoraEmSegundos) return undefined;

      const metade = corpo.em + (corpo.ex - corpo.em) / 2;

      return {
        sessao: { userId: corpo.u, accountId: corpo.a, papel: corpo.p },
        emitidaEm: new Date(corpo.em * 1000),
        expiraEm: new Date(corpo.ex * 1000),
        valeRenovar: agoraEmSegundos >= metade,
      };
    },
  };
}
