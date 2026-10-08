/**
 * Senha do operador — T0.13.
 *
 * **PBKDF2 por Web Crypto, e não bcrypt nem argon2.** Os dois são melhores
 * como função de senha, e os dois exigem binário nativo: no Cloudflare
 * Workers (ADR-0001) não sobem. Entre um hash forte que não roda no destino e
 * um aceitável que roda, o segundo é o que protege alguém de verdade.
 *
 * É a mesma troca que o ADR-0015 §4 já obrigou no selo da sessão: na borda, o
 * que existe é `crypto.subtle`.
 *
 * O custo é compensado em iterações. 600 mil é a recomendação da OWASP para
 * PBKDF2-HMAC-SHA256, e o número **vai gravado em cada hash** — subir o custo
 * daqui a dois anos não invalida as senhas de hoje, porque cada linha carrega
 * sob qual custo foi feita.
 */

const ALGORITMO = 'pbkdf2';
const ITERACOES_PADRAO = 600_000;
const BYTES_DE_SALT = 16;
const BITS_DE_CHAVE = 256;

export class SenhaInvalida extends Error {
  override readonly name = 'SenhaInvalida';
}

export class FormatoDeHashDesconhecido extends Error {
  override readonly name = 'FormatoDeHashDesconhecido';
}

/**
 * `btoa`/`atob` em vez de `Buffer`: `Buffer` não existe no runtime de borda, e
 * este módulo precisa rodar nos dois lados.
 */
function paraBase64Url(bytes: Uint8Array<ArrayBuffer>): string {
  let binario = '';
  for (const byte of bytes) binario += String.fromCharCode(byte);
  return btoa(binario).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function deBase64Url(texto: string): Uint8Array<ArrayBuffer> {
  const base64 = texto.replace(/-/g, '+').replace(/_/g, '/');
  const binario = atob(base64);
  const bytes = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i += 1) bytes[i] = binario.charCodeAt(i);
  return bytes;
}

async function derivar(
  senha: string,
  salt: Uint8Array<ArrayBuffer>,
  iteracoes: number,
): Promise<Uint8Array<ArrayBuffer>> {
  const chave = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(senha),
    'PBKDF2',
    false,
    ['deriveBits'],
  );

  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iteracoes },
    chave,
    BITS_DE_CHAVE,
  );

  return new Uint8Array(bits);
}

/**
 * Comparação em tempo constante.
 *
 * `===` sai no primeiro byte diferente, e o tempo de resposta conta quantos
 * bytes iniciais coincidiram. Aqui o laço percorre tudo sempre. Mesma razão do
 * `timingSafeEqual` em `selo.ts` — que não existe na borda, então é à mão.
 */
function iguaisEmTempoConstante(a: Uint8Array<ArrayBuffer>, b: Uint8Array<ArrayBuffer>): boolean {
  if (a.length !== b.length) return false;
  let diferenca = 0;
  for (let i = 0; i < a.length; i += 1) diferenca |= (a[i] ?? 0) ^ (b[i] ?? 0);
  return diferenca === 0;
}

/** Comprimento mínimo. Oito é o piso da NIST SP 800-63B para senha escolhida por gente. */
export const MINIMO_DE_CARACTERES = 8;

/**
 * Produz `pbkdf2$iteracoes$salt$hash`.
 *
 * `iteracoes` é injetável **só para teste**: 600 mil levam centenas de
 * milissegundos, e uma suíte que hasheia de verdade a cada caso deixa de ser
 * rodada. Nenhum caminho de produção passa esse argumento.
 */
export async function hashDeSenha(
  senha: string,
  { iteracoes = ITERACOES_PADRAO }: { iteracoes?: number } = {},
): Promise<string> {
  if (senha.length < MINIMO_DE_CARACTERES) {
    throw new SenhaInvalida(`A senha precisa de ao menos ${MINIMO_DE_CARACTERES} caracteres.`);
  }

  const salt = crypto.getRandomValues(new Uint8Array(BYTES_DE_SALT));
  const derivada = await derivar(senha, salt, iteracoes);

  return [ALGORITMO, iteracoes, paraBase64Url(salt), paraBase64Url(derivada)].join('$');
}

/**
 * Confere a senha contra o hash guardado.
 *
 * Lê as iterações do próprio hash, e é isso que permite subir o custo sem
 * migração de dados: linhas antigas continuam conferindo sob o custo antigo.
 */
export async function senhaConfere(senha: string, armazenado: string): Promise<boolean> {
  const partes = armazenado.split('$');
  if (partes.length !== 4) throw new FormatoDeHashDesconhecido(armazenado.slice(0, 12));

  const [algoritmo, iteracoesTexto, saltTexto, hashTexto] = partes;
  if (algoritmo !== ALGORITMO) throw new FormatoDeHashDesconhecido(String(algoritmo));

  const iteracoes = Number(iteracoesTexto);
  if (!Number.isInteger(iteracoes) || iteracoes < 1) {
    throw new FormatoDeHashDesconhecido(String(iteracoesTexto));
  }

  const derivada = await derivar(senha, deBase64Url(String(saltTexto)), iteracoes);
  return iguaisEmTempoConstante(derivada, deBase64Url(String(hashTexto)));
}

/** Se o hash foi feito com custo menor que o de hoje — rehashear no próximo acerto. */
export function valeReforcar(armazenado: string): boolean {
  const iteracoes = Number(armazenado.split('$')[1]);
  return Number.isInteger(iteracoes) && iteracoes < ITERACOES_PADRAO;
}
