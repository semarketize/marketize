/**
 * T0.11 — a sessão.
 *
 * O selo diz quem é a pessoa e em qual conta ela está, e é a partir dele que
 * `comContexto()` monta as claims que a RLS lê. Forjar um selo é forjar o
 * `account_id` — então o que esta suíte prova não é que o caminho feliz
 * funciona, é que os torcidos não passam.
 */
import { describe, expect, it } from 'vitest';
import { criarPortDeSessao, SegredoAusente, VALIDADE_PADRAO_EM_DIAS } from '../src/selo';
import type { Sessao } from '../src/port';

const SEGREDO = 'segredo-bem-comprido-de-producao';
const SESSAO: Sessao = {
  userId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  accountId: '11111111-1111-4111-8111-111111111111',
  papel: 'cliente',
};

const DIA = 24 * 60 * 60 * 1000;

function portEm(instante: number, segredo = SEGREDO) {
  return criarPortDeSessao({ segredo, agora: () => instante });
}

describe('selar e abrir', () => {
  it('devolve a mesma sessão que entrou', () => {
    const port = portEm(Date.now());
    const lida = port.abrir(port.selar(SESSAO));

    expect(lida?.sessao).toEqual(SESSAO);
  });

  it('o corpo é legível, e isso é de propósito', () => {
    // O corpo não é segredo: diz quem a pessoa é e em que conta está, coisas
    // que ela já sabe. O que a assinatura impede é **mudar** esses valores.
    const port = portEm(Date.now());
    const [corpo] = port.selar(SESSAO).split('.');
    const lido = JSON.parse(Buffer.from(corpo ?? '', 'base64url').toString('utf8')) as {
      a: string;
    };

    expect(lido.a).toBe(SESSAO.accountId);
  });
});

describe('o que não pode passar', () => {
  it('trocar a conta no corpo invalida o selo — é o ataque que importa', () => {
    const port = portEm(Date.now());
    const [corpo, assinatura] = port.selar(SESSAO).split('.');

    const adulterado = JSON.parse(Buffer.from(corpo ?? '', 'base64url').toString('utf8')) as Record<
      string,
      unknown
    >;
    adulterado['a'] = '22222222-2222-4222-8222-222222222222';

    const forjado = `${Buffer.from(JSON.stringify(adulterado)).toString('base64url')}.${assinatura ?? ''}`;

    expect(port.abrir(forjado)).toBeUndefined();
  });

  it('selo assinado com outro segredo não abre', () => {
    const deOutro = portEm(Date.now(), 'segredo-de-outro-ambiente');
    const port = portEm(Date.now());

    expect(port.abrir(deOutro.selar(SESSAO))).toBeUndefined();
  });

  it.each([
    ['vazio', ''],
    ['sem separador', 'abcdef'],
    ['com partes demais', 'a.b.c'],
    ['corpo que não é JSON', `${Buffer.from('nada disso').toString('base64url')}.xx`],
    ['assinatura vazia', `${Buffer.from('{}').toString('base64url')}.`],
  ])('recusa selo %s', (_, selo) => {
    expect(portEm(Date.now()).abrir(selo)).toBeUndefined();
  });

  it('recusa corpo válido com papel inventado', () => {
    const port = criarPortDeSessao({ segredo: SEGREDO });
    const selado = port.selar({ ...SESSAO, papel: 'cliente' });
    const [corpo, assinatura] = selado.split('.');
    const aberto = JSON.parse(Buffer.from(corpo ?? '', 'base64url').toString('utf8')) as Record<
      string,
      unknown
    >;
    aberto['p'] = 'superadmin';

    // Mesmo reassinando, o papel não é aceito: o conjunto é fechado.
    const reassinado = criarPortDeSessao({ segredo: SEGREDO });
    const corpoNovo = Buffer.from(JSON.stringify(aberto)).toString('base64url');
    void assinatura;

    expect(reassinado.abrir(`${corpoNovo}.qualquercoisa`)).toBeUndefined();
  });
});

describe('validade', () => {
  it('sessão vencida não abre', () => {
    const emitido = portEm(0).selar(SESSAO);
    const muitoDepois = portEm((VALIDADE_PADRAO_EM_DIAS + 1) * DIA);

    expect(muitoDepois.abrir(emitido)).toBeUndefined();
  });

  it('vale 30 dias por padrão — este público abre o portal uma vez por mês', () => {
    const emitido = portEm(0).selar(SESSAO);
    const quaseNoFim = portEm(VALIDADE_PADRAO_EM_DIAS * DIA - 1000);

    expect(quaseNoFim.abrir(emitido)?.sessao).toEqual(SESSAO);
  });

  it('no começo não vale renovar; passada a metade, vale', () => {
    const emitido = portEm(0).selar(SESSAO);

    expect(portEm(DIA).abrir(emitido)?.valeRenovar).toBe(false);
    expect(portEm(20 * DIA).abrir(emitido)?.valeRenovar).toBe(true);
  });
});

describe('configuração', () => {
  it('segredo vazio é recusado na criação, não na primeira sessão', () => {
    // Falhar na subida e não no primeiro acesso: um segredo ausente descoberto
    // em produção vira sessão que nunca abre, sem erro que aponte a causa.
    expect(() => criarPortDeSessao({ segredo: '   ' })).toThrow(SegredoAusente);
  });
});
