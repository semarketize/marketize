import { paraE164 } from './telefone';

/**
 * O lado de mandar.
 *
 * Texto livre, imagem (o QR do PIX) e o modelo aprovado do código de
 * verificação. Documento entra quando o agente precisar dele.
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
 * Marca a mensagem como lida e põe o "digitando…" na tela da pessoa.
 *
 * **As duas coisas no mesmo pedido, porque a Meta exige assim:** o indicador
 * de digitação só aparece junto do recibo de leitura. É por isso que esta
 * função faz as duas e não tem como separar.
 *
 * O ponto não é cosmético. O agente leva uns cinco segundos para responder, e
 * cinco segundos de tela parada no WhatsApp é indistinguível de mensagem que
 * não chegou — a pessoa reenvia, e o reenvio é outra chamada paga. Os dois
 * tiques azuis e o "digitando…" são o que transforma espera em espera
 * explicada.
 *
 * **Nunca derruba o atendimento.** Quem chama trata a falha como aviso: um
 * recibo que não foi é um incômodo; uma resposta que não foi é o produto.
 *
 * O indicador vence sozinho em cerca de 25 segundos, ou quando a resposta
 * chega — o que vier antes. Não há como desligá-lo à mão, e não precisa.
 */
export async function marcarComoLida(
  configuracao: ConfiguracaoDeEnvio,
  { mensagemId }: { mensagemId: string },
): Promise<void> {
  const buscar = configuracao.buscar ?? fetch;

  const resposta = await buscar(enderecoDeMensagens(configuracao), {
    method: 'POST',
    headers: cabecalhos(configuracao),
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      status: 'read',
      message_id: mensagemId,
      typing_indicator: { type: 'text' },
    }),
  });

  // A resposta aqui é `{"success": true}`, sem `messages` — por isso não
  // passa por `postar`, que existe para envios que devolvem id.
  if (!resposta.ok) throw new FalhaDeEnvio(resposta.status, await resposta.text());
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
  const { id } = await postar(configuracao, {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to: para,
    type: 'text',
    // A Meta transforma link em prévia por padrão, e prévia num link de
    // cadastro empurra o próprio link para fora da tela em aparelho
    // pequeno. O que a pessoa precisa é tocar, não ver a miniatura.
    text: { body: texto, preview_url: false },
  });
  return id;
}

/**
 * Manda uma imagem — o QR do PIX, terceira das três mensagens (RF-62).
 *
 * **A imagem sobe antes, e a mensagem aponta para ela.** A Cloud API aceita
 * imagem por link público ou pelo id de um upload; o QR é dinheiro de alguém,
 * então ele não vira URL pública em lugar nenhum: sobe direto para a Meta, que
 * devolve o id, e o id vai na mensagem.
 */
export async function enviarImagem(
  configuracao: ConfiguracaoDeEnvio,
  {
    para,
    imagem,
    tipo,
    legenda,
  }: { para: string; imagem: Uint8Array; tipo: 'image/png' | 'image/jpeg'; legenda?: string },
): Promise<string> {
  const buscar = configuracao.buscar ?? fetch;

  const formulario = new FormData();
  formulario.append('messaging_product', 'whatsapp');
  formulario.append('type', tipo);
  formulario.append(
    'file',
    // Cópia para um `ArrayBuffer` próprio: com as definições do navegador, o
    // `Blob` recusa a vista sobre um buffer que pode ser compartilhado.
    new Blob([Uint8Array.from(imagem)], { type: tipo }),
    tipo === 'image/png' ? 'imagem.png' : 'imagem.jpg',
  );

  const subida = await buscar(
    `https://graph.facebook.com/${configuracao.versao}/${configuracao.phoneNumberId}/media`,
    {
      method: 'POST',
      // Sem `Content-Type`: o `fetch` escreve o `multipart/form-data` com a
      // fronteira certa. Escrevê-lo à mão perde a fronteira, e a Meta recusa.
      headers: { Authorization: `Bearer ${configuracao.token}` },
      body: formulario,
    },
  );

  const corpoDaSubida = await subida.text();
  if (!subida.ok) throw new FalhaDeEnvio(subida.status, corpoDaSubida);
  const mediaId = (JSON.parse(corpoDaSubida) as { id?: string }).id;
  if (mediaId === undefined) throw new FalhaDeEnvio(subida.status, corpoDaSubida);

  const { id } = await postar(configuracao, {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to: para,
    type: 'image',
    image: { id: mediaId, ...(legenda === undefined ? {} : { caption: legenda }) },
  });
  return id;
}

/** O nome e o idioma do modelo como estão aprovados na Meta (categoria autenticação). */
const MODELO_DO_CODIGO = { nome: 'codigo_de_verificacao', idioma: 'pt_BR' } as const;

/**
 * Manda o código de seis números pelo modelo aprovado `codigo_de_verificacao`.
 *
 * **Modelo, e não texto livre, porque texto livre só sai dentro da janela de
 * 24 horas** depois da última mensagem da pessoa. Quem abre o portal para
 * entrar ou se cadastrar quase nunca falou com o agente nas últimas 24 horas,
 * e o texto livre seria recusado pela Meta — em silêncio, do ponto de vista de
 * quem espera o código.
 *
 * O modelo de autenticação não aceita link no corpo: o que ele carrega é o
 * código, repetido no botão "Copiar código". É por isso que a entrada pelo
 * portal é por código, e o link continua sendo o que o agente manda dentro da
 * conversa.
 */
export async function enviarCodigoDeVerificacao(
  configuracao: ConfiguracaoDeEnvio,
  { para, codigo }: { para: string; codigo: string },
): Promise<CodigoEnviado> {
  // Conferido aqui porque o modelo aceitaria qualquer texto, e um código
  // errado enviado é um código que a pessoa digita e não confere.
  if (!/^\d{6}$/.test(codigo)) throw new Error('O código de verificação tem seis números.');

  const { id, waId } = await postar(configuracao, {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to: para,
    type: 'template',
    template: {
      name: MODELO_DO_CODIGO.nome,
      language: { code: MODELO_DO_CODIGO.idioma },
      components: [
        { type: 'body', parameters: [{ type: 'text', text: codigo }] },
        // O botão de copiar é um botão de URL com o código como sufixo — a
        // Meta exige o parâmetro mesmo sendo o mesmo do corpo.
        {
          type: 'button',
          sub_type: 'url',
          index: '0',
          parameters: [{ type: 'text', text: codigo }],
        },
      ],
    },
  });

  return { mensagemId: id, telefone: waId === undefined ? para : paraE164(waId) };
}

export type CodigoEnviado = {
  mensagemId: string;
  /**
   * O número como a Meta o reconhece, em E.164. É o que vale guardar: é a
   * mesma grafia que o webhook vai entregar quando a pessoa falar com o agente.
   */
  telefone: string;
};

/** Uma chamada ao `/messages`: o id que a Meta atribuiu e o número que ela reconheceu. */
/** O mesmo endereço para todo envio: `/{phoneNumberId}/messages`. */
function enderecoDeMensagens(configuracao: ConfiguracaoDeEnvio): string {
  return `https://graph.facebook.com/${configuracao.versao}/${configuracao.phoneNumberId}/messages`;
}

function cabecalhos(configuracao: ConfiguracaoDeEnvio): Record<string, string> {
  return {
    Authorization: `Bearer ${configuracao.token}`,
    'Content-Type': 'application/json',
  };
}

async function postar(
  configuracao: ConfiguracaoDeEnvio,
  corpoDoEnvio: object,
): Promise<{ id: string; waId: string | undefined }> {
  const buscar = configuracao.buscar ?? fetch;

  const resposta = await buscar(enderecoDeMensagens(configuracao), {
    method: 'POST',
    headers: cabecalhos(configuracao),
    body: JSON.stringify(corpoDoEnvio),
  });

  const corpo = await resposta.text();
  if (!resposta.ok) throw new FalhaDeEnvio(resposta.status, corpo);

  const json = JSON.parse(corpo) as RespostaDoEnvio;
  const id = json.messages?.[0]?.id;
  if (id === undefined) throw new FalhaDeEnvio(resposta.status, corpo);

  return { id, waId: json.contacts?.[0]?.wa_id };
}

type RespostaDoEnvio = {
  messages?: { id?: string }[];
  /** O número como a Meta o reconhece — no Brasil, às vezes sem o 9. */
  contacts?: { input?: string; wa_id?: string }[];
};
