/**
 * Lê a configuração do ambiente e falha cedo quando falta alguma coisa.
 *
 * Falhar na subida e não no primeiro webhook: variável ausente descoberta em
 * produção vira assinatura recusada em silêncio, que é o sintoma mais difícil
 * de ligar à causa nesta integração.
 */
import type { Configuracao } from './webhook';

export class ConfiguracaoInvalida extends Error {
  override readonly name = 'ConfiguracaoInvalida';
}

function obrigatoria(env: NodeJS.ProcessEnv, nome: string): string {
  const valor = env[nome];
  if (valor === undefined || valor.trim() === '') {
    throw new ConfiguracaoInvalida(`${nome} não está definida. Ver .env.example.`);
  }
  return valor;
}

export function lerConfiguracao(env: NodeJS.ProcessEnv = process.env): Configuracao {
  return {
    appSecret: obrigatoria(env, 'WHATSAPP_APP_SECRET'),
    verifyToken: obrigatoria(env, 'WHATSAPP_VERIFY_TOKEN'),
    envio: {
      phoneNumberId: obrigatoria(env, 'WHATSAPP_PHONE_NUMBER_ID'),
      token: obrigatoria(env, 'WHATSAPP_TOKEN'),
      versao: env['WHATSAPP_VERSAO'] ?? 'v23.0',
    },
    // Sem barra no fim: o webhook concatena `/cadastro/...`, e barra dobrada
    // produz link que alguns aplicativos não reconhecem como link.
    urlDoPortal: obrigatoria(env, 'URL_DO_PORTAL').replace(/\/+$/, ''),
  };
}
