/**
 * Máscaras de entrada — o que a pessoa digita vira o que ela quis dizer.
 *
 * **Formatar enquanto digita, e não validar depois.** Um campo que aceita
 * qualquer coisa e reclama no envio faz a pessoa descobrir o formato por
 * tentativa; um que formata na hora ensina o formato sem dizer nada. Para um
 * público que o PRD descreve com baixa maturidade digital, a diferença é entre
 * preencher e desistir.
 *
 * O §3 (Postel) manda ser liberal na entrada: "500", "R$ 500", "500,00" e
 * "1.200,00" são todas formas legítimas de escrever o mesmo valor, e recusar
 * qualquer uma seria a tela corrigindo quem escreveu certo.
 */

/**
 * Dinheiro em reais, formatado a cada tecla.
 *
 * Trabalha em **centavos**, como o resto do projeto: os dígitos entram pela
 * direita e a vírgula se move sozinha, que é o comportamento de caixa
 * eletrônico e de aplicativo de banco — o que esse público já conhece.
 *
 * Campo vazio devolve vazio, não "R$ 0,00": zero é um valor que alguém pode
 * ter escrito de propósito, e inventá-lo faria o `placeholder` sumir antes de
 * a pessoa digitar qualquer coisa.
 */
export function mascaraDeDinheiro(digitado: string): string {
  const digitos = digitado.replace(/\D/g, '');
  if (digitos === '') return '';

  const centavos = Number.parseInt(digitos, 10);
  return (centavos / 100).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
  });
}

/**
 * O número por trás da máscara, em centavos.
 *
 * Em centavos inteiros e não em reais decimais: é a convenção do projeto para
 * dinheiro, e `0.1 + 0.2` em ponto flutuante é a razão pela qual ela existe.
 */
export function centavosDe(mascarado: string): number | undefined {
  const digitos = mascarado.replace(/\D/g, '');
  if (digitos === '') return undefined;

  const centavos = Number.parseInt(digitos, 10);
  return Number.isFinite(centavos) ? centavos : undefined;
}

/**
 * Telefone brasileiro, celular ou fixo.
 *
 * A máscara cresce com o que foi digitado em vez de mostrar o esqueleto
 * inteiro: `(` sozinho num campo vazio é ruído, e `(__) _____-____` promete um
 * formato antes de a pessoa escolher entre fixo e celular.
 *
 * A pessoa escreve do jeito dela, e a máscara acerta: o zero de quem digita
 * o DDD como em ligação interurbana sai, e o 55 de quem cola o número com o
 * código do país também — mas só quando sobra mais que um número nacional,
 * porque 55 também é DDD (Rio Grande do Sul).
 */
export function mascaraDeTelefone(digitado: string): string {
  let d = digitado.replace(/\D/g, '').replace(/^0+/, '');
  if (d.length > 11 && d.startsWith('55')) d = d.slice(2);
  d = d.slice(0, 11);

  if (d.length <= 2) return d;
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

/**
 * CPF ou CNPJ, decidido pelo tamanho do que já foi digitado.
 *
 * Um campo só para os dois porque o cadastro pede CPF obrigatório e CNPJ
 * opcional (ADR-0014), e separar em dois campos obrigaria a pessoa a declarar
 * qual é antes de digitar — uma decisão que o próprio número já carrega.
 */
export function mascaraDeDocumento(digitado: string): string {
  const d = digitado.replace(/\D/g, '').slice(0, 14);

  if (d.length <= 11) {
    if (d.length <= 3) return d;
    if (d.length <= 6) return `${d.slice(0, 3)}.${d.slice(3)}`;
    if (d.length <= 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`;
    return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
  }

  return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}`;
}
