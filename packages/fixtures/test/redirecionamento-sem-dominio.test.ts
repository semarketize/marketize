import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Nenhuma rota monta o redirecionamento a partir do endereço da requisição.
 *
 * Atrás do proxy da Hostinger a requisição chega ao servidor como
 * `0.0.0.0:3000`, e `new URL(destino, requisicao.url)` mandava a pessoa para
 * uma página que não abre — o link de entrada do agente e a volta do login da
 * Meta, em produção, em 12/10/2026. Na máquina local os dois endereços
 * coincidem, então nenhum teste de comportamento pegaria: só um teste que lê
 * o código.
 *
 * O caminho certo é `redirecionarPara` (`app/_rotas/redirecionar.ts`), que
 * responde com o caminho relativo e deixa o navegador completar o domínio.
 */
const RAIZ = resolve(process.cwd(), '../..');
const APPS = ['apps/cliente/app', 'apps/gestor/app'].map((a) => resolve(RAIZ, a));

function arquivosDeCodigo(pasta: string): string[] {
  return readdirSync(pasta).flatMap((nome) => {
    if (nome === 'node_modules' || nome.startsWith('.next')) return [];
    const caminho = join(pasta, nome);
    if (statSync(caminho).isDirectory()) return arquivosDeCodigo(caminho);
    return /\.(ts|tsx)$/.test(nome) ? [caminho] : [];
  });
}

/** Tira os comentários: a explicação do defeito cita o padrão proibido. */
function semComentarios(codigo: string): string {
  return codigo.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
}

describe('redirecionamento sem domínio', () => {
  it('nenhuma rota monta endereço a partir da requisição', () => {
    // `.url` e `.origin` da requisição chegam os dois como `0.0.0.0:3000`
    // atrás do proxy — os dois ficam proibidos como base de `new URL`.
    const proibido = /new URL\([^()]*,\s*[\w.]*(\.url|\.origin)\s*\)/;

    const culpados = APPS.flatMap(arquivosDeCodigo)
      .filter((arquivo) => proibido.test(semComentarios(readFileSync(arquivo, 'utf8'))))
      .map((arquivo) => relative(RAIZ, arquivo));

    expect(culpados).toEqual([]);
  });
});
