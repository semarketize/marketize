import { valorEmReais } from '@marketize/core/dominio';
import type { ContextoDoAssistente } from '../../_dados/assistente';

/**
 * As respostas enquanto o agente não existe — andaime declarado.
 *
 * `packages/agents` não foi construído (Fases 3 e 4). O que isto faz é
 * **derivar a resposta dos dados reais da conta**: qual campanha tem o melhor
 * custo por resultado, quanto da verba já foi usada, o que está parado. Nada
 * aqui inventa número, e por isso o que a tela mostra é conferível contra o
 * gerenciador de anúncios.
 *
 * **O que isto não faz, e não deve fingir que faz:** entender pergunta escrita
 * livre. A classificação é por palavra, como o `parecePedidoDeAcao` do worker
 * — e pelo mesmo motivo: é andaime que segura a interface de pé até o modelo
 * entrar, não uma tentativa de ser o modelo.
 *
 * Quando o agente chegar, esta função sai inteira e o painel passa a chamar a
 * ação de servidor. A assinatura é a mesma de propósito.
 */
export type Troca = {
  pergunta: string;
  resposta: string;
  /** Para onde a conversa termina quando ela chega numa ação (ADR-0017 §2). */
  saida?: { rotulo: string; href: string };
};

export function responderSobre(pergunta: string, contexto: ContextoDoAssistente): Troca {
  const texto = pergunta.toLowerCase();

  if (/(melhor|pior|qual campanha|rendendo|funcionando)/.test(texto)) {
    return { pergunta, ...sobreDesempenho(contexto) };
  }

  if (/(verba|investir|aumentar|gastar|or[çc]amento)/.test(texto)) {
    return { pergunta, ...sobreVerba(contexto) };
  }

  if (/(melhorar|resultado|otimizar|o que fa[çz]|dica)/.test(texto)) {
    return { pergunta, ...sobreMelhorias(contexto) };
  }

  return {
    pergunta,
    resposta:
      'Ainda não sei responder isso por aqui — meu lado que entende pergunta escrita entra na Fase 3. ' +
      'Por enquanto consigo falar sobre o desempenho das suas campanhas, sua verba e o que dá para melhorar. ' +
      'Para qualquer outra coisa, a conversa no WhatsApp continua valendo.',
  };
}

/** Qual campanha rende mais, pelo custo por resultado dos últimos 7 dias. */
function sobreDesempenho(contexto: ContextoDoAssistente): Omit<Troca, 'pergunta'> {
  const metricas = contexto.metricas['7dias'];
  const noAr = contexto.campanhas.filter((c) => c.estado === 'ativa');

  const comCusto = noAr
    .map((c) => ({ campanha: c, m: metricas[c.id] }))
    .filter((x) => x.m !== undefined && x.m.resultados > 0)
    .sort((a, b) => valorEmReais(a.m!.custoPorResultado) - valorEmReais(b.m!.custoPorResultado));

  const melhor = comCusto[0];
  if (melhor === undefined) {
    return {
      resposta:
        'Nenhuma das suas campanhas trouxe resultado nos últimos 7 dias, então ainda não dá para dizer qual vai melhor. ' +
        'Campanha nova costuma levar uns três dias para a plataforma achar o público.',
      saida: { rotulo: 'Ver as campanhas', href: '/anuncios' },
    };
  }

  const pior = comCusto[comCusto.length - 1];
  const linhas = [
    `"${melhor.campanha.nome}" é a que está rendendo mais: ${melhor.m!.resultados} resultados a ${melhor.m!.custoPorResultado} cada nos últimos 7 dias.`,
  ];

  if (pior !== undefined && pior.campanha.id !== melhor.campanha.id) {
    linhas.push(
      `A mais cara é "${pior.campanha.nome}", a ${pior.m!.custoPorResultado} por resultado — ` +
        'o que não quer dizer que ela esteja errada: públicos diferentes custam diferente.',
    );
  }

  return {
    resposta: linhas.join('\n\n'),
    saida: { rotulo: `Abrir ${melhor.campanha.nome}`, href: `/anuncios/${melhor.campanha.id}` },
  };
}

/** Quanto da verba prevista já rodou, e o que isso significa. */
function sobreVerba(contexto: ContextoDoAssistente): Omit<Troca, 'pergunta'> {
  const metricas = contexto.metricas['30dias'];
  const noAr = contexto.campanhas.filter((c) => c.estado === 'ativa');

  const previsto = noAr.reduce((soma, c) => soma + valorEmReais(c.verba), 0);
  const gasto = noAr.reduce((soma, c) => soma + valorEmReais(metricas[c.id]?.gasto ?? ''), 0);
  const usado = previsto > 0 ? Math.round((gasto / previsto) * 100) : 0;

  return {
    resposta:
      `Nos últimos 30 dias você usou ${emReais(gasto)} dos ${emReais(previsto)} previstos — ${String(usado)}% da verba.\n\n` +
      'Sobre aumentar: a taxa de gestão cai conforme a faixa sobe, então investir mais às vezes custa menos no total. ' +
      'Mas quem decide isso é você, e eu só sugiro depois de ver qual campanha absorveria bem a verba a mais.',
    saida: { rotulo: 'Ver seu plano de mídia', href: '/plano/midia' },
  };
}

/** O que dá para fazer agora, a partir do que a conta tem. */
function sobreMelhorias(contexto: ContextoDoAssistente): Omit<Troca, 'pergunta'> {
  const paradas = contexto.campanhas.filter((c) => c.estado === 'pausada');
  const emRevisao = contexto.campanhas.filter((c) => c.estado === 'em_revisao');

  const sugestoes: string[] = [];

  if (paradas.length > 0) {
    sugestoes.push(
      `Você tem ${String(paradas.length)} campanha${paradas.length === 1 ? '' : 's'} pausada${paradas.length === 1 ? '' : 's'} — ` +
        `${paradas.map((c) => `"${c.nome}"`).join(', ')}. Verba parada não traz resultado nenhum.`,
    );
  }

  if (emRevisao.length > 0) {
    sugestoes.push(
      `${String(emRevisao.length)} está em revisão na plataforma. Isso costuma sair sozinho em algumas horas; se passar de um dia, me avise.`,
    );
  }

  sugestoes.push(
    'O que mais move resultado em negócio de bairro é a arte: foto sua, do seu produto, com luz do dia. ' +
      'Banco de imagem rende menos porque não parece de ninguém.',
  );

  return {
    resposta: sugestoes.join('\n\n'),
    saida: { rotulo: 'Ver seus criativos', href: '/configuracoes/negocio/criativos' },
  };
}

const emReais = (valor: number) =>
  valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2 });
