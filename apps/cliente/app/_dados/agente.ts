import 'server-only';

/**
 * Como o portal manda alguém para a conversa — ADR-0013.
 *
 * O produto é o agente no WhatsApp, e as telas são apoio. Quando a tela
 * precisa que algo **aconteça** — subir campanha, mudar verba, trocar arte —
 * ela não faz; ela leva para onde se faz.
 *
 * **A mensagem vai pré-escrita, e isso não é conveniência.** Um link sem texto
 * entrega ao agente uma conversa que começa do zero, e obriga a pessoa a
 * redigir o que já tinha escolhido com o dedo na tela. Com o texto pronto, o
 * portal faz o que faz bem — mostrar e deixar escolher — e a conversa recebe o
 * contexto já resolvido.
 */

/**
 * O número vem do ambiente, e **não há padrão**.
 *
 * Um número inventado aqui viraria link quebrado em produção, e link quebrado
 * no caminho do dinheiro é pior que botão desabilitado: o primeiro parece que
 * funcionou. Sem a variável, a tela diz o que está faltando.
 */
export async function numeroDoAgente(): Promise<string | undefined> {
  const bruto = (process.env['WHATSAPP_NUMERO_DO_AGENTE'] ?? '').replace(/\D/g, '');
  return bruto === '' ? undefined : bruto;
}

/*
  **Montar a URL mora em `@marketize/core/conversa`, não aqui.**

  Quem precisa dela é componente de cliente — o modal de subir campanha, os
  botões do plano de mídia —, e um módulo `server-only` não pode ser alcançado
  de lá. Passar a função por prop também não resolve: o React recusa função
  atravessando de servidor para cliente, e foi exatamente o erro que apareceu
  na primeira tentativa.

  O que fica `server-only` é o número, que vem do ambiente e desce por prop.
*/
