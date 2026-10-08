'use server';

import { entrarComSenha, type EntradaDeOperador } from '../../_dados/entrar';

export type EstadoDaEntrada =
  | { estado: 'parado' }
  | { estado: 'recusado'; mensagem: string }
  | { estado: 'dentro'; precisaTrocarSenha: boolean };

/**
 * A mensagem de recusa é **uma só** para e-mail inexistente e senha errada.
 *
 * Mensagens diferentes fazem da tela um conferidor de quem trabalha aqui:
 * testar uma lista de e-mails e separar os que existem passa a ser de graça.
 * O bloqueio é o único caso com texto próprio, e aí não há o que vazar — quem
 * chegou ao décimo erro já sabe que a conta existe.
 */
const RECUSA_UNIFORME = 'E-mail ou senha incorretos.';

export async function entrar(
  _anterior: EstadoDaEntrada,
  dados: FormData,
): Promise<EstadoDaEntrada> {
  let resultado: EntradaDeOperador;

  try {
    resultado = await entrarComSenha(
      String(dados.get('email') ?? ''),
      String(dados.get('senha') ?? ''),
    );
  } catch (erro) {
    // Qualquer exceção que escape viraria 500, e 500 só para e-mail existente
    // é a mesma enumeração pela porta do erro. O texto é o uniforme.
    console.error('entrada de operador falhou', erro);
    return { estado: 'recusado', mensagem: RECUSA_UNIFORME };
  }

  if (resultado.ok) {
    return { estado: 'dentro', precisaTrocarSenha: resultado.precisaTrocarSenha };
  }

  if (resultado.motivo === 'bloqueada') {
    return {
      estado: 'recusado',
      mensagem:
        `Tentativas demais. Esta conta está bloqueada por ${resultado.minutos} ` +
        `minuto${resultado.minutos === 1 ? '' : 's'}.`,
    };
  }

  return { estado: 'recusado', mensagem: RECUSA_UNIFORME };
}
