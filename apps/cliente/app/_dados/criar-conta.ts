import 'server-only';

import { cookies } from 'next/headers';
import {
  cadastrarPeloSite,
  conferirCodigoDeCadastro,
  confirmarTelefoneDaVerificacao,
  EmailJaCadastrado,
  NumeroJaCadastrado,
  pedirCodigoDeCadastro,
  VerificacaoInvalida,
} from '@marketize/db';
import { telefoneDigitado } from '@marketize/whatsapp';
import { banco } from './banco';
import { gravarSessao } from './sessao';
import { mandarCodigo } from './whatsapp';

/**
 * O cadastro pelo site: o número provado por código, e a conta numa
 * transação só (migration 0006, ADR-0015 §3 aplicado ao cadastro).
 *
 * O código sai pelo modelo aprovado `codigo_de_verificacao` — quem chega pelo
 * site nunca falou com o agente, e texto livre fora da janela de 24 horas não
 * é entregue. O que se pede é o mesmo do cadastro pelo link do agente
 * (ADR-0014 §3): nome, e-mail, negócio e CPF ou CNPJ.
 */
export type Resultado = { ok: true } | { ok: false; mensagem: string };

/** O cerco: o `id` da verificação, num cookie que o JavaScript da página não lê. */
const COOKIE_DA_VERIFICACAO = 'marketize_verificacao_de_cadastro';
/** Os 15 minutos do código mais os 30 para terminar o cadastro depois dele. */
const VALIDADE_DO_COOKIE_EM_SEGUNDOS = 45 * 60;

const CODIGO_NAO_CONFERE: Resultado = {
  ok: false,
  mensagem: 'Esse código não confere ou já venceu. Confira no WhatsApp ou peça outro.',
};

export async function enviarCodigo(digitado: string): Promise<Resultado> {
  let telefone: string;
  try {
    telefone = telefoneDigitado(digitado);
  } catch {
    return { ok: false, mensagem: 'Esse número não parece completo. Confira o DDD.' };
  }

  const pedido = await pedirCodigoDeCadastro(banco(), telefone);
  if (pedido.limitado) {
    return {
      ok: false,
      mensagem: 'Você pediu vários códigos seguidos. Espere uns minutos e tente de novo.',
    };
  }

  (await cookies()).set(COOKIE_DA_VERIFICACAO, pedido.verificacaoId, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: VALIDADE_DO_COOKIE_EM_SEGUNDOS,
  });

  // Aqui a falha do envio pode aparecer: o código vai para qualquer número,
  // tenha conta ou não, então dizer que não saiu não revela quem é cliente.
  const resultado = await mandarCodigo(telefone, pedido.codigo);
  if (resultado.tipo === 'fora_do_ar') {
    return {
      ok: false,
      mensagem:
        'O envio de códigos está fora do ar agora, e a equipe já foi avisada. Tente de novo em alguns minutos — ou mande um oi para o agente no WhatsApp, que ele faz o seu cadastro.',
    };
  }
  if (resultado.tipo === 'recusado') {
    return {
      ok: false,
      mensagem:
        'O WhatsApp não aceitou mandar o código para esse número. Confira o DDD e o número e tente de novo.',
    };
  }
  const enviado = resultado.envio;
  // A grafia da Meta (no Brasil, às vezes sem o 9) é a que o contato vai ter.
  if (enviado.telefone !== telefone) {
    await confirmarTelefoneDaVerificacao(banco(), {
      verificacaoId: pedido.verificacaoId,
      telefone: enviado.telefone,
    });
  }
  return { ok: true };
}

export async function conferirCodigo(_telefone: string, codigo: string): Promise<Resultado> {
  const verificacaoId = (await cookies()).get(COOKIE_DA_VERIFICACAO)?.value;
  if (verificacaoId === undefined) {
    return {
      ok: false,
      mensagem: 'Não encontrei o seu pedido neste navegador. Peça o código de novo.',
    };
  }

  const conferido = await conferirCodigoDeCadastro(banco(), {
    verificacaoId,
    codigo: codigo.replace(/\D/g, ''),
  });
  return conferido.ok ? { ok: true } : CODIGO_NAO_CONFERE;
}

/** CPF tem 11 números, CNPJ tem 14. O dígito verificador quem confere é o Asaas, na cobrança. */
function documentoTemTamanho(digitos: string): boolean {
  return digitos.length === 11 || digitos.length === 14;
}

/**
 * Cria a conta e já abre a sessão.
 *
 * Validação no servidor, sempre: o `required` do formulário é conveniência
 * para quem digita, e quem manda a requisição direto não passa por ele.
 */
export async function concluirCadastroPeloSite(dados: FormData): Promise<Resultado> {
  const jarra = await cookies();
  const verificacaoId = jarra.get(COOKIE_DA_VERIFICACAO)?.value;
  if (verificacaoId === undefined) {
    return { ok: false, mensagem: 'A confirmação do número venceu. Volte e peça outro código.' };
  }

  const nome = String(dados.get('nome') ?? '').trim();
  const email = String(dados.get('email') ?? '')
    .trim()
    .toLowerCase();
  const nomeDaEmpresa = String(dados.get('negocio') ?? '').trim();
  const cpfCnpj = String(dados.get('documento') ?? '').replace(/\D/g, '');

  if (nome === '' || email === '' || nomeDaEmpresa === '') {
    return { ok: false, mensagem: 'Faltou preencher alguma coisa. Confira os passos anteriores.' };
  }
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return { ok: false, mensagem: 'Esse e-mail não parece completo.' };
  }
  if (!documentoTemTamanho(cpfCnpj)) {
    return {
      ok: false,
      mensagem: 'O CPF tem 11 números e o CNPJ tem 14. Confira o que você digitou.',
    };
  }

  try {
    const feito = await cadastrarPeloSite(banco(), {
      verificacaoId,
      nome,
      email,
      cpfCnpj,
      nomeDaEmpresa,
    });
    await gravarSessao({ userId: feito.userId, accountId: feito.accountId, papel: 'cliente' });
    jarra.delete(COOKIE_DA_VERIFICACAO);
    return { ok: true };
  } catch (erro) {
    if (erro instanceof NumeroJaCadastrado) {
      // O número foi provado pelo código, então dizer que ele já tem conta não
      // revela nada a quem não é o dono. Sessão não abre: a porta de conta
      // existente é uma só, o /entrar.
      jarra.delete(COOKIE_DA_VERIFICACAO);
      return {
        ok: false,
        mensagem:
          'Esse número já tem conta na Marketize. Entre pela tela de entrada, com o código.',
      };
    }
    if (erro instanceof EmailJaCadastrado) {
      return {
        ok: false,
        mensagem: 'Esse e-mail já tem cadastro. Use outro, ou entre pela tela de entrada.',
      };
    }
    if (erro instanceof VerificacaoInvalida) {
      return { ok: false, mensagem: 'A confirmação do número venceu. Volte e peça outro código.' };
    }
    console.error('[criar-conta] o cadastro não foi salvo', erro);
    return { ok: false, mensagem: 'Não consegui salvar agora. Tente de novo em um minuto.' };
  }
}
