/**
 * Os sinais de robô, puros — sem banco, sem Meta.
 *
 * As frases de robô aqui são as de verdade, copiadas do que a Coelba, a Claro e
 * o gov.br mandaram para o agente em outubro/2026. As de gente também importam
 * tanto quanto: silenciar uma pessoa por engano é perder um cliente, e é por
 * isso que um sinal sozinho nunca basta.
 */
import { describe, expect, it } from 'vitest';
import { pareceFraseDeRobo, pareceRobo, sinaisDeRobo } from '../src/robos';

describe('frase de robô', () => {
  it.each([
    'Você está com problemas técnicos em qual serviço? *1-* Claro Móvel 📱 *2-* Claro Tv 📺 *3-* Claro Residencial',
    'Para resolver sua solicitação de forma rápida e prática, *acesse o Minha Claro* e utilize o autoatendimento: 📲',
    'Ou, *se preferir*, escolha uma das opções: *1-* Ajuda com o login *2-* Sair',
    '🤖 Irei encerrar a sua sessão dentro de algumas horas.',
    'Olá! Eu sou a assistente virtual da Neoenergia Coelba.',
    'Não consegui entender o que você enviou. Por favor, digite o *documento fiscal CPF/CNPJ* do titular da conta.',
  ])('reconhece: %s', (texto) => {
    expect(pareceFraseDeRobo(texto)).toBe(true);
  });

  it.each([
    'não entendi, pode explicar de novo?',
    'Oi, tudo bem? Vi o anúncio de vocês no Instagram',
    'quero anunciar minha padaria, vendo 1 pão e 2 cafés por R$ 5',
    'meu CPF já está no cadastro',
    'pode encerrar a campanha da semana passada?',
  ])('não confunde gente: %s', (texto) => {
    expect(pareceFraseDeRobo(texto)).toBe(false);
  });
});

describe('os sinais', () => {
  const agora = new Date('2026-11-03T12:00:10Z');
  const agenteFalou = new Date('2026-11-03T12:00:08Z');

  it('resposta em até 3 segundos depois da nossa é um sinal', () => {
    expect(
      sinaisDeRobo({
        texto: 'ok',
        recebidaEm: agora,
        vezesDesteTexto: 0,
        ultimaFalaDoAgenteEm: agenteFalou,
      }),
    ).toEqual(['respondeu_rapido_demais']);
  });

  /**
   * O carimbo da Meta vem em segundos inteiros, então a mensagem pode parecer
   * ter chegado até um segundo **antes** da nossa resposta. Mais que isso é
   * mensagem escrita enquanto o agente pensava — gente mandando duas seguidas.
   */
  it('mensagem escrita enquanto o agente pensava não conta como rápida', () => {
    const antes = new Date('2026-11-03T12:00:05Z');
    expect(
      sinaisDeRobo({
        texto: 'e outra coisa',
        recebidaEm: antes,
        vezesDesteTexto: 0,
        ultimaFalaDoAgenteEm: agenteFalou,
      }),
    ).toEqual([]);
  });

  it('o mesmo texto pela terceira vez na hora é um sinal', () => {
    expect(
      sinaisDeRobo({
        texto: 'oi',
        recebidaEm: agora,
        vezesDesteTexto: 2,
        ultimaFalaDoAgenteEm: undefined,
      }),
    ).toEqual(['repetiu_o_mesmo_texto']);
  });

  /**
   * O robô do gov.br respondia em ~7 segundos e não usava frase de menu: só
   * mandou a mesma mensagem longa 3.346 vezes. Pelos dois sinais ele nunca
   * seria pego. Gente não repete o mesmo parágrafo cinco vezes na hora — no
   * máximo repete "oi" ou "?", e por isso o texto curto não entra nesta conta.
   */
  it('o mesmo texto longo pela quinta vez conta dobrado, e o curto não', () => {
    const longo = 'Parece que você está aguardando a validação da sua conta.';
    expect(
      pareceRobo(
        sinaisDeRobo({
          texto: longo,
          recebidaEm: agora,
          vezesDesteTexto: 4,
          ultimaFalaDoAgenteEm: undefined,
        }),
      ),
    ).toBe(true);
    expect(
      pareceRobo(
        sinaisDeRobo({
          texto: 'alô?',
          recebidaEm: agora,
          vezesDesteTexto: 9,
          ultimaFalaDoAgenteEm: undefined,
        }),
      ),
    ).toBe(false);
  });

  it('um sinal sozinho não é robô; dois são', () => {
    expect(pareceRobo(['respondeu_rapido_demais'])).toBe(false);
    expect(pareceRobo(['frase_de_robo'])).toBe(false);
    expect(pareceRobo(['frase_de_robo', 'repetiu_o_mesmo_texto'])).toBe(true);
  });
});
