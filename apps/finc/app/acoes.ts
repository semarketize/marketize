'use server';

import { leadCapturado, type RespostasDaCaptura } from '@marketize/core/lead';
import { telefoneDigitado } from '@marketize/whatsapp';
import { guardar } from './_dados/destino';
import { origemDoPedido } from './_dados/origem';

/**
 * O envio do formulário — a única escrita desta página, e a única coisa que
 * ela faz no servidor além de se desenhar.
 *
 * **Tudo é validado aqui de novo.** O formulário já não deixa avançar sem
 * resposta, mas o que o navegador impede é conveniência; o que o servidor
 * confere é o que vale. Uma `server action` é um endereço como qualquer outro.
 */
export type Resultado =
  { ok: true } | { ok: false; campo: keyof RespostasDaCaptura | 'geral'; mensagem: string };

/** O que a página manda: as respostas, mais o que denuncia robô. */
export type Envio = RespostasDaCaptura & {
  /**
   * Campo invisível que pessoa nenhuma preenche.
   *
   * Robô que varre formulário preenche todo campo que encontra, inclusive o
   * que está escondido. É a defesa mais barata que existe e pega o robô
   * ingênuo — que é o que aparece numa página pública de uma semana. Não
   * pretende nada contra ataque dirigido.
   */
  isca: string;
  /** Quando a página abriu, em milissegundos desde a época. */
  abertoEm: number;
};

/** Ninguém responde cinco perguntas em menos de três segundos. */
const TEMPO_MINIMO_EM_MS = 3000;

export async function enviarLead(envio: Envio): Promise<Resultado> {
  /*
    **Robô recebe "deu certo".**

    Dizer "você parece um robô" ensina o robô a tentar diferente. Para quem
    preencheu a isca ou respondeu em dois segundos, a resposta é a mesma de
    quem acertou — e nada é gravado. É o mesmo princípio da tela de entrada do
    portal, que devolve a mesma resposta exista a conta ou não.
  */
  if (envio.isca.trim() !== '') return { ok: true };
  if (Date.now() - envio.abertoEm < TEMPO_MINIMO_EM_MS) return { ok: true };

  let telefone: string;
  try {
    telefone = telefoneDigitado(envio.telefone);
  } catch {
    return {
      ok: false,
      campo: 'telefone',
      mensagem: 'Esse número não parece completo. Confira o DDD.',
    };
  }

  const conferido = leadCapturado(
    {
      nome: envio.nome,
      telefone,
      negocio: envio.negocio,
      instagram: envio.instagram,
      segmento: envio.segmento,
    },
    { origem: await origemDoPedido(), agora: new Date() },
  );

  if (!conferido.ok) {
    return { ok: false, campo: conferido.campo, mensagem: conferido.mensagem };
  }

  const gravado = await guardar(conferido.lead);
  if (!gravado.ok) {
    return {
      ok: false,
      campo: 'geral',
      mensagem: 'Muita gente enviando agora. Espere um instante e toque de novo.',
    };
  }

  return { ok: true };
}
