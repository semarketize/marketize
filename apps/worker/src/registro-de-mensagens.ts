import { comContexto, schema, type Banco } from '@marketize/db';

/**
 * Idempotência do webhook, contra a tabela `whatsapp_mensagens`.
 *
 * `on conflict do nothing` com `returning`: o banco decide quem chegou
 * primeiro, numa tombada só. Conferir se existe e inserir depois deixaria
 * duas entregas simultâneas passarem as duas — e a Cloud API reentrega
 * exatamente quando estamos lentos, que é quando a concorrência aparece.
 */
export function registrarMensagemEm(banco: Banco) {
  return async function registrar(mensagemId: string): Promise<{ nova: boolean }> {
    return comContexto(
      banco,
      { papel: 'sistema', motivo: 'idempotência do webhook' },
      async (tx) => {
        const inseridas = await tx
          .insert(schema.whatsappMensagens)
          .values({ mensagemId })
          .onConflictDoNothing()
          .returning({ id: schema.whatsappMensagens.mensagemId });

        return { nova: inseridas.length > 0 };
      },
    );
  };
}
