import { enviarTexto, type ConfiguracaoDeEnvio } from '@marketize/whatsapp';
import { LEMBRETE_EM_MINUTOS } from '@marketize/core/cobranca';
import type { CobrancaExpirada, CobrancaLida } from '@marketize/db';

/**
 * O follow-up do minuto 20 e a expiração do minuto 30 — ADR-0018.
 *
 * **O primeiro trabalho agendado do projeto.** Ele precisa de Cron, que o
 * ADR-0001 já prevê na Cloudflare mas que a T0.16 ainda não montou. Até lá
 * esta função existe, tem teste e simplesmente não dispara — o que é
 * exatamente o que se quer de um agendamento que não foi agendado: nada
 * quebra, e ligar o gatilho depois é uma linha.
 *
 * A ordem é deliberada: **lembrar antes de expirar**. Invertendo, a mesma
 * passada do cron expiraria a cobrança e depois não teria o que lembrar, e o
 * lembrete do minuto 20 nunca sairia numa execução que atrasou.
 */

export type DependenciasDeLembrete = {
  envio: ConfiguracaoDeEnvio;
  /** As abertas, não lembradas, criadas antes do corte e ainda dentro do prazo. */
  cobrancasParaLembrar: (corte: Date) => Promise<CobrancaLida[]>;
  /** Marca o lembrete mandado. `false` quando outra passada já marcou. */
  marcarLembrada: (cobrancaId: string) => Promise<boolean>;
  /** Devolve as que expiraram nesta passada, para o QU delas morrer no provedor. */
  expirarVencidas: (agora: Date) => Promise<CobrancaExpirada[]>;
  /**
   * Cancela a cobrança no provedor. Ausente sem Asaas ligado.
   *
   * **Falha aqui não desfaz a expiração.** A cobrança já está vencida do nosso
   * lado, e é esse estado que decide o produto; o cancelamento lá é o que
   * fecha a porta do QR, e um erro nele vira log — a próxima passada não tenta
   * de novo, porque a cobrança já saiu de `aberta`, então o caso que sobra é
   * exatamente o que `tratarAtrasado` trata no webhook.
   */
  cancelarNoProvedor?: ((idNoProvedor: string) => Promise<void>) | undefined;
  telefoneDaConta: (accountId: string) => Promise<string | undefined>;
};

export type ResultadoDaPassada = { lembradas: number; expiradas: number };

export async function rodarLembretes(
  deps: DependenciasDeLembrete,
  agora: Date,
): Promise<ResultadoDaPassada> {
  const corte = new Date(agora.getTime() - LEMBRETE_EM_MINUTOS * 60 * 1000);
  const pendentes = await deps.cobrancasParaLembrar(corte);

  let lembradas = 0;

  for (const cobranca of pendentes) {
    /*
      Marcar **antes** de mandar.

      Se mandasse primeiro, uma falha entre o envio e a marcação faria a
      próxima passada mandar de novo — e lembrete repetido sobre dinheiro soa
      como cobrança em duplicidade para quem recebe. Marcar antes erra para o
      lado de não mandar, que é o lado recuperável: a pessoa ainda tem o QR na
      tela e o prazo na mão.

      `marcarLembrada` devolve `false` quando outra passada já marcou, o que
      também fecha a corrida entre duas execuções do cron.
    */
    if (!(await deps.marcarLembrada(cobranca.id))) continue;

    const telefone = await deps.telefoneDaConta(cobranca.accountId);
    if (telefone === undefined) continue;

    const valor = (cobranca.valor / 100).toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'BRL',
      minimumFractionDigits: 2,
    });

    const minutos = Math.max(1, Math.round((cobranca.venceEm.getTime() - agora.getTime()) / 60000));

    try {
      await enviarTexto(deps.envio, {
        para: telefone,
        texto:
          `O PIX de ${valor} para ${cobranca.negocio} vence em ${String(minutos)} minutos. ` +
          `Depois disso eu gero outro, mas aí a campanha demora mais para subir. ` +
          `Se já pagou, pode ignorar — a confirmação às vezes leva alguns segundos.`,
      });
      lembradas += 1;
    } catch (erro) {
      console.error('[pagamento] lembrete não saiu', erro);
    }
  }

  const expiradas = await deps.expirarVencidas(agora);

  for (const cobranca of expiradas) {
    if (cobranca.idNoProvedor === null || deps.cancelarNoProvedor === undefined) continue;
    try {
      await deps.cancelarNoProvedor(cobranca.idNoProvedor);
    } catch (erro) {
      console.error(`[pagamento] a cobrança ${cobranca.id} venceu, mas o QR não morreu`, erro);
    }
  }

  return { lembradas, expiradas: expiradas.length };
}
