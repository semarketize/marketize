import 'server-only';

import { CONTA_DEMO, MARCA, OFERTAS, PERFIL_DEMO } from '@marketize/fixtures';
import type { Conta, Marca, Oferta, Perfil } from '@marketize/core/dominio';
import { comContexto, schema, telefoneDaConta } from '@marketize/db';
import { eq } from 'drizzle-orm';
import { banco } from './banco';
import { abrirSessao } from './sessao';

/**
 * **Dado de exemplo só fora de produção** (12/10/2026). Em produção a conta e
 * o perfil vêm do banco, pela sessão — antes um cliente de verdade via a
 * Padaria Souza no lugar do negócio dele, inclusive no assistente flutuante,
 * que aparece em todas as telas.
 */
const DADO_DE_EXEMPLO = process.env.NODE_ENV !== 'production';

type DaSessao = {
  conta: { id: string; nome: string; criadaEm: Date };
  usuario: { id: string; nome: string; email: string };
  telefone: string;
};

/** Lido como o cliente, pela RLS: a conta e o usuário da própria sessão, e só eles. */
async function daSessao(): Promise<DaSessao | undefined> {
  const sessao = await abrirSessao();
  if (sessao === undefined) return undefined;
  const lidos = await comContexto(
    banco(),
    { papel: 'cliente', accountId: sessao.accountId, userId: sessao.userId },
    async (tx) => {
      const [contaLida] = await tx
        .select({
          id: schema.accounts.id,
          nome: schema.accounts.nome,
          criadaEm: schema.accounts.criadaEm,
        })
        .from(schema.accounts)
        .where(eq(schema.accounts.id, sessao.accountId))
        .limit(1);
      const [usuario] = await tx
        .select({ id: schema.users.id, nome: schema.users.nome, email: schema.users.email })
        .from(schema.users)
        .where(eq(schema.users.id, sessao.userId))
        .limit(1);
      return { conta: contaLida, usuario };
    },
  );
  if (lidos.conta === undefined || lidos.usuario === undefined) return undefined;
  const telefone = (await telefoneDaConta(banco(), sessao.accountId)) ?? '';
  return { conta: lidos.conta, usuario: lidos.usuario, telefone };
}

/** A conta em que a pessoa está agindo. */
export async function conta(): Promise<Conta> {
  if (DADO_DE_EXEMPLO) return CONTA_DEMO;
  const lido = await daSessao();
  return {
    id: lido?.conta.id ?? '',
    nome: lido?.conta.nome ?? '',
    segmento: '',
    cidade: '',
    estado: 'cadastrada',
    verbaMensal: '0.00',
    feeAplicado: '0.00',
    faixaDeFee: '',
    desde: lido?.conta.criadaEm.toISOString().slice(0, 10) ?? '',
  };
}

/** Quem está usando — nome, telefone, avatar. */
export async function perfil(): Promise<Perfil> {
  if (DADO_DE_EXEMPLO) return PERFIL_DEMO;
  const lido = await daSessao();
  return {
    id: lido?.usuario.id ?? '',
    contaId: lido?.conta.id ?? '',
    nome: lido?.usuario.nome ?? '',
    email: lido?.usuario.email ?? '',
    telefone: lido?.telefone ?? '',
    avisosPorEmail: true,
    resumoSemanal: true,
  };
}

/** Logo, cores e tom de voz: o que os agentes leem antes de propor anúncio. */
export async function marca(): Promise<Marca> {
  return MARCA;
}

/** O que o negócio vende. */
export async function ofertas(): Promise<Oferta[]> {
  return OFERTAS;
}
