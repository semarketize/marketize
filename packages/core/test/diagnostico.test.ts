import { describe, expect, it } from 'vitest';
import { diagnosticar } from '../src/campanha/diagnostico';

/*
  O mesmo 17 do `@marketize/ads`, repetido aqui como número porque `core` não
  depende de `ads` — inverter isso para compartilhar uma constante poria o
  domínio atrás do adaptador. **Quem guarda as duas juntas é o teste do
  worker**, que depende dos dois pacotes.
*/
const RAIO_MINIMO_DA_CIDADE_KM = 17;

describe('a recusa da Meta virando próximo passo', () => {
  /*
    A regra que governa este arquivo: **nenhuma recusa termina a conversa.**
    Até 20/10/2026 toda falha que não fosse token dizia "a equipe já foi
    avisada e te chama por aqui", e paravam ali.
  */
  it('o raio fora dos limites vira um conserto que a gente sabe fazer', () => {
    const d = diagnosticar(
      'O raio geográfico selecionado por você não está dentro dos limites especificados.',
    );
    expect(d.destino).toBe('ajuste');
    if (d.destino !== 'ajuste') return;
    expect(d.remedio).toEqual({ tipo: 'mira_na_cidade', raioKm: RAIO_MINIMO_DA_CIDADE_KM });
    expect(d.oQueMuda).toContain('17 km');
  });

  it('reconhece a recusa em inglês também, porque o idioma vem da conta', () => {
    const d = diagnosticar('radius is not within the specified limits');
    expect(d.destino === 'ajuste' && d.remedio.raioKm).toBe(RAIO_MINIMO_DA_CIDADE_KM);
  });

  it('endereço que a Meta não achou também cai na cidade', () => {
    const d = diagnosticar('Invalid parameter: could not geocode the address provided');
    expect(d.destino).toBe('ajuste');
  });

  it('a verba recusada é escolha de quem paga, então o agente pergunta', () => {
    const d = diagnosticar('O orçamento diário é muito baixo para este público.');
    expect(d.destino).toBe('me_diga');
    if (d.destino !== 'me_diga') return;
    expect(d.oQuePedir).toContain('verba');
  });

  it('conta sem forma de pagamento é do lado dele, e a frase diz onde resolver', () => {
    const d = diagnosticar('There is no valid payment method on this ad account');
    expect(d.destino).toBe('sua_vez');
    if (d.destino !== 'sua_vez') return;
    expect(d.oQueFazer).toContain('Gerenciador de Anúncios');
  });

  it('publicação recusada como anúncio: o agente pede outra', () => {
    expect(diagnosticar('This post is not eligible to be promoted').destino).toBe('me_diga');
  });

  it('o que a gente não sabe ler devolve a frase da Meta, não um silêncio', () => {
    const d = diagnosticar('Um erro novo que ninguém mapeou ainda');
    expect(d.destino).toBe('nao_sei');
    if (d.destino !== 'nao_sei') return;
    expect(d.oQueAMetaDisse).toBe('Um erro novo que ninguém mapeou ainda');
  });
});
