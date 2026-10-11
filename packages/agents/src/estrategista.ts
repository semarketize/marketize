import { z } from 'zod';
import { baseDeConhecimento } from '../knowledge/marketize';
import { ROTULOS, faltando, type Briefing } from '@marketize/core/briefing';
import type { Consumo, Modelo, MotivoDaFalha } from './porta';

/**
 * O Estrategista — ADR-0004 §1: contexto entra, plano estruturado sai.
 *
 * Chamada única com saída estruturada, sem ferramenta nem loop. A forma da
 * saída é a que `/plano/estrategico` já desenha — resumo e seções com título e
 * corpo —, para a tela não precisar mudar quando o dado deixar de ser fixture.
 */

export const SaidaDoEstrategista = z.object({
  resumo: z
    .string()
    .describe('Duas ou três frases: a leitura do negócio e a aposta principal do plano.'),
  secoes: z
    .array(
      z.object({
        titulo: z.string().describe('Curto, na linguagem do dono.'),
        corpo: z.string().describe('Um parágrafo, com o porquê de cada escolha.'),
      }),
    )
    .describe(
      'De três a cinco seções, nesta ordem de assunto: quem alcançar, o que dizer, onde e quando, o que não fazer agora, o que esperar do primeiro mês.',
    ),
});

export type PlanoEscrito = z.infer<typeof SaidaDoEstrategista>;

export type ResultadoDoEstrategista =
  | { tipo: 'ok'; plano: PlanoEscrito; consumo: Consumo }
  | {
      tipo: 'falhou';
      motivo: MotivoDaFalha | 'briefing_incompleto';
      consumo?: Consumo;
      detalhe?: string;
    };

/**
 * O que o Estrategista sabe e como trabalha. Igual para todo negócio — é o
 * prefixo cacheado. A rubrica é a do AI-SPEC §1b: é o que um gestor de
 * tráfego sênior olharia num plano, e é por ela que o plano é avaliado.
 */
export const PROMPT_DO_ESTRATEGISTA = `Você é o Estrategista da Marketize: um gerente de marketing sênior que escreve o plano estratégico de anúncios de um negócio local, a partir do briefing que o dono deu.

O plano vai ser lido pelo dono do negócio, no celular, e depois vira o plano de mídia — onde a verba vai, campanha por campanha. Escreva para ele.

# O que faz um plano bom

- Foco: uma ou duas mensagens, com verba suficiente para cada uma aprender. Com pouca verba, menos frentes, nunca mais.
- Geografia do tamanho da decisão: quem se decide a pé (padaria, café, salão) pede raio curto; quem se decide com planejamento (clínica, oficina, loja de móveis) aceita raio maior. Use o que o dono disse sobre até onde vale aparecer.
- Oferta: parta do que o negócio já vende bem. Não invente produto, promoção ou desconto que o dono não citou — se sugerir um, diga que é sugestão para ele decidir.
- Objetivo que a Meta mede: mensagens no WhatsApp, visitas ao perfil, pessoas alcançadas no bairro, visitas à loja. Nada de "viralizar".
- Expectativa honesta: diga o que o primeiro mês vai ensinar. Nunca prometa vendas, clientes ou faturamento.
- Linguagem do dono. Se um termo de mídia for inevitável, explique em poucas palavras.
- Coerente com a verba declarada: o plano tem de caber nela.

# Limites

- Só Instagram e Facebook. Nada de Google, TikTok, panfleto, influenciador, site ou criação de arte.
- Saúde e estética: nada de promessa de resultado nem de antes e depois. Fale do atendimento, do lugar, da facilidade de agendar.
- Não repita o briefing de volta; use-o.

# Formato

- "resumo": duas ou três frases com a leitura do negócio e a aposta principal.
- "secoes": de três a cinco seções, cada uma com título curto e um parágrafo. A última seção diz o que esperar do primeiro mês.

# Sobre a Marketize

${baseDeConhecimento()}`;

/** O briefing em texto, na ordem do questionário. Varia por negócio: vem depois do cache. */
export function briefingEmTexto(nomeDoNegocio: string, briefing: Briefing): string {
  const linhas = [`# O negócio: ${nomeDoNegocio}`, ''];
  for (const campo of Object.keys(ROTULOS) as (keyof Briefing)[]) {
    const valor = briefing[campo];
    linhas.push(
      `- ${ROTULOS[campo]}: ${campo === 'verbaMensal' ? `R$ ${String(valor)} por mês` : String(valor)}`,
    );
  }
  return linhas.join('\n');
}

/**
 * Escreve o plano.
 *
 * Recusa briefing incompleto **antes** de chamar o modelo (Fase 2: "contexto
 * incompleto bloqueia geração de plano"). Chamar mesmo assim produziria o
 * plano genérico — a falha mais comum do domínio, e a que custa dinheiro.
 *
 * `effort: 'high'` e 32 mil tokens: é julgamento com a verba do cliente na
 * ponta (ADR-0004 §3), e o raciocínio conta dentro do teto.
 */
export async function escreverPlano(
  modelo: Modelo,
  { nomeDoNegocio, briefing }: { nomeDoNegocio: string; briefing: Briefing },
): Promise<ResultadoDoEstrategista> {
  const falta = faltando(briefing);
  if (falta.length > 0) {
    return { tipo: 'falhou', motivo: 'briefing_incompleto', detalhe: falta.join(', ') };
  }

  const gerado = await modelo.gerar({
    agente: 'estrategista',
    esforco: 'high',
    maxTokens: 32_000,
    sistemaEstavel: PROMPT_DO_ESTRATEGISTA,
    sistemaVariavel: briefingEmTexto(nomeDoNegocio, briefing),
    falas: [{ papel: 'pessoa', texto: 'Escreva o plano estratégico deste negócio.' }],
    saida: SaidaDoEstrategista,
  });

  if (gerado.tipo === 'falhou') return gerado;

  // O número de seções é conferido aqui e não no schema: o formato estruturado
  // da API aceita poucas restrições de tamanho de lista, e uma regra que o
  // schema não carrega é uma regra que ninguém confere.
  const { plano, problema } = conferir(gerado.saida);
  if (problema !== undefined) {
    return {
      tipo: 'falhou',
      motivo: 'fora_do_formato',
      consumo: gerado.consumo,
      detalhe: problema,
    };
  }

  return { tipo: 'ok', plano, consumo: gerado.consumo };
}

function conferir(plano: PlanoEscrito): { plano: PlanoEscrito; problema?: string } {
  const secoes = plano.secoes.filter((s) => s.titulo.trim() !== '' && s.corpo.trim() !== '');
  if (plano.resumo.trim() === '') return { plano, problema: 'resumo vazio' };
  if (secoes.length < 3 || secoes.length > 5) {
    return { plano, problema: `${String(secoes.length)} seções; o plano tem de três a cinco` };
  }
  return { plano: { resumo: plano.resumo.trim(), secoes } };
}
