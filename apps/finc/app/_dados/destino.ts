import 'server-only';

import { lstat, mkdir, open } from 'node:fs/promises';
import { constants } from 'node:fs';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { registrarLead } from '@marketize/db';
import type { LeadCapturado } from '@marketize/core/lead';
import { banco } from './banco';

/**
 * Onde o lead cai: **no banco, e no arquivo quando o banco não dá**.
 *
 * O destino de verdade é a tabela `leads` (migration 0012), gravada pelo papel
 * `captura` — que só sabe executar `registrar_lead` e não consegue ler um lead
 * sequer, nem o que acabou de criar.
 *
 * **O arquivo não saiu; ele mudou de posto.** Era o destino enquanto a tabela
 * não existia; agora é a rede. Um lead é alguém de pé num corredor de feira
 * que não volta — se o banco estiver fora do ar, se o pooler saturar, se a
 * variável de ambiente estiver errada, perder a linha é perder a pessoa. O
 * arquivo custa um `append` e cobre os três casos.
 *
 * A reprodução do arquivo para a tabela é `scripts/reproduzir-leads.mjs`: o
 * lead no arquivo já tem o telefone em E.164 e o Instagram em handle nu, que é
 * exatamente o que a tabela quer, então a reprodução não re-decide nada sobre
 * o que é um lead válido.
 *
 * **O formato é JSON Lines de propósito.** Arquivo que só recebe `append` não
 * corrompe o que já está escrito se o processo morrer no meio: no pior caso a
 * última linha fica truncada e a reprodução a descarta. Um array JSON exigiria
 * reescrever tudo a cada lead, e uma queda levaria o arquivo inteiro.
 */

/**
 * O caminho tem que viver **fora da pasta do deploy**.
 *
 * O `next build` em modo standalone é recriado a cada publicação, e um arquivo
 * dentro dele seria apagado junto. Sem a variável, o arquivo vai para o
 * temporário do sistema — que sobrevive a deploy e a reinício do processo, e
 * não sobrevive a reinício da máquina. É pior que a variável e muito melhor
 * que a pasta do build, então é o padrão com um aviso alto no log.
 */
function caminhoDoArquivo(): string {
  const configurado = process.env['ARQUIVO_DE_LEADS'];
  if (configurado !== undefined && configurado.trim() !== '') return configurado.trim();

  console.warn(
    '[finc] ARQUIVO_DE_LEADS não está no ambiente. Os leads vão para o temporário do sistema, ' +
      'que não sobrevive a um reinício da máquina. Defina a variável antes da feira.',
  );
  return join(tmpdir(), 'marketize-leads', 'leads.jsonl');
}

/**
 * O freio contra robô — e ele **marca antes de recusar**.
 *
 * A primeira versão deste módulo recusava o lead acima do teto, e estava
 * errada: num sábado bom de feira o lead número 401 é uma pessoa de pé no
 * estande, e devolver "tente mais tarde" para ela é perder exatamente o que a
 * página existe para capturar. Defesa contra robô que joga lead real fora
 * custa mais do que o robô.
 *
 * Então são dois degraus:
 *
 *   - acima de `MARCAR_ACIMA_DE` por hora, o lead **entra marcado**
 *     (`suspeito: true`). Nada se perde, e um enxurrada fica separável na hora
 *     de levar o arquivo para a tabela.
 *   - acima de `RECUSAR_ACIMA_DE`, recusa de verdade. Nessa altura não é mais
 *     dia bom de feira, é alguém enchendo o disco.
 *
 * A contagem é **em memória, neste processo**: reinício zera e dois processos
 * contam separado. Dito claro para ninguém confundir isto com limite por IP,
 * que a gente decidiu não ter — guardar IP é guardar dado pessoal, e o teto de
 * dano aqui é uma lista suja, não um vazamento.
 */
const MARCAR_ACIMA_DE = 400;
const RECUSAR_ACIMA_DE = 5000;
const UMA_HORA_EM_MS = 60 * 60 * 1000;
const enviosRecentes: number[] = [];

function naUltimaHora(agora: number): number {
  while (enviosRecentes.length > 0 && agora - (enviosRecentes[0] ?? 0) > UMA_HORA_EM_MS) {
    enviosRecentes.shift();
  }
  return enviosRecentes.length;
}

/**
 * A escrita no arquivo, com as três defesas que dado pessoal exige.
 *
 * **O caminho é previsível e o diretório pode ser compartilhado.** Sem a
 * variável de ambiente o arquivo cai no temporário do sistema, num caminho
 * que qualquer um adivinha — e aí nome e telefone de quem passou na feira
 * ficariam num arquivo legível por todo mundo na máquina, num diretório onde
 * outro processo pode ter chegado antes.
 *
 *   1. o diretório nasce `0700` e é conferido com `lstat`: se o que está lá
 *      for um link simbólico, a escrita não acontece. Sem isso, quem criasse
 *      `…/marketize-leads` apontando para outro lugar receberia os leads de
 *      bandeja — é o ataque clássico de diretório temporário compartilhado.
 *   2. o arquivo nasce `0600`: só o dono lê.
 *   3. `O_NOFOLLOW` recusa abrir o arquivo se ele próprio virou link.
 *
 * `mkdir` aplica o modo só no diretório que ele cria, e ainda passa pelo
 * `umask` do processo — por isso o `lstat` não é redundância, é a conferência
 * do que de fato ficou lá.
 */
async function escrever(caminho: string, linha: string): Promise<void> {
  const pasta = dirname(caminho);
  await mkdir(pasta, { recursive: true, mode: 0o700 });

  /*
    **`mkdir` recursivo não reclama do que já estava lá**, e é aí que mora o
    ataque: quem criar `…/marketize-leads` antes de nós — como diretório de
    verdade, com o modo que quiser — recebe a escrita sem nada falhar. O
    `lstat` por si só não basta, porque um diretório alheio continua sendo um
    diretório. Por isso a conferência é de dono e de modo, não só de tipo.
  */
  const pastaInfo = await lstat(pasta);
  if (pastaInfo.isSymbolicLink() || !pastaInfo.isDirectory()) {
    throw new Error(`${pasta} não é um diretório de verdade.`);
  }
  if (!meuEModoFechado(pastaInfo)) {
    /*
      Acontece quando `ARQUIVO_DE_LEADS` aponta para dentro de um diretório
      compartilhado — `/tmp/leads.jsonl`, por exemplo. O arquivo precisa de
      uma pasta só dele, que nós criamos `0700`; apontar para dentro de uma
      pasta de todo mundo é pedir para o dado pessoal ficar legível por todo
      mundo, e por isso a escrita não acontece.
    */
    throw new Error(
      `${pasta} não é meu ou está aberto para outros. ` +
        'Aponte ARQUIVO_DE_LEADS para um arquivo dentro de uma pasta própria, ' +
        'como /home/<usuario>/leads/finc.jsonl — e não direto numa pasta compartilhada.',
    );
  }

  // `O_NOFOLLOW` recusa abrir se o próprio arquivo virou link simbólico.
  const arquivo = await open(
    caminho,
    constants.O_WRONLY | constants.O_APPEND | constants.O_CREAT | constants.O_NOFOLLOW,
    0o600,
  );
  try {
    /*
      A conferência acontece **com o arquivo já aberto**, e não antes: entre
      olhar o caminho e abri-lo há uma janela em que ele pode ser trocado.
      Aqui o que se examina é o arquivo que a escrita vai usar.

      `nlink` maior que 1 quer dizer que alguém pendurou um segundo nome no
      mesmo conteúdo — a versão de link rígido do mesmo ataque, que o
      `O_NOFOLLOW` não vê.
    */
    const info = await arquivo.stat();
    if (!meuEModoFechado(info) || info.nlink !== 1) {
      throw new Error(`${caminho} não é meu, está aberto para outros, ou tem mais de um nome.`);
    }
    await arquivo.write(linha, null, 'utf8');
  } finally {
    await arquivo.close();
  }
}

/**
 * É meu e fechado para os outros?
 *
 * `process.getuid` não existe no Windows. Lá a pergunta de dono não se
 * responde assim, e o servidor roda em Linux — então a ausência dela faz a
 * conferência de dono ser pulada, e não a escrita ser recusada.
 */
function meuEModoFechado(info: { uid: number; mode: number }): boolean {
  const meu = process.getuid === undefined || info.uid === process.getuid();
  const fechado = (info.mode & 0o077) === 0;
  return meu && fechado;
}

export type Gravacao = { ok: true; suspeito: boolean } | { ok: false; motivo: 'enxurrada' };

export async function guardar(lead: LeadCapturado): Promise<Gravacao> {
  const agora = Date.now();
  const naHora = naUltimaHora(agora);
  if (naHora >= RECUSAR_ACIMA_DE) {
    console.error(
      `[finc] ${String(naHora)} envios na última hora: recusando. Alguém está enchendo o disco.`,
    );
    return { ok: false, motivo: 'enxurrada' };
  }

  const suspeito = naHora >= MARCAR_ACIMA_DE;
  if (suspeito) {
    console.warn(`[finc] ${String(naHora)} envios na última hora: entrando marcado como suspeito.`);
  }

  enviosRecentes.push(agora);

  /*
    **O banco primeiro, e a falha dele não aparece para quem está na feira.**

    Do lado da pessoa o envio funcionou: ela respondeu cinco perguntas e o que
    ela precisa ver é o obrigado com o caminho para a conversa. Mostrar um erro
    porque o nosso pooler saturou faria ela guardar o celular e ir embora —
    perderíamos o lead por um problema que é nosso e que a rede abaixo resolve.
  */
  const conexao = banco();
  if (conexao !== undefined) {
    try {
      await registrarLead(conexao, { ...lead, suspeito });
      return { ok: true, suspeito };
    } catch (erro) {
      console.error('[finc] falhou gravar o lead no banco; vai para o arquivo de segurança', erro);
    }
  }

  await paraOArquivo(lead, { agora, suspeito });
  return { ok: true, suspeito };
}

/** A rede: uma linha JSON por lead, num arquivo que só cresce. */
async function paraOArquivo(
  lead: LeadCapturado,
  { agora, suspeito }: { agora: number; suspeito: boolean },
): Promise<void> {
  const linha =
    JSON.stringify({
      ...lead,
      consentimentoEm: lead.consentimentoEm.toISOString(),
      recebidoEm: new Date(agora).toISOString(),
      ...(suspeito ? { suspeito: true } : {}),
    }) + '\n';

  try {
    await escrever(caminhoDoArquivo(), linha);
  } catch (erro) {
    /*
      **A última rede, e ela sabe o próprio custo.**

      Banco fora e arquivo fora ao mesmo tempo: o lead vai para o log do
      processo, que a Hostinger guarda. Isso põe nome e telefone num log, que é
      onde dado pessoal não deveria estar — por isso só acontece quando os dois
      destinos falharam, e nunca no caminho normal.
    */
    console.error('[finc] falhou gravar o lead no arquivo; vai no log para não se perder', erro);
    console.error('[finc] lead=' + linha.trim());
  }
}
