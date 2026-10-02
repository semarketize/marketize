/**
 * O lado de mandar.
 *
 * Só texto, e é o bastante para a primeira fatia: o que ela prova é o canal e
 * a identidade. Imagem, documento e modelo aprovado entram quando o agente
 * precisar deles.
 */
export type ConfiguracaoDeEnvio = {
  /** O id do número no WhatsApp Business, não o número em si. */
  phoneNumberId: string;
  /** Token de acesso do System User. Nunca aparece em log. */
  token: string;
  /** Versão da Graph API, no formato `v23.0`. */
  versao: string;
  /** Injetável para teste. O padrão é o `fetch` do runtime. */
  buscar?: typeof fetch;
};

export class FalhaDeEnvio extends Error {
  constructor(
    readonly status: number,
    readonly corpo: string,
  ) {
    // O corpo da resposta entra na mensagem porque o erro da Meta é
    // específico e acionável ("número não está no WhatsApp", "janela de 24h
    // fechada"), e perdê-lo transforma diagnóstico em adivinhação.
    super(`WhatsApp recusou o envio (${String(status)}): ${corpo}`);
    this.name = 'FalhaDeEnvio';
  }
}

/**
 * Manda uma mensagem de texto e devolve o id que a Meta atribuiu.
 *
 * **Uma mensagem por chamada, de propósito.** O PIX vai em três mensagens
 * separadas (RF-62), e o código copia-e-cola precisa ir sozinho na dele:
 * tocar e segurar no WhatsApp copia a mensagem inteira, então juntar
 * explicação e código faz a pessoa colar a frase toda no banco.
 */
export async function enviarTexto(
  configuracao: ConfiguracaoDeEnvio,
  { para, texto }: { para: string; texto: string },
): Promise<string> {
  const buscar = configuracao.buscar ?? fetch;

  const resposta = await buscar(
    `https://graph.facebook.com/${configuracao.versao}/${configuracao.phoneNumberId}/messages`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${configuracao.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: para,
        type: 'text',
        // A Meta transforma link em prévia por padrão, e prévia num link de
        // cadastro empurra o próprio link para fora da tela em aparelho
        // pequeno. O que a pessoa precisa é tocar, não ver a miniatura.
        text: { body: texto, preview_url: false },
      }),
    },
  );

  const corpo = await resposta.text();
  if (!resposta.ok) throw new FalhaDeEnvio(resposta.status, corpo);

  const json: unknown = JSON.parse(corpo);
  const id = (json as { messages?: { id?: string }[] }).messages?.[0]?.id;
  if (id === undefined) throw new FalhaDeEnvio(resposta.status, corpo);

  return id;
}
