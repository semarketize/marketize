import 'server-only';

import { randomBytes } from 'node:crypto';
import { hashDeSenha } from '@marketize/auth';
import {
  adminsAtivos,
  convidarParaEquipe,
  definirBloqueioDeMembro,
  equipe,
  type MembroDaEquipe,
} from '@marketize/db';
import { banco } from './banco';
import { operadorDaSessao } from './excecoes';

/**
 * Quem da Marketize tem acesso ao painel, e com qual papel.
 *
 * **Era `OPERADORES` de fixture.** A tela mostrava três pessoas inventadas e o
 * botão "Convidar pessoa" não tinha handler — dar acesso a alguém era rodar
 * `pnpm --filter @marketize/db provisionar-operador` na máquina de quem tem o
 * repositório. Agora é tela, com a trilha dizendo qual admin deu acesso a quem.
 *
 * O hash da senha não passa por aqui em caminho nenhum de leitura: quem lê o
 * diagnóstico da credencial é `@marketize/db`, que devolve se a senha do
 * provisionamento já foi trocada e quantas tentativas erradas — nunca o
 * segredo.
 */

export type PessoaDaEquipe = {
  id: string;
  nome: string;
  email: string;
  papel: 'operador' | 'admin';
  bloqueado: boolean;
  /** `true` enquanto a senha do provisionamento continuar valendo. */
  senhaPorTrocar: boolean;
  /** ISO, ou indefinido para quem nunca entrou. A tela formata. */
  ultimoAcesso?: string;
  /** Erradas desde o último acerto. Zero não aparece na tela. */
  tentativas: number;
  /** ISO, quando a entrada está travada por erro de senha agora. */
  travadaAte?: string;
  desde: string;
};

export async function pessoasDaEquipe(): Promise<PessoaDaEquipe[]> {
  const operador = await operadorDaSessao();
  if (operador === undefined) return [];
  return (await equipe(banco(), operador)).map(paraTela);
}

/**
 * Quantos admins ainda podem entrar.
 *
 * A tela usa para **explicar a recusa antes do clique**: com um admin só, o
 * botão de bloquear já nasce desabilitado dizendo por quê, em vez de aceitar o
 * clique e devolver erro. A regra continua valendo no banco — isto é conforto,
 * não a guarda.
 */
export async function quantosAdmins(): Promise<number> {
  return adminsAtivos(banco());
}

/**
 * O resultado de convidar: a senha volta **uma vez**, para a tela mostrar.
 *
 * Ela não é gravada em claro, não vai para o `audit_log` e não aparece em log
 * nenhum — nem aqui, nem em `@marketize/db`, que recebe só o hash. Quem perder
 * a tela sem copiar pede para o admin convidar de novo com outro e-mail, ou
 * entra pelo "esqueci a senha" quando ele existir.
 */
export type ConviteNaTela =
  | { tipo: 'convidado'; senhaInicial: string }
  | { tipo: 'email_de_cliente' }
  | { tipo: 'ja_existe' }
  | { tipo: 'recusada'; porque: string };

export async function convidar({
  nome,
  email,
  papel,
  motivo,
}: {
  nome: string;
  email: string;
  papel: 'operador' | 'admin';
  motivo: string;
}): Promise<ConviteNaTela> {
  const operador = await operadorDaSessao();
  if (operador === undefined) return { tipo: 'recusada', porque: 'Sua sessão expirou.' };

  const senhaInicial = senhaSorteada();
  const resultado = await convidarParaEquipe(banco(), operador, {
    nome,
    email,
    papel,
    senhaHash: await hashDeSenha(senhaInicial),
    motivo,
  });

  if (resultado.tipo !== 'convidado') return resultado;
  return { tipo: 'convidado', senhaInicial };
}

export type BloqueioNaTela =
  | { tipo: 'feito' }
  | { tipo: 'nao_pode_a_si' }
  | { tipo: 'ultimo_admin' }
  | { tipo: 'nao_encontrado' }
  | { tipo: 'recusada'; porque: string };

export async function definirBloqueio({
  userId,
  bloqueado,
  motivo,
}: {
  userId: string;
  bloqueado: boolean;
  motivo: string;
}): Promise<BloqueioNaTela> {
  const operador = await operadorDaSessao();
  if (operador === undefined) return { tipo: 'recusada', porque: 'Sua sessão expirou.' };
  return definirBloqueioDeMembro(banco(), operador, { userId, bloqueado, motivo });
}

/**
 * A senha inicial: 20 caracteres de `randomBytes`, sem ambiguidade visual.
 *
 * Sorteada no servidor, e não escolhida por quem convida: senha que o admin
 * inventa é senha que ele reusa. Sem `0O1lI` porque ela vai ser lida de uma
 * tela e digitada em outra — e `l` contra `1` num e-mail de boas-vindas é o
 * chamado de suporte mais evitável que existe.
 *
 * O módulo de senha exige um mínimo de caracteres; 20 passa com folga, e a
 * pessoa é obrigada a trocar no primeiro acesso de qualquer forma —
 * `credenciais_de_operador.trocada_em` nasce nulo e a tela de perfil cobra.
 */
const ALFABETO = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';

function senhaSorteada(): string {
  const bytes = randomBytes(20);
  // `% ALFABETO.length` com 56 símbolos e 256 valores por byte tem viés
  // desprezível para este uso, e a senha é de uso único até a primeira troca.
  return Array.from(bytes, (b) => ALFABETO[b % ALFABETO.length]).join('');
}

function paraTela(membro: MembroDaEquipe): PessoaDaEquipe {
  return {
    id: membro.id,
    nome: membro.nome,
    email: membro.email,
    papel: membro.papel,
    bloqueado: membro.bloqueadoEm !== null,
    senhaPorTrocar: membro.senhaTrocadaEm === null,
    ...(membro.ultimoAcesso === null ? {} : { ultimoAcesso: membro.ultimoAcesso.toISOString() }),
    tentativas: membro.tentativas,
    ...(membro.travadaAte === null || membro.travadaAte.getTime() <= Date.now()
      ? {}
      : { travadaAte: membro.travadaAte.toISOString() }),
    desde: membro.criadoEm.toISOString(),
  };
}
