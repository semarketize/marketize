import 'server-only';

/**
 * O número do agente, para o botão da tela de obrigado.
 *
 * **Vem do ambiente, e não há padrão** — o mesmo argumento do portal: um
 * número inventado aqui viraria link quebrado em produção, e link quebrado
 * parece que funcionou. Sem a variável, o botão não aparece e a tela diz o que
 * fazer pelo texto.
 *
 * **E nunca de parâmetro da URL.** Se a página aceitasse o número por query
 * string, ela viraria um redirecionador para o "agente" de quem quisesse — uma
 * página com a nossa cara levando a pessoa para o WhatsApp de um estranho. É
 * a razão de este módulo existir em vez de o componente ler o que vem na rota.
 */
export async function numeroDoAgente(): Promise<string | undefined> {
  const bruto = (process.env['WHATSAPP_NUMERO_DO_AGENTE'] ?? '').replace(/\D/g, '');
  return bruto === '' ? undefined : bruto;
}
