/**
 * Completa o servidor autossuficiente de um app depois do `next build`.
 *
 *   node scripts/preparar-standalone.mjs cliente
 *   node scripts/preparar-standalone.mjs gestor
 *   node scripts/preparar-standalone.mjs finc
 *
 * O modo `standalone` do Next copia o servidor e só as dependências que ele
 * usa, mas **não** copia `static` (o JS e o CSS que o navegador baixa) nem
 * `public`. Sem eles a página abre sem estilo e sem interação — o mesmo
 * sintoma de "tela sem CSS" que já apareceu neste projeto por outro motivo.
 * A documentação do Next manda copiar à mão; este script é essa cópia, para
 * ela não depender de alguém lembrar no painel da hospedagem.
 *
 * Falha alto quando o build não rodou, em vez de produzir um servidor pela
 * metade que só revela o problema em produção.
 */
import { cpSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const app = process.argv[2];

const APPS = ['cliente', 'gestor', 'finc'];

if (!APPS.includes(app)) {
  console.error(`Uso: node scripts/preparar-standalone.mjs <${APPS.join('|')}>`);
  process.exit(1);
}

const pastaDoApp = join(RAIZ, 'apps', app);
// O build de produção escreve em `.next-build` (ver `next.config.ts`).
const build = join(pastaDoApp, '.next-build');
const destino = join(build, 'standalone', 'apps', app);

if (!existsSync(join(destino, 'server.js'))) {
  console.error(
    `Não encontrei ${join(destino, 'server.js')}.\n` +
      `Rode o build antes: pnpm --filter @marketize/${app} build`,
  );
  process.exit(1);
}

cpSync(join(build, 'static'), join(destino, '.next-build', 'static'), { recursive: true });

const publico = join(pastaDoApp, 'public');
if (existsSync(publico)) cpSync(publico, join(destino, 'public'), { recursive: true });

console.log(`Pronto: node apps/${app}/.next-build/standalone/apps/${app}/server.js`);
