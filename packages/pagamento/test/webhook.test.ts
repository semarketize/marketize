import { describe, expect, it } from 'vitest';
import { eventoDe, tokenConfere } from '../src/webhook';
import { estadoDe } from '../src/asaas';

const corpoDe = (extra: Record<string, unknown> = {}) => ({
  id: 'evt_0001',
  event: 'PAYMENT_RECEIVED',
  payment: {
    id: 'pay_abc',
    status: 'RECEIVED',
    externalReference: 'ref_do_nosso_lado',
    value: 510.0,
    ...extra,
  },
});

describe('o token do webhook', () => {
  it('aceita o token certo', () => {
    expect(tokenConfere({ cabecalho: 'segredo', esperado: 'segredo' })).toBe(true);
  });

  it('recusa token errado, ausente e vazio', () => {
    expect(tokenConfere({ cabecalho: 'outro', esperado: 'segredo' })).toBe(false);
    expect(tokenConfere({ cabecalho: null, esperado: 'segredo' })).toBe(false);
    expect(tokenConfere({ cabecalho: undefined, esperado: 'segredo' })).toBe(false);
    expect(tokenConfere({ cabecalho: '', esperado: 'segredo' })).toBe(false);
  });

  it('recusa tamanho diferente sem estourar', () => {
    // `timingSafeEqual` lança quando os tamanhos diferem, e o estouro em si
    // seria o vazamento que a comparação em tempo constante existe para evitar.
    expect(() => tokenConfere({ cabecalho: 'curto', esperado: 'bem mais longo' })).not.toThrow();
    expect(tokenConfere({ cabecalho: 'curto', esperado: 'bem mais longo' })).toBe(false);
  });
});

describe('a leitura do evento', () => {
  it('traduz o que interessa', () => {
    expect(eventoDe(corpoDe())).toEqual({
      idDoEvento: 'evt_0001',
      tipo: 'PAYMENT_RECEIVED',
      idNoProvedor: 'pay_abc',
      referenciaExterna: 'ref_do_nosso_lado',
      estado: 'paga',
      valor: 51000,
    });
  });

  it('o valor volta para centavos inteiros, sem resto de float', () => {
    // 0.07 e 1234.56 em reais são onde a multiplicação por 100 costuma deixar
    // .00000001 pendurado. O `Math.round` na borda é o que impede isso virar
    // um centavo de diferença numa conferência de cobrança.
    expect(eventoDe(corpoDe({ value: 0.07 }))?.valor).toBe(7);
    expect(eventoDe(corpoDe({ value: 1234.56 }))?.valor).toBe(123456);
  });

  it('sem id no envelope, a chave de idempotência é evento mais cobrança', () => {
    const { id: _ignorado, ...semId } = corpoDe();
    expect(eventoDe(semId)?.idDoEvento).toBe('PAYMENT_RECEIVED:pay_abc');
  });

  it('devolve undefined em vez de lançar quando o payload não serve', () => {
    // Um 500 nosso faria o Asaas reentregar para sempre, e a fila não drena.
    expect(eventoDe(undefined)).toBeUndefined();
    expect(eventoDe(null)).toBeUndefined();
    expect(eventoDe('texto')).toBeUndefined();
    expect(eventoDe({ event: 'PAYMENT_RECEIVED' })).toBeUndefined();
    expect(eventoDe({ payment: { id: 'pay_abc' } })).toBeUndefined();
    expect(eventoDe({ event: 'X', payment: { status: 'RECEIVED' } })).toBeUndefined();
  });
});

describe('o status desconhecido não vira dinheiro recebido', () => {
  /*
    O invariante deste `switch`. Errar para "não pagou" é recuperável — o
    lembrete dispara, a pessoa paga de novo. Errar para "pagou" sobe campanha
    sem receber, e isso não tem volta automática.
  */
  it('status novo ou ausente cai em aberta', () => {
    expect(estadoDe(undefined)).toBe('aberta');
    expect(estadoDe('UM_STATUS_QUE_O_ASAAS_AINDA_NAO_INVENTOU')).toBe('aberta');
    expect(estadoDe('PENDING')).toBe('aberta');
  });

  it('só os três de recebimento viram paga', () => {
    expect(estadoDe('RECEIVED')).toBe('paga');
    expect(estadoDe('CONFIRMED')).toBe('paga');
    expect(estadoDe('RECEIVED_IN_CASH')).toBe('paga');
  });

  it('estorno e disputa viram cancelada, não paga', () => {
    for (const status of [
      'REFUNDED',
      'REFUND_REQUESTED',
      'CHARGEBACK_REQUESTED',
      'CHARGEBACK_DISPUTE',
      'AWAITING_CHARGEBACK_REVERSAL',
    ]) {
      expect(estadoDe(status)).toBe('cancelada');
    }
  });

  it('vencida é vencida', () => {
    expect(estadoDe('OVERDUE')).toBe('vencida');
  });
});
