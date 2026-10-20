/**
 * Confere a chave do Asaas e cadastra o webhook — o que, no painel deles, é um
 * formulário com seis campos e uma lista de eventos para marcar à mão.
 *
 * Uso:
 *   pnpm --filter @marketize/pagamento preparar-asaas
 *   pnpm --filter @marketize/pagamento preparar-asaas --url https://outro/asaas
 *
 * Lê `ASAAS_CHAVE`, `ASAAS_TOKEN_WEBHOOK` e `ASAAS_BASE` do `.env` da raiz.
 * **Nunca imprime nenhum dos três** — só o que dá para conferir sem ver o
 * segredo: para qual ambiente a chave aponta, de quem é a conta, e o que ficou
 * cadastrado.
 *
 * Roda de novo sem medo: se o webhook da nossa URL já existe, ele é
 * atualizado no lugar, não duplicado. Webhook duplicado no Asaas entrega o
 * mesmo evento duas vezes — o nosso lado é idempotente e aguenta, mas o custo
 * é real e o diagnóstico fica confuso.
 */
const URL_PADRAO = 'https://worker.semarketize.com/asaas';

/**
 * Os eventos que o nosso código sabe traduzir (`estadoDe`, em `asaas.ts`).
 *
 * Assinar o que não se trata é pagar entrega para responder 200 e esquecer; e
 * **deixar de assinar `PAYMENT_OVERDUE` é o erro caro**: sem ele a cobrança
 * vencida nunca chega, e o PIX pago fora do prazo não tem o que devolver.
 */
const EVENTOS = [
  'PAYMENT_RECEIVED',
  'PAYMENT_CONFIRMED',
  'PAYMENT_OVERDUE',
  'PAYMENT_REFUNDED',
  'PAYMENT_DELETED',
] as const;

const PRODUCAO = 'https://api.asaas.com/v3';

function argumento(nome: string): string | undefined {
  const indice = process.argv.indexOf(`--${nome}`);
  return indice === -1 ? undefined : process.argv[indice + 1];
}

/**
 * Chave de homologação traz `hmlg` no prefixo; a de produção, não.
 *
 * É o único jeito de pegar, antes de mover dinheiro, a troca que o guia avisa
 * em letras garrafais: chave de produção com base de sandbox não funciona, e
 * chave de sandbox com base de produção **cobra gente de verdade**.
 */
function ambienteDaChave(chave: string): 'sandbox' | 'producao' {
  return /hmlg/i.test(chave) ? 'sandbox' : 'producao';
}

type Webhook = { id: string; url: string; enabled?: boolean; events?: string[] };

async function main(): Promise<void> {
  const chave = process.env['ASAAS_CHAVE']?.trim() ?? '';
  const token = process.env['ASAAS_TOKEN_WEBHOOK']?.trim() ?? '';
  const base = process.env['ASAAS_BASE']?.trim() || PRODUCAO;
  const url = argumento('url') ?? URL_PADRAO;

  if (chave === '') throw new Error('Falta ASAAS_CHAVE no .env.');
  if (token === '')
    throw new Error('Falta ASAAS_TOKEN_WEBHOOK no .env — é o segredo que a porta /asaas exige.');

  const ambienteDaBase = base === PRODUCAO ? 'producao' : 'sandbox';
  const ambiente = ambienteDaChave(chave);
  if (ambiente !== ambienteDaBase) {
    throw new Error(
      ambiente === 'sandbox'
        ? 'A chave é de sandbox e a base é de produção. Nessa combinação o Asaas cobra gente de verdade: ponha ASAAS_BASE de volta no sandbox.'
        : 'A chave é de produção e a base é de sandbox. Nessa combinação nada funciona: apague a linha ASAAS_BASE do .env.',
    );
  }

  const chamar = async (caminho: string, init?: { method?: string; corpo?: unknown }) => {
    const resposta = await fetch(`${base}${caminho}`, {
      method: init?.method ?? 'GET',
      headers: { access_token: chave, 'Content-Type': 'application/json' },
      ...(init?.corpo === undefined ? {} : { body: JSON.stringify(init.corpo) }),
    });
    const corpo = await resposta.text();
    if (!resposta.ok)
      throw new Error(`Asaas recusou ${caminho} (${String(resposta.status)}): ${corpo}`);
    return corpo === '' ? {} : (JSON.parse(corpo) as Record<string, unknown>);
  };

  console.log(
    `Ambiente: ${ambiente === 'producao' ? 'PRODUÇÃO (dinheiro de verdade)' : 'sandbox'}`,
  );

  // A conta: confirma que a chave vale e que é a conta certa, sem criar nada.
  const conta = await chamar('/myAccount');
  console.log(`Conta no Asaas: ${String(conta['name'] ?? conta['companyName'] ?? 'sem nome')}`);

  const lista = (await chamar('/webhooks')) as { data?: Webhook[] };
  const nosso = (lista.data ?? []).find((w) => w.url === url);

  /*
    O Asaas exige um endereço para avisar quando a fila do webhook é
    interrompida, e o endereço que usamos é **o da própria conta lá** — o que
    ele já tem. Mandar outro seria entregar ao Asaas um dado que ele não
    pediu, para resolver um campo que ele já sabe preencher.
  */
  const email = argumento('email') ?? String(conta['email'] ?? '');
  if (email === '')
    throw new Error('A conta do Asaas não tem e-mail para avisos. Passe --email seu@endereco.');

  const corpo = {
    name: 'Marketize — cobranças da taxa',
    url,
    email,
    enabled: true,
    interrupted: false,
    authToken: token,
    sendType: 'SEQUENTIALLY',
    events: [...EVENTOS],
  };

  if (nosso === undefined) {
    const criado = (await chamar('/webhooks', { method: 'POST', corpo })) as { id?: string };
    console.log(`Webhook criado (${String(criado.id)}) em ${url}`);
  } else {
    await chamar(`/webhooks/${nosso.id}`, { method: 'PUT', corpo });
    console.log(`Webhook já existia (${nosso.id}) e foi atualizado em ${url}`);
  }

  console.log(`Eventos assinados: ${EVENTOS.join(', ')}`);
  console.log('Token de autenticação: gravado, igual ao do .env (não imprimo o valor).');
}

main().catch((erro: unknown) => {
  console.error(erro instanceof Error ? erro.message : erro);
  process.exit(1);
});
