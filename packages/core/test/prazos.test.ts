import { describe, expect, it } from 'vitest';
import {
  LEITURA_APOS_PAGAR_EM_MINUTOS,
  LEMBRETE_EM_MINUTOS,
  VALIDADE_EM_MINUTOS,
  podeSerLida,
  proximoPasso,
  venceEm,
  type PrazosDaCobranca,
} from '../src/cobranca/prazos';

/** O instante zero de todos os testes. Data fixa, nunca `new Date()`. */
const CRIADA = new Date('2026-10-06T12:00:00.000Z');

const minutos = (quantos: number) => new Date(CRIADA.getTime() + quantos * 60 * 1000);

const aberta = (extra: Partial<PrazosDaCobranca> = {}): PrazosDaCobranca => ({
  estado: 'aberta',
  criadaEm: CRIADA,
  ...extra,
});

describe('os prazos do ADR-0018', () => {
  it('o vencimento é trinta minutos depois de criar', () => {
    expect(venceEm(CRIADA)).toEqual(minutos(VALIDADE_EM_MINUTOS));
  });

  it('não faz nada antes do minuto vinte', () => {
    expect(proximoPasso(aberta(), minutos(19)).tipo).toBe('nada');
  });

  it('lembra no minuto vinte, com o QR ainda vivo', () => {
    expect(proximoPasso(aberta(), minutos(LEMBRETE_EM_MINUTOS)).tipo).toBe('lembrar');
    // A premissa do lembrete: ele só serve se a pessoa ainda puder pagar.
    expect(podeSerLida(aberta(), minutos(LEMBRETE_EM_MINUTOS))).toBe(true);
  });

  it('não lembra duas vezes', () => {
    const jaLembrada = aberta({ lembradaEm: minutos(20) });
    expect(proximoPasso(jaLembrada, minutos(25)).tipo).toBe('nada');
  });

  it('expira no minuto trinta', () => {
    expect(proximoPasso(aberta(), minutos(VALIDADE_EM_MINUTOS)).tipo).toBe('expirar');
  });

  it('não lembra depois de expirar — lembrete fora do prazo é aviso de óbito', () => {
    expect(proximoPasso(aberta(), minutos(31)).tipo).toBe('expirar');
  });

  it('desfecho não gera passo: vencida, cancelada e reembolsada ficam quietas', () => {
    for (const estado of ['vencida', 'cancelada', 'reembolsada'] as const) {
      expect(proximoPasso({ estado, criadaEm: CRIADA }, minutos(90)).tipo).toBe('nada');
    }
  });
});

describe('pago decide antes do relógio', () => {
  /*
    O caso que justifica a ordem dentro de `proximoPasso`. Com o teste dos
    trinta minutos vindo primeiro, quem paga no minuto 29 veria a cobrança
    expirar um minuto depois de ter pagado.
  */
  it('quem paga no minuto 29 lê até o minuto 44', () => {
    const paga: PrazosDaCobranca = { estado: 'paga', criadaEm: CRIADA, pagaEm: minutos(29) };

    expect(proximoPasso(paga, minutos(31)).tipo).toBe('nada');
    expect(podeSerLida(paga, minutos(31))).toBe(true);
    expect(podeSerLida(paga, minutos(43))).toBe(true);

    expect(proximoPasso(paga, minutos(44)).tipo).toBe('encerrar');
    expect(podeSerLida(paga, minutos(44))).toBe(false);
  });

  it('a janela de leitura são quinze minutos contados do pagamento', () => {
    const paga: PrazosDaCobranca = { estado: 'paga', criadaEm: CRIADA, pagaEm: minutos(2) };
    const fecha = 2 + LEITURA_APOS_PAGAR_EM_MINUTOS;

    expect(podeSerLida(paga, minutos(fecha - 1))).toBe(true);
    expect(podeSerLida(paga, minutos(fecha))).toBe(false);
  });
});

describe('a leitura não depende de o cron ter passado', () => {
  /*
    O defeito que esta suíte existe para travar. `podeSerLida` derivava de
    `proximoPasso`, e aí a resposta mudava conforme o agendamento tivesse ou
    não marcado a cobrança como vencida — mesma situação, duas respostas.
  */
  it('aberta e vencida respondem igual depois dos trinta minutos', () => {
    const naoPaga = minutos(31);

    expect(podeSerLida({ estado: 'aberta', criadaEm: CRIADA }, naoPaga)).toBe(false);
    expect(podeSerLida({ estado: 'vencida', criadaEm: CRIADA }, naoPaga)).toBe(false);
  });

  it('e também antes deles', () => {
    const dentro = minutos(5);

    expect(podeSerLida({ estado: 'aberta', criadaEm: CRIADA }, dentro)).toBe(true);
    expect(podeSerLida({ estado: 'vencida', criadaEm: CRIADA }, dentro)).toBe(true);
  });
});
