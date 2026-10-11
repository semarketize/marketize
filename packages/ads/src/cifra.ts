import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

/**
 * O token do cliente, embaralhado antes de ir para o banco — RNF-04, ADR-0020 §3.
 *
 * AES-256-GCM: além de esconder, o GCM detecta adulteração — um byte trocado no
 * banco faz a decifra falhar, em vez de devolver um token torto. A chave é o
 * SHA-256 do segredo do ambiente, para funcionar com segredo de qualquer
 * tamanho (o mesmo desenho do app antigo).
 *
 * Formato: `v1:<iv>:<tag>:<cifrado>`, em base64. O `v1` deixa trocar o esquema
 * um dia sem perder os tokens já guardados.
 */
function chaveDe(segredo: string): Buffer {
  if (segredo.trim() === '') throw new Error('CHAVE_DOS_TOKENS_META não está definida.');
  return createHash('sha256').update(segredo).digest();
}

export function cifrar(texto: string, segredo: string): string {
  const iv = randomBytes(12);
  const cifra = createCipheriv('aes-256-gcm', chaveDe(segredo), iv);
  const cifrado = Buffer.concat([cifra.update(texto, 'utf8'), cifra.final()]);
  return ['v1', iv, cifra.getAuthTag(), cifrado]
    .map((p) => (typeof p === 'string' ? p : p.toString('base64')))
    .join(':');
}

export function decifrar(guardado: string, segredo: string): string {
  const [versao, iv, tag, cifrado] = guardado.split(':');
  if (versao !== 'v1' || iv === undefined || tag === undefined || cifrado === undefined) {
    throw new Error('token guardado em formato desconhecido');
  }
  const decifra = createDecipheriv('aes-256-gcm', chaveDe(segredo), Buffer.from(iv, 'base64'));
  decifra.setAuthTag(Buffer.from(tag, 'base64'));
  return Buffer.concat([decifra.update(Buffer.from(cifrado, 'base64')), decifra.final()]).toString(
    'utf8',
  );
}
