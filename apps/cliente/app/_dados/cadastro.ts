import 'server-only';

import {
  CadastroJaFeito,
  ContatoInexistente,
  concluirCadastro as concluirNoBanco,
  conferirLink,
  trocarLinkPorSessao,
} from '@marketize/db';
import { enviarTexto } from '@marketize/whatsapp';
import { eq } from 'drizzle-orm';
import { comContexto, schema } from '@marketize/db';
import { banco } from './banco';
import { gravarSessao } from './sessao';

/**
 * O cadastro (RF-58), do lado do servidor.
 *
 * O ADR-0014 §3 define o que se pede e por quê: nome, e-mail, empresa e
 * documento — que é o que o Asaas exige para criar cliente. O telefone já
 * veio pelo WhatsApp e não é digitado.
 */

export type CodigoConferido =
  | { ok: true; contatoId: string; nome: string | null; telefone: string | null }
  | { ok: false; motivo: 'inexistente' | 'expirado' | 'ja_usado' | 'finalidade_errada' };

/**
 * Confere o código **sem queimar**: abrir a tela e enviar o formulário são
 * dois momentos, e quem fecha a aba sem preencher não pode perder o link.
 */
export async function conferirCodigo(codigo: string): Promise<CodigoConferido> {
  const conferido = await conferirLink(banco(), { codigo, finalidadeEsperada: 'cadastro' });

  return conferido.ok
    ? {
        ok: true,
        contatoId: conferido.contatoId,
        nome: conferido.nome,
        telefone: conferido.telefone,
      }
    : { ok: false, motivo: conferido.motivo };
}

export type DadosDoFormulario = {
  nome: string;
  email: string;
  nomeDaEmpresa: string;
  cpfCnpj: string;
};

export type ResultadoDoCadastro =
  | { ok: true; accountId: string }
  | { ok: false; motivo: 'codigo_invalido' | 'ja_cadastrado' | 'falhou' };

/**
 * Queima o código e grava o cadastro — **nessa ordem**.
 *
 * Queimar primeiro é o que impede dois envios criarem dois negócios: a segunda
 * requisição perde a corrida pelo código e nem chega a escrever. O banco ainda
 * recusa por conta própria, em `concluirCadastro`, mas essa é a segunda
 * tranca; a primeira é esta.
 */
export async function concluirCadastro(
  codigo: string,
  dados: DadosDoFormulario,
): Promise<ResultadoDoCadastro> {
  // O telefone é lido antes da queima: depois o link não devolve mais nada, e
  // é por ele que a confirmação vai para a conversa.
  const conferido = await conferirLink(banco(), { codigo, finalidadeEsperada: 'cadastro' });

  const trocado = await trocarLinkPorSessao(banco(), {
    codigo,
    finalidadeEsperada: 'cadastro',
  });

  if (!trocado.ok || !conferido.ok) return { ok: false, motivo: 'codigo_invalido' };

  try {
    const { userId, accountId } = await concluirNoBanco(banco(), {
      contatoId: trocado.contatoId,
      nome: dados.nome,
      email: dados.email,
      cpfCnpj: dados.cpfCnpj,
      nomeDaEmpresa: dados.nomeDaEmpresa,
    });

    // Quem provou ser dono do número está autenticado — o link mágico é a
    // prova. A sessão nasce aqui, mesmo que a pessoa volte para a conversa:
    // quando o agente mandar um link de alguma tela, ela já entra.
    await gravarSessao({ userId, accountId, papel: 'cliente' });

    await avisarNaConversa(conferido.telefone, dados.nome);

    return { ok: true, accountId };
  } catch (erro) {
    if (erro instanceof CadastroJaFeito) return { ok: false, motivo: 'ja_cadastrado' };
    if (erro instanceof ContatoInexistente) return { ok: false, motivo: 'codigo_invalido' };
    // O resto é falha nossa — e ela não pode virar mensagem técnica na tela.
    // O log é quem carrega o detalhe.
    console.error('cadastro falhou', erro);
    return { ok: false, motivo: 'falhou' };
  }
}

/**
 * Fecha o laço de volta na conversa.
 *
 * O produto mora no WhatsApp, e deixar a pessoa numa tela de "pronto" sem
 * nada acontecer do outro lado faria ela achar que precisa continuar ali.
 *
 * A falha é engolida de propósito: o cadastro **já está salvo**, e desfazê-lo
 * porque a mensagem não saiu seria perder o trabalho da pessoa por um
 * problema nosso. Fica no log.
 */
async function avisarNaConversa(telefone: string | null, nome: string): Promise<void> {
  if (telefone === null) return;

  try {
    await enviarTexto(
      {
        phoneNumberId: process.env['WHATSAPP_PHONE_NUMBER_ID'] ?? '',
        token: process.env['WHATSAPP_TOKEN'] ?? '',
        versao: process.env['WHATSAPP_VERSAO'] ?? 'v23.0',
      },
      {
        para: telefone,
        texto: `Cadastro feito, ${nome.trim().split(/\s+/)[0] ?? nome}! Agora me conta o que o seu negócio vende, que eu monto a estratégia.`,
      },
    );
  } catch (erro) {
    console.error('cadastro salvo, mas o aviso na conversa não saiu', erro);
  }
}

/** O nome de quem está na sessão, para a tela de conclusão cumprimentar. */
export async function nomeDaSessao(userId: string): Promise<string | undefined> {
  return comContexto(banco(), { papel: 'sistema', motivo: 'nome para a saudação' }, async (tx) => {
    const [usuario] = await tx
      .select({ nome: schema.users.nome })
      .from(schema.users)
      .where(eq(schema.users.id, userId))
      .limit(1);
    return usuario?.nome;
  });
}
