import 'server-only';

import {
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

/**
 * Manda o código de seis números e devolve o que a Meta respondeu — ou
 * `undefined`, se não saiu. **Nunca estoura.**
 *
 * Fora de produção, envio que falha imprime o código no terminal e conta como
 * enviado: o `pnpm dev:completo` sobe sem WhatsApp de propósito, e é o mesmo
 * que ele já faz com o link de entrar. Em produção, nada disso — o código
 * nunca vai para log.
 */
export async function mandarCodigo(
  telefone: string,
  codigo: string,
): Promise<CodigoEnviado | undefined> {
  try {
    return await enviarCodigoDeVerificacao(configuracaoDeEnvio(), { para: telefone, codigo });
  } catch (erro) {
    if (process.env.NODE_ENV !== 'production') {
      console.warn(`[desenvolvimento] WhatsApp desligado aqui. Código para ${telefone}: ${codigo}`);
      return { mensagemId: 'desenvolvimento', telefone };
    }
    console.error('[whatsapp] o código não saiu', erro);
    return undefined;
  }
}
