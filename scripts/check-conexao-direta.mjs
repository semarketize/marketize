#!/usr/bin/env node
/**
 * T0.5 — Conexão ao banco sempre via pooler em modo transaction.
 *
 * ADR-0001, Risco 2: exaustão de conexões é a causa nº1 de saturação de
 * Postgres, e conectar runtime serverless direto na 5432 é o erro que a
 * provoca. O pooler do Supabase atende na 6543 em transaction mode.
 *
 * Este check falha o CI se a porta direta aparecer em qualquer string de
 * conexão do repositório.
 */
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const PORTA_DIRETA = /(?:postgres(?:ql)?:\/\/[^\s'"`]*:5432)|(?:\bPGPORT\s*=\s*5432\b)/;

const ARQUIVOS_ISENTOS = new Set([
  // Este próprio script contém o padrão que procura.
  'scripts/check-conexao-direta.mjs',
  // O CI sobe um Postgres efêmero local, que não tem pooler e nem precisa:
  // é um container por job, sem concorrência de conexões.
  '.github/workflows/ci.yml',
  'packages/db/test/setup.ts',
]);

const arquivos = execFileSync('git', ['ls-files'], { encoding: 'utf8' })
  .split('\n')
  .filter((caminho) => caminho.length > 0 && !ARQUIVOS_ISENTOS.has(caminho));

const achados = [];

for (const caminho of arquivos) {
  let conteudo;
  try {
    conteudo = readFileSync(caminho, 'utf8');
  } catch {
    continue; // binário ou ilegível
  }
  conteudo.split('\n').forEach((linha, indice) => {
    if (PORTA_DIRETA.test(linha)) {
      achados.push(`${caminho}:${indice + 1}: ${linha.trim()}`);
    }
  });
}

if (achados.length > 0) {
  console.error('Conexão direta na porta 5432 encontrada:\n');
  for (const achado of achados) console.error(`  ${achado}`);
  console.error('\nUse o pooler em modo transaction (porta 6543). Ver ADR-0001, Risco 2.');
  process.exit(1);
}

console.log('OK: nenhuma conexão direta na 5432.');
