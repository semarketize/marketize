/**
 * T0.14 — a credencial de uma superfície não vale na outra.
 *
 * O critério de aceite da Fase 0 diz: "credencial de cliente **não** autentica
 * no painel gestor — provado por teste". Esta é a prova na camada do selo; a
 * do banco está em `packages/db/test/operadores.test.ts`, e a do papel no
 * `lerSessao` do gestor.
 *
 * **São três camadas de propósito.** Com segredo único, a única barreira seria
 * um `if` conferindo o papel — e um `if` é exatamente o que erode quando
 * alguém refatora com pressa. Aqui, tirar qualquer uma das três ainda deixa
 * duas de pé.
 */
import { describe, expect, it } from 'vitest';
import { criarPortDeSessao } from '../src/selo';
import { NOME_DO_COOKIE, NOME_DO_COOKIE_DO_GESTOR } from '../src/cookie';

const SEGREDO_DO_CLIENTE = 'segredo-do-app-do-cliente-com-tamanho-suficiente';
const SEGREDO_DO_GESTOR = 'segredo-do-painel-de-operacao-bem-diferente';

const portalDoCliente = criarPortDeSessao({ segredo: SEGREDO_DO_CLIENTE, validadeEmDias: 30 });
const portalDoGestor = criarPortDeSessao({ segredo: SEGREDO_DO_GESTOR, validadeEmDias: 1 });

const SESSAO_DE_CLIENTE = {
  userId: '11111111-1111-1111-1111-111111111111',
  accountId: '22222222-2222-2222-2222-222222222222',
  papel: 'cliente' as const,
};

const SESSAO_DE_OPERADOR = {
  userId: '33333333-3333-3333-3333-333333333333',
  accountId: '',
  papel: 'admin' as const,
};

describe('segredos separados', () => {
  it('selo de cliente não abre no gestor', () => {
    const selo = portalDoCliente.selar(SESSAO_DE_CLIENTE);
    // Abre na própria superfície...
    expect(portalDoCliente.abrir(selo)?.sessao.papel).toBe('cliente');
    // ...e não na outra. Não é o papel que recusa aqui: é a assinatura.
    expect(portalDoGestor.abrir(selo)).toBeUndefined();
  });

  it('selo de operador não abre no app do cliente', () => {
    const selo = portalDoGestor.selar(SESSAO_DE_OPERADOR);
    expect(portalDoGestor.abrir(selo)?.sessao.papel).toBe('admin');
    expect(portalDoCliente.abrir(selo)).toBeUndefined();
  });

  it('nem trocando o papel dentro do corpo — mexer no corpo quebra a assinatura', () => {
    const selo = portalDoCliente.selar(SESSAO_DE_CLIENTE);
    const [corpo, assinatura] = selo.split('.');

    const adulterado = JSON.parse(Buffer.from(String(corpo), 'base64url').toString('utf8'));
    adulterado.p = 'admin';
    const corpoNovo = Buffer.from(JSON.stringify(adulterado), 'utf8').toString('base64url');

    const forjado = `${corpoNovo}.${assinatura}`;
    expect(portalDoCliente.abrir(forjado)).toBeUndefined();
    expect(portalDoGestor.abrir(forjado)).toBeUndefined();
  });
});

describe('cookies separados', () => {
  it('os nomes são diferentes', () => {
    // Em produção o host já separaria. Em desenvolvimento os dois apps são
    // `localhost`, e cookie ignora porta — com um nome só, o do cliente
    // chegaria ao gestor.
    expect(NOME_DO_COOKIE).not.toBe(NOME_DO_COOKIE_DO_GESTOR);
  });
});

describe('a validade de cada superfície', () => {
  it('a do gestor é mais curta que a do cliente', () => {
    const doCliente = portalDoCliente.abrir(portalDoCliente.selar(SESSAO_DE_CLIENTE));
    const doGestor = portalDoGestor.abrir(portalDoGestor.selar(SESSAO_DE_OPERADOR));

    const duracao = (lida: NonNullable<typeof doCliente>) =>
      lida.expiraEm.getTime() - lida.emitidaEm.getTime();

    // O painel lê todas as contas; o portal, uma. Trinta dias ali existem
    // porque o cliente abre uma vez por mês — não é um padrão a copiar.
    expect(duracao(doGestor!)).toBeLessThan(duracao(doCliente!));
  });
});

describe('o papel que sai do selo é o que entrou', () => {
  it('operador não vira cliente nem ganha conta no caminho', () => {
    const lida = portalDoGestor.abrir(portalDoGestor.selar(SESSAO_DE_OPERADOR));
    expect(lida?.sessao.papel).toBe('admin');
    // Vazio de propósito: operador não pertence a conta nenhuma, e um
    // `accountId` preenchido aqui seria ele se passando por cliente de alguma.
    expect(lida?.sessao.accountId).toBe('');
  });
});
