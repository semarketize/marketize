'use server';

import { redirect } from 'next/navigation';
import { concluirCadastro } from '../../_dados/cadastro';

/**
 * Validação no servidor, sempre.
 *
 * O `required` e o `type="email"` do formulário são conveniência para quem
 * digita — não garantia. Quem manda a requisição direto não passa por eles, e
 * o que chega aqui é o que vai para o banco.
 */
function soDigitos(valor: string): string {
  return valor.replace(/\D/g, '');
}

/** CPF tem 11, CNPJ tem 14. Aqui só o comprimento: o dígito verificador é
 *  conferência de formato, e quem recusa documento inválido de verdade é o
 *  Asaas, na primeira cobrança. */
function documentoTemTamanho(digitos: string): boolean {
  return digitos.length === 11 || digitos.length === 14;
}

export type EstadoDoEnvio =
  { estado: 'parado' } | { estado: 'erro'; mensagem: string } | { estado: 'pronto' };

export async function enviarCadastro(
  _anterior: EstadoDoEnvio,
  dados: FormData,
): Promise<EstadoDoEnvio> {
  const codigo = String(dados.get('codigo') ?? '');
  const nome = String(dados.get('nome') ?? '').trim();
  const email = String(dados.get('email') ?? '')
    .trim()
    .toLowerCase();
  const nomeDaEmpresa = String(dados.get('empresa') ?? '').trim();
  const cpfCnpj = soDigitos(String(dados.get('documento') ?? ''));

  if (nome === '' || email === '' || nomeDaEmpresa === '') {
    return { estado: 'erro', mensagem: 'Faltou preencher alguma coisa. Confira os campos acima.' };
  }

  if (!email.includes('@') || email.startsWith('@') || email.endsWith('@')) {
    return { estado: 'erro', mensagem: 'Esse e-mail não parece completo.' };
  }

  if (!documentoTemTamanho(cpfCnpj)) {
    return {
      estado: 'erro',
      mensagem: 'O CPF tem 11 números e o CNPJ tem 14. Confira o que você digitou.',
    };
  }

  const resultado = await concluirCadastro(codigo, { nome, email, nomeDaEmpresa, cpfCnpj });

  // Redireciona em vez de devolver estado, e o motivo é concreto: gravar o
  // cookie da sessão faz o Next re-renderizar a rota, o componente de servidor
  // confere o código de novo — e ele acabou de ser queimado. A tela mostrava
  // "esse link já foi usado" para um cadastro que tinha dado certo.
  //
  // `redirect` lança por dentro, então ele fica fora de qualquer try/catch e
  // depois de toda escrita.
  if (resultado.ok) redirect('/cadastro/pronto');

  if (resultado.motivo === 'ja_cadastrado') {
    return { estado: 'erro', mensagem: 'Esse cadastro já foi feito. Volte para a conversa.' };
  }

  if (resultado.motivo === 'codigo_invalido') {
    return {
      estado: 'erro',
      mensagem: 'Esse link não vale mais. Peça um novo na conversa do WhatsApp.',
    };
  }

  return {
    estado: 'erro',
    mensagem: 'Não consegui salvar agora. Tente de novo em um minuto.',
  };
}
