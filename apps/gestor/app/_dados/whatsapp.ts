import 'server-only';

import type { ConfiguracaoDeEnvio } from '@marketize/whatsapp';

/**
 * As chaves do WhatsApp, lidas do ambiente na hora do uso.
 *
 * Num módulo só porque duas telas mandam e bloqueiam pelo mesmo número — a
 * conversa da conta e a aba Suporte — e a versão da Graph API lida em dois
 * lugares é a que um dia fica diferente.
 */
export function configuracaoDeEnvio(): ConfiguracaoDeEnvio {
  return {
    phoneNumberId: process.env['WHATSAPP_PHONE_NUMBER_ID'] ?? '',
    token: process.env['WHATSAPP_TOKEN'] ?? '',
    versao: process.env['WHATSAPP_VERSAO'] ?? 'v23.0',
  };
}
