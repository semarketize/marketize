import 'server-only';

import {
  FalhaDeEnvio,
  enviarCodigoDeVerificacao,
  type CodigoEnviado,
  type ConfiguracaoDeEnvio,
} from '@marketize/whatsapp';

/**
 * As chaves de envio do WhatsApp, lidas num lugar só.
 *
 * O portal manda mensagem em dois momentos — o código de entrar e o de
 * cadastrar —, e os dois precisam do mesmo número e do mesmo token.
 */
export function configuracaoDeEnvio(): ConfiguracaoDeEnvio {
  return {
    phoneNumberId: process.env['WHATSAPP_PHONE_NUMBER_ID'] ?? '',
    token: process.env['WHATSAPP_TOKEN'] ?? '',
    versao: process.env['WHATSAPP_VERSAO'] ?? 'v23.0',
  };
}

export type EnvioDoCodigo =
  | { tipo: 'enviado'; envio: CodigoEnviado }
  /** O defeito é nosso: falta a chave no ambiente, ou a Meta recusou o nosso token. */
  | { tipo: 'fora_do_ar' }
  /** A Meta recusou o envio para este número. */
  | { tipo: 'recusado' };

/**
 * Manda o código de seis números e diz o que aconteceu. **Nunca estoura.**
 *
 * Separa o defeito nosso do problema com o número: em 12/10/2026 o site estava
 * sem as chaves do WhatsApp, e a tela dizia à pessoa para conferir o número —
 * que estava certo. Quem falha por configuração ouve que o envio está fora do
 * ar, e o log grita o nome da variável que falta.
 *
 * Fora de produção, envio que falha imprime o código no terminal e conta como
 * enviado: o `pnpm dev:completo` sobe sem WhatsApp de propósito, e é o mesmo
 * que ele já faz com o link de entrar. Em produção, nada disso — o código
 * nunca vai para log.
 */
export async function mandarCodigo(telefone: string, codigo: string): Promise<EnvioDoCodigo> {
  const configuracao = configuracaoDeEnvio();
  const emProducao = process.env.NODE_ENV === 'production';

  if (emProducao && (configuracao.phoneNumberId === '' || configuracao.token === '')) {
    console.error(
      '[whatsapp] WHATSAPP_PHONE_NUMBER_ID ou WHATSAPP_TOKEN não estão no ambiente deste site: nenhum código sai.',
    );
    return { tipo: 'fora_do_ar' };
  }

  try {
    return {
      tipo: 'enviado',
      envio: await enviarCodigoDeVerificacao(configuracao, { para: telefone, codigo }),
    };
  } catch (erro) {
    if (!emProducao) {
      console.warn(`[desenvolvimento] WhatsApp desligado aqui. Código para ${telefone}: ${codigo}`);
      return { tipo: 'enviado', envio: { mensagemId: 'desenvolvimento', telefone } };
    }
    console.error('[whatsapp] o código não saiu', erro);
    return defeitoNosso(erro) ? { tipo: 'fora_do_ar' } : { tipo: 'recusado' };
  }
}

/**
 * Token vencido, sem permissão, ou id do número errado — nada disso é culpa
 * de quem digitou. A Meta responde 401 ou 403, ou o código 190 (token) ou
 * 100 com o id do número inválido.
 */
function defeitoNosso(erro: unknown): boolean {
  if (!(erro instanceof FalhaDeEnvio)) return true;
  if (erro.status === 401 || erro.status === 403) return true;
  return /"code":\s*(190|10|200)\b|Unsupported post request|Object with ID/.test(erro.corpo);
}
