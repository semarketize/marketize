/**
 * CPF e CNPJ conferidos pelos dígitos verificadores.
 *
 * O Asaas recusa documento inválido na primeira cobrança — tarde demais: a
 * pessoa já saiu do cadastro achando que estava tudo certo. Conferir aqui pega
 * o número digitado com um algarismo trocado na hora em que ele é digitado.
 * Não prova que o documento é da pessoa; só que ele existe como número.
 */
export type TipoDeDocumento = 'cpf' | 'cnpj';

export function documentoValido(digitado: string, tipo: TipoDeDocumento): boolean {
  const d = digitado.replace(/\D/g, '');
  if (tipo === 'cpf') return cpfValido(d);
  return cnpjValido(d);
}

function cpfValido(d: string): boolean {
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const digito = (ate: number) => {
    let soma = 0;
    for (let i = 0; i < ate; i++) soma += Number(d[i]) * (ate + 1 - i);
    const resto = (soma * 10) % 11;
    return resto === 10 ? 0 : resto;
  };
  return digito(9) === Number(d[9]) && digito(10) === Number(d[10]);
}

function cnpjValido(d: string): boolean {
  if (d.length !== 14 || /^(\d)\1{13}$/.test(d)) return false;
  const digito = (ate: number) => {
    const pesos =
      ate === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const soma = pesos.reduce((total, peso, i) => total + Number(d[i]) * peso, 0);
    const resto = soma % 11;
    return resto < 2 ? 0 : 11 - resto;
  };
  return digito(12) === Number(d[12]) && digito(13) === Number(d[13]);
}
