import 'server-only';

import { CURSOS } from '@marketize/fixtures/cursos';
import type { Curso } from '@marketize/core/dominio';

/**
 * O catálogo **inteiro**, rascunhos incluídos — e é aqui que este módulo é o
 * oposto do homônimo no app do cliente.
 *
 * Lá a função filtra por publicado, porque um rascunho que escapasse viraria
 * aula visível antes da hora. Aqui o rascunho é justamente o que se vem ver: o
 * gestor é a tela onde o curso é escrito e revisado, e esconder o não publicado
 * deixaria sem interface a única coisa que esta rota faz.
 *
 * `server-only` continua valendo, e por um motivo que o cliente não tem: o
 * catálogo cru é dado administrativo (ADR-0002), e nem no gestor ele deve
 * descer para o navegador inteiro por acidente de importação.
 */
export async function cursos(): Promise<Curso[]> {
  return CURSOS;
}

/** `undefined` para slug inexistente. Rascunho **não** é undefined aqui. */
export async function curso(slug: string): Promise<Curso | undefined> {
  return CURSOS.find((c) => c.slug === slug);
}
