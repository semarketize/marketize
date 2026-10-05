import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * A entrada sem link é uma porta de autenticação **sem credencial**.
 *
 * Ela existe porque o caminho de verdade — link de uso único, 15 minutos —
 * não serve para desenvolver: cada banco recriado, cada cookie limpo e cada
 * navegador novo exigiam copiar uma linha do terminal antes de ver a tela em
 * que se estava trabalhando.
 *
 * O preço é que agora existe, no repositório, um caminho que cria sessão sem
 * provar nada. Estes testes são o que garante que o preço fica contido — e
 * eles são estruturais de propósito: um teste de comportamento provaria que a
 * função recusa quando `NODE_ENV` é `production`, e não provaria que **nada
 * mais** no app a chama por outro caminho.
 */
const RAIZ = resolve(process.cwd(), '../..');
const APP = resolve(RAIZ, 'apps/cliente/app');

function ler(caminho: string): string {
  return readFileSync(resolve(RAIZ, caminho), 'utf8');
}

describe('a porta sem credencial fica fechada em produção', () => {
  /**
   * As duas trancas de ambiente, no módulo, não na tela.
   *
   * `NODE_ENV` sozinho não basta: um staging mal configurado o deixa como
   * `development` apontando para um banco de verdade. O endereço do banco é o
   * que não mente sobre qual banco é.
   */
  it('a liberação exige ambiente de desenvolvimento E banco local', () => {
    const fonte = ler('apps/cliente/app/_dados/entrar-em-desenvolvimento.ts');

    // O **corpo da função**, não o arquivo: a palavra "localhost" aparece no
    // comentário que explica a tranca, e um teste satisfeito pela própria
    // justificativa escrita ao lado dele não testa nada. Já aconteceu uma vez
    // com `Moldura`, em `caminho-de-volta.test.ts`.
    const corpo =
      /export function entradaDeDesenvolvimentoLiberada\(\): boolean \{([\s\S]*?)\n\}/.exec(
        fonte,
      )?.[1];

    expect(corpo, 'entradaDeDesenvolvimentoLiberada sumiu').toBeDefined();
    expect(corpo).toContain("process.env.NODE_ENV === 'production'");
    expect(corpo).toContain('DATABASE_URL');
    expect(corpo).toMatch(/localhost|127\.0\.0\.1/);
  });

  /**
   * A ação do servidor **repete** a verificação.
   *
   * Esconder o botão na tela não fecha nada: uma server action é um endpoint
   * com nome próprio, e quem souber o nome a chama direto. A verificação na
   * renderização é conforto; esta é a que vale.
   */
  it('a ação verifica por conta própria, não confia na tela', () => {
    const acao = ler('apps/cliente/app/(auth)/entrar/acoes.ts');
    expect(acao).toContain('entrarEmDesenvolvimento');

    const modulo = ler('apps/cliente/app/_dados/entrar-em-desenvolvimento.ts');
    // A função que a ação chama lança se a tranca recusar, em vez de devolver
    // um valor que quem chama possa ignorar.
    expect(modulo).toMatch(
      /export async function entrarEmDesenvolvimento[\s\S]*?if \(!entradaDeDesenvolvimentoLiberada\(\)\) throw/,
    );
  });

  /**
   * Não aceita parâmetro de quem chama.
   *
   * Um `userId` vindo da tela transformaria isto num jeito de entrar como
   * qualquer pessoa, e a tranca de ambiente passaria a ser a única coisa entre
   * isso e um incidente. Com telefone fixo existe um caminho só, e ele leva a
   * um usuário fictício.
   */
  it('entrarEmDesenvolvimento não recebe parâmetro', () => {
    const fonte = ler('apps/cliente/app/_dados/entrar-em-desenvolvimento.ts');
    expect(fonte).toContain('export async function entrarEmDesenvolvimento(): Promise<void>');
  });

  /**
   * Só a tela de entrada a alcança.
   *
   * Se outro lugar do app passar a chamá-la, é porque alguém a usou para
   * resolver outra coisa — e aí ela deixou de ser andaime de uma tela e virou
   * mecanismo. O teste falha para a conversa acontecer antes disso.
   */
  it('nada além da tela de entrada chama a entrada de desenvolvimento', () => {
    const permitidos = [
      'apps/cliente/app/(auth)/entrar/acoes.ts',
      'apps/cliente/app/(auth)/entrar/page.tsx',
      'apps/cliente/app/_dados/entrar-em-desenvolvimento.ts',
    ];

    const culpados: string[] = [];
    for (const arquivo of arquivosDe(APP)) {
      const rel = relative(RAIZ, arquivo);
      if (permitidos.includes(rel)) continue;

      if (readFileSync(arquivo, 'utf8').includes('entrar-em-desenvolvimento')) {
        culpados.push(rel);
      }
    }

    expect(culpados, 'a entrada de desenvolvimento escapou da tela de entrada').toEqual([]);
  });
});

function arquivosDe(pasta: string): string[] {
  const achados: string[] = [];

  for (const nome of readdirSync(pasta)) {
    if (nome === '.next' || nome === 'node_modules') continue;

    const caminho = join(pasta, nome);
    if (statSync(caminho).isDirectory()) achados.push(...arquivosDe(caminho));
    else if (nome.endsWith('.ts') || nome.endsWith('.tsx')) achados.push(caminho);
  }

  return achados;
}
