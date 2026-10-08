import { createServer, type IncomingMessage } from 'node:http';
import { criarBanco, criarConexao } from '@marketize/db';
import { criarAtendimento } from './servidor';

/**
 * O processo do worker: um servidor Node que entrega cada requisição ao
 * `criarAtendimento`.
 *
 * Separado de `servidor.ts` para que os testes chamem as portas sem abrir
 * porta de rede. Aqui mora só a tradução entre o `http` do Node e o
 * `Request`/`Response` da web — o mesmo formato que o webhook já usava.
 */
const banco = criarBanco(criarConexao());
const atender = criarAtendimento(banco);

/** O corpo inteiro, como bytes. A assinatura da Meta é sobre eles, não sobre o JSON. */
async function corpoDe(mensagem: IncomingMessage): Promise<Buffer> {
  const partes: Buffer[] = [];
  for await (const parte of mensagem) partes.push(parte as Buffer);
  return Buffer.concat(partes);
}

const servidor = createServer((mensagem, resposta) => {
  void (async () => {
    try {
      const metodo = mensagem.method ?? 'GET';
      const corpo = metodo === 'GET' || metodo === 'HEAD' ? undefined : await corpoDe(mensagem);

      const cabecalhos = new Headers();
      for (const [nome, valor] of Object.entries(mensagem.headers)) {
        if (typeof valor === 'string') cabecalhos.set(nome, valor);
        else if (Array.isArray(valor)) cabecalhos.set(nome, valor.join(', '));
      }

      const saida = await atender(
        new Request(`http://${mensagem.headers.host ?? 'localhost'}${mensagem.url ?? '/'}`, {
          method: metodo,
          headers: cabecalhos,
          ...(corpo === undefined ? {} : { body: new Uint8Array(corpo) }),
        }),
      );

      resposta.writeHead(saida.status, Object.fromEntries(saida.headers));
      resposta.end(Buffer.from(await saida.arrayBuffer()));
    } catch (erro) {
      // Erro nosso responde 500 e vai para o log. A Meta e o Asaas reentregam
      // o que não recebeu 200, e a idempotência no banco segura a repetição.
      console.error('[worker] falha ao atender', erro);
      resposta.writeHead(500).end('erro');
    }
  })();
});

const porta = Number(process.env['PORT'] ?? 3002);
servidor.listen(porta, () => {
  console.log(`[worker] no ar na porta ${String(porta)}`);
});
