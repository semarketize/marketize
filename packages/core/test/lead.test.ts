import { describe, expect, it } from 'vitest';
import {
  CONSENTIMENTO,
  SEGMENTOS,
  SEGMENTOS_NA_ORDEM,
  campanhaDoHost,
  leadCapturado,
  normalizarInstagram,
  type RespostasDaCaptura,
} from '../src/lead';

const AGORA = new Date('2026-10-24T14:30:00Z');
const CONTEXTO = { origem: 'finc', agora: AGORA };

const RESPOSTAS: RespostasDaCaptura = {
  nome: 'Marcos Souza',
  telefone: '+5531999998888',
  negocio: 'Padaria Souza',
  instagram: '@padariasouza',
  segmento: 'restaurante',
};

describe('normalizarInstagram', () => {
  /**
   * As quatro grafias que a mesma pessoa cola, dependendo de onde copiou. Sem
   * normalizar, o mesmo perfil vira quatro valores — e o handle nu é o que a
   * API da Meta pede depois (ADR-0012).
   */
  it('as grafias do mesmo perfil chegam ao mesmo handle', () => {
    for (const grafia of [
      'padariasouza',
      '@padariasouza',
      'instagram.com/padariasouza',
      'https://www.instagram.com/padariasouza/?hl=pt',
    ]) {
      expect(normalizarInstagram(grafia)).toBe('padariasouza');
    }
  });

  it('ponto e sublinhado são nome válido de perfil', () => {
    expect(normalizarInstagram('padaria.souza_bh')).toBe('padaria.souza_bh');
  });

  /**
   * O defeito que este teste pegou na primeira versão: sem conferir o host, o
   * link do Facebook virava o "handle" `facebook.com`, e o CRM passava a ter
   * o endereço de outra rede guardado como Instagram da pessoa.
   */
  it('link de outra rede não vira handle', () => {
    expect(normalizarInstagram('https://facebook.com/padaria')).toBeNull();
    expect(normalizarInstagram('facebook.com/padaria')).toBeNull();
    expect(normalizarInstagram('instagram.com')).toBeNull();
    expect(normalizarInstagram('padariasouza.com.br')).toBeNull();
  });

  // O campo é opcional: recusar o envio por causa dele perderia o lead por um
  // dado que a gente nem exige.
  it('vazio e lixo viram nulo, nunca erro', () => {
    expect(normalizarInstagram('')).toBeNull();
    expect(normalizarInstagram('   ')).toBeNull();
    expect(normalizarInstagram('não tenho')).toBeNull();
  });
});

describe('leadCapturado', () => {
  it('as respostas boas viram lead, com consentimento e origem', () => {
    const feito = leadCapturado(RESPOSTAS, CONTEXTO);
    expect(feito).toEqual({
      ok: true,
      lead: {
        nome: 'Marcos Souza',
        telefone: '+5531999998888',
        negocio: 'Padaria Souza',
        instagram: 'padariasouza',
        segmento: 'restaurante',
        origem: 'finc',
        consentimentoVersao: CONSENTIMENTO.versao,
        consentimentoEm: AGORA,
      },
    });
  });

  it('espaço sobrando no nome e no negócio é aparado', () => {
    const feito = leadCapturado(
      { ...RESPOSTAS, nome: '  Marcos   Souza ', negocio: ' Padaria  Souza  ' },
      CONTEXTO,
    );
    expect(feito.ok && feito.lead.nome).toBe('Marcos Souza');
    expect(feito.ok && feito.lead.negocio).toBe('Padaria Souza');
  });

  /**
   * A recusa diz **qual campo**, e não só que algo está errado: a página tem
   * cinco telas, e mensagem solta obriga quem errou a procurar onde.
   */
  it('a recusa nomeia o campo', () => {
    expect(leadCapturado({ ...RESPOSTAS, nome: 'a' }, CONTEXTO)).toMatchObject({
      ok: false,
      campo: 'nome',
    });
    expect(leadCapturado({ ...RESPOSTAS, negocio: '' }, CONTEXTO)).toMatchObject({
      ok: false,
      campo: 'negocio',
    });
    expect(leadCapturado({ ...RESPOSTAS, segmento: 'padaria' }, CONTEXTO)).toMatchObject({
      ok: false,
      campo: 'segmento',
    });
  });

  /**
   * **O telefone é o lead.** Instagram errado é um campo vazio; telefone
   * errado é um lead que não existe — não há como falar com a pessoa, e ela já
   * foi embora da feira. Por isso ele é o único campo validado duas vezes: o
   * formato aqui, e o conteúdo no `telefoneDigitado` da borda.
   */
  it('telefone que não é E.164 não passa', () => {
    for (const ruim of ['31999998888', '+55 31 99999-8888', '5531999998888', '', '+55319']) {
      expect(leadCapturado({ ...RESPOSTAS, telefone: ruim }, CONTEXTO)).toMatchObject({
        ok: false,
        campo: 'telefone',
      });
    }
  });

  it('segmento só sai da lista fechada', () => {
    for (const segmento of SEGMENTOS_NA_ORDEM) {
      expect(leadCapturado({ ...RESPOSTAS, segmento }, CONTEXTO).ok).toBe(true);
    }
  });
});

describe('o contrato da tela', () => {
  // A página desenha um botão por segmento a partir de SEGMENTOS_NA_ORDEM; um
  // valor sem rótulo apareceria na tela como a chave crua.
  it('todo segmento tem rótulo em português', () => {
    for (const segmento of SEGMENTOS_NA_ORDEM) {
      expect(SEGMENTOS[segmento].length).toBeGreaterThan(3);
    }
    expect(SEGMENTOS_NA_ORDEM).toHaveLength(Object.keys(SEGMENTOS).length);
  });

  /**
   * Mudar o texto sem mudar a versão deixaria linhas antigas e novas
   * apontando para o mesmo `finc-v1` com conteúdos diferentes — que é
   * exatamente o que a versão existe para impedir.
   */
  it('o consentimento tem texto e versão', () => {
    expect(CONSENTIMENTO.versao).toMatch(/^finc-v\d+$/);
    expect(CONSENTIMENTO.texto).toContain('WhatsApp');
  });
});

describe('campanhaDoHost', () => {
  it('o subdomínio é a campanha', () => {
    expect(campanhaDoHost('finc.semarketize.com', 'padrao')).toBe('finc');
    expect(campanhaDoHost('FINC.semarketize.com', 'padrao')).toBe('finc');
    expect(campanhaDoHost('expo-rio-2027.semarketize.com', 'padrao')).toBe('expo-rio-2027');
  });

  /**
   * O `Host` é entrada do cliente. O estrago possível é um lead com a campanha
   * errada, não acesso a nada — mas nada que venha de fora chega inteiro a uma
   * coluna, e por isso o formato é fechado.
   */
  it('host forjado ou estranho cai no padrão, nunca vira rótulo', () => {
    for (const host of [
      null,
      '',
      'semarketize.com',
      'localhost:3002',
      '127.0.0.1:3009',
      'app.semarketize.com',
      'gestor.semarketize.com',
      'f.semarketize.com',
      "'; drop table leads; --.semarketize.com",
      'MAIÚSCULA_COM_ACENTO.semarketize.com',
      'a'.repeat(31) + '.semarketize.com',
    ]) {
      expect(campanhaDoHost(host, 'padrao')).toBe('padrao');
    }
  });
});
