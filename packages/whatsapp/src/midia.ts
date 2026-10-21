import { FalhaDeEnvio, type ConfiguracaoDeEnvio } from './envio';

/**
 * Baixar da Meta o áudio ou a imagem que a pessoa mandou.
 *
 * **São dois pedidos, e o segundo precisa do token do mesmo jeito.** O webhook
 * entrega só o id da mídia; `GET /{id}` devolve uma URL temporária, e essa URL
 * **não é pública** — baixá-la sem o cabeçalho `Authorization` volta 401. É o
 * erro que se comete uma vez, porque a URL *parece* um link comum.
 */
export type MidiaBaixada = {
  bytes: Uint8Array;
  /** Como a Meta classificou — `audio/ogg; codecs=opus` numa mensagem de voz. */
  mime: string;
};

/**
 * O teto do que a gente aceita ouvir, em bytes.
 *
 * A Meta aceita até 16 MB de áudio, e uma mensagem de voz de cinco minutos
 * pesa menos de 1 MB em Opus — então 8 MB é generoso para o uso real e ainda
 * protege do caso em que alguém manda um arquivo de música. O limite existe
 * porque o áudio viaja para o modelo em base64, que cresce um terço: 16 MB
 * viram 21 MB de JSON, e isso é uma chamada que demora e pode nem caber.
 */
export const MAXIMO_DE_MIDIA_EM_BYTES = 8 * 1024 * 1024;

export class MidiaGrandeDemais extends Error {
  override readonly name = 'MidiaGrandeDemais';
  constructor(readonly bytes: number) {
    super(`a mídia tem ${String(bytes)} bytes, acima do teto`);
  }
}

export async function baixarMidia(
  configuracao: ConfiguracaoDeEnvio,
  midiaId: string,
): Promise<MidiaBaixada> {
  const buscar = configuracao.buscar ?? fetch;
  const cabecalho = { Authorization: `Bearer ${configuracao.token}` };

  const descricao = await buscar(`https://graph.facebook.com/${configuracao.versao}/${midiaId}`, {
    headers: cabecalho,
  });
  const corpo = await descricao.text();
  if (!descricao.ok) throw new FalhaDeEnvio(descricao.status, corpo);

  const { url, file_size } = JSON.parse(corpo) as { url?: string; file_size?: number };
  if (url === undefined) throw new FalhaDeEnvio(descricao.status, corpo);

  // Conferido **antes** de baixar: o `file_size` vem na descrição, e recusar
  // aqui evita puxar oito megabytes para descobrir que não servem.
  if (file_size !== undefined && file_size > MAXIMO_DE_MIDIA_EM_BYTES) {
    throw new MidiaGrandeDemais(file_size);
  }

  const arquivo = await buscar(url, { headers: cabecalho });
  if (!arquivo.ok) throw new FalhaDeEnvio(arquivo.status, await arquivo.text());

  const bytes = new Uint8Array(await arquivo.arrayBuffer());
  // De novo, porque `file_size` é informação da Meta e não promessa.
  if (bytes.byteLength > MAXIMO_DE_MIDIA_EM_BYTES) {
    throw new MidiaGrandeDemais(bytes.byteLength);
  }

  return {
    bytes,
    mime: arquivo.headers.get('content-type') ?? 'application/octet-stream',
  };
}

/**
 * O nome do formato que o modelo entende, a partir do mime da Meta.
 *
 * A mensagem de voz do WhatsApp chega como `audio/ogg; codecs=opus`, e o que o
 * modelo espera é o nome curto (`ogg`). O parâmetro `codecs` é descartado:
 * quem decodifica olha os bytes, e mandar `ogg; codecs=opus` como formato só
 * daria um valor que nenhuma lista reconhece.
 */
export function formatoDoAudio(mime: string): string | undefined {
  const tipo = mime.split(';')[0]?.trim().toLowerCase() ?? '';
  const mapa: Record<string, string> = {
    'audio/ogg': 'ogg',
    'audio/opus': 'opus',
    'audio/mpeg': 'mp3',
    'audio/mp3': 'mp3',
    'audio/mp4': 'mp4',
    'audio/m4a': 'm4a',
    'audio/x-m4a': 'm4a',
    'audio/aac': 'aac',
    'audio/wav': 'wav',
    'audio/x-wav': 'wav',
    'audio/webm': 'webm',
    'audio/amr': 'amr',
    'audio/flac': 'flac',
  };
  return mapa[tipo];
}
