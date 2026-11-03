import { FalhaDeEnvio, type ConfiguracaoDeEnvio } from './envio';

/**
 * A Block Users API: bloqueado, o número não consegue mais nos escrever.
 *
 * **Só vale para quem escreveu nas últimas 24 horas** — fora disso a Meta
 * devolve 131047, como devolveu para os três robôs de outubro/2026 quando
 * tentamos em 03/11. É por isso que quem chama isto é o worker, no instante em
 * que um número da nossa lista escreve, e não um botão que se aperta a frio.
 *
 * Um número por chamada, embora a API aceite mil: o worker bloqueia quem
 * acabou de chegar, um de cada vez, e um por vez é o que deixa o resultado
 * sem ambiguidade sobre a quem ele se refere.
 */
export type ResultadoDoBloqueio =
  | { tipo: 'aceito' }
  /** A Meta recusou este número. Não é falha nossa: dá para tentar na próxima vez que ele escrever. */
  | { tipo: 'recusado'; codigo: number; motivo: string };

type ErroDoNumero = { message?: string; code?: number; error_data?: { details?: string } };

type CorpoDoBloqueio = {
  block_users?: {
    added_users?: { input?: string }[];
    removed_users?: { input?: string }[];
    failed_users?: { input?: string; errors?: ErroDoNumero[] }[];
  };
};

export function bloquearNoWhatsApp(
  configuracao: ConfiguracaoDeEnvio,
  telefone: string,
): Promise<ResultadoDoBloqueio> {
  return alterarBloqueio(configuracao, telefone, 'POST');
}

/**
 * O caminho de volta: o número volta a conseguir escrever.
 *
 * **A documentação da Meta mostra a mesma recusa 131047 também no
 * desbloqueio**, e um número bloqueado não consegue escrever para reabrir a
 * janela de 24 horas. Se isso valer de verdade, o bloqueio na Meta pode não ter
 * volta pela API — por isso a tela diz o que a Meta respondeu, em vez de
 * prometer que desbloqueou.
 */
export function desbloquearNoWhatsApp(
  configuracao: ConfiguracaoDeEnvio,
  telefone: string,
): Promise<ResultadoDoBloqueio> {
  return alterarBloqueio(configuracao, telefone, 'DELETE');
}

async function alterarBloqueio(
  configuracao: ConfiguracaoDeEnvio,
  telefone: string,
  metodo: 'POST' | 'DELETE',
): Promise<ResultadoDoBloqueio> {
  const buscar = configuracao.buscar ?? fetch;

  const resposta = await buscar(
    `https://graph.facebook.com/${configuracao.versao}/${configuracao.phoneNumberId}/block_users`,
    {
      method: metodo,
      headers: {
        Authorization: `Bearer ${configuracao.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ messaging_product: 'whatsapp', block_users: [{ user: telefone }] }),
    },
  );

  const texto = await resposta.text();
  let corpo: CorpoDoBloqueio = {};
  try {
    corpo = JSON.parse(texto) as CorpoDoBloqueio;
  } catch {
    // Cai no `FalhaDeEnvio` abaixo, com o texto cru junto.
  }

  /*
    **A recusa vem com status 400 e, mesmo assim, é resposta.** Quando um
    número falha, a Meta devolve a lista por número *e* um erro geral 139100 no
    mesmo corpo. Ler o status primeiro trataria o "esse número não escreveu
    nas últimas 24 horas" como pane — e é o desfecho mais comum.
  */
  const aceitos =
    metodo === 'POST' ? corpo.block_users?.added_users : corpo.block_users?.removed_users;
  if (aceitos?.some((u) => u.input === telefone) === true) {
    return { tipo: 'aceito' };
  }

  const falha = corpo.block_users?.failed_users?.find((u) => u.input === telefone);
  const [erro] = falha?.errors ?? [];
  if (falha !== undefined) {
    const codigo = erro?.code ?? 0;
    const partes = [erro?.message, erro?.error_data?.details].filter((t) => t !== undefined);
    return { tipo: 'recusado', codigo, motivo: `${String(codigo)} ${partes.join(' — ')}`.trim() };
  }

  throw new FalhaDeEnvio(resposta.status, texto);
}
