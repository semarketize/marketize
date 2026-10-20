/**
 * Leva para a tabela os leads que ficaram no arquivo de segurança.
 *
 *   node scripts/reproduzir-leads.mjs caminho/para/leads.jsonl
 *
 * O arquivo é a rede de `apps/finc`: quando o banco não aceita a escrita, o
 * lead cai lá em vez de se perder. Este script é o caminho de volta.
 *
 * **Ele chama a mesma função que a página chama**, `registrar_lead`, e não um
 * `insert` próprio. Um segundo caminho de escrita seria uma segunda chance de
 * discordar sobre o que é um lead — sobre aplicar a etiqueta da campanha,
 * sobre preservar o consentimento na repetição, sobre deixar procedência.
 *
 * Repetir é seguro: o telefone é único e a função faz upsert. Rodar duas vezes
 * no mesmo arquivo não duplica ninguém; soma em `enviado_vezes`, que é a
 * mesma coisa que acontece quando a pessoa preenche de novo.
 *
 * A conexão vem de `DATABASE_URL`, e precisa ser uma com privilégio de
 * executar a função — a de `marketize_captura_app` serve, a de admin também.
 */
import { readFileSync } from 'node:fs';
import postgres from 'postgres';

const arquivo = process.argv[2];

if (arquivo === undefined) {
  console.error('Uso: node scripts/reproduzir-leads.mjs <arquivo.jsonl>');
  process.exit(1);
}

const url = process.env.DATABASE_URL;
if (url === undefined || url.trim() === '') {
  console.error('DATABASE_URL não está no ambiente.');
  process.exit(1);
}

const linhas = readFileSync(arquivo, 'utf8')
  .split('\n')
  .map((l) => l.trim())
  .filter((l) => l !== '');

const sql = postgres(url, { prepare: false });

let entraram = 0;
const problemas = [];

for (const [indice, linha] of linhas.entries()) {
  let lead;
  try {
    lead = JSON.parse(linha);
  } catch {
    // A última linha pode estar truncada: o processo morreu no meio do
    // `append`. Descartar é o comportamento certo; avisar, também.
    problemas.push(`linha ${indice + 1}: não é JSON válido, descartada`);
    continue;
  }

  try {
    await sql`
      select public.registrar_lead(
        ${lead.telefone},
        ${lead.nome},
        ${lead.negocio},
        ${lead.instagram ?? null},
        ${lead.segmento},
        ${lead.origem},
        ${lead.consentimentoVersao},
        ${lead.consentimentoEm}::timestamptz,
        ${lead.suspeito ?? false}
      )`;
    entraram += 1;
  } catch (erro) {
    problemas.push(`linha ${indice + 1} (${lead.telefone ?? 'sem telefone'}): ${erro.message}`);
  }
}

await sql.end();

console.log(`\n${entraram} de ${linhas.length} leads entraram.`);

if (problemas.length > 0) {
  console.log(`\n${problemas.length} não entraram:`);
  for (const p of problemas) console.log(`  - ${p}`);
  // **O arquivo não é apagado por este script, e isso é de propósito.** Ele é
  // a prova de que o lead existiu; apagar antes de alguém conferir o que
  // entrou é apagar a rede junto com o problema.
  console.log('\nO arquivo continua onde está. Confira o que faltou antes de removê-lo.');
  process.exit(1);
}

console.log('O arquivo continua onde está — apague depois de conferir no painel.');
