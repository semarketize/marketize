import { describe, expect, it, vi } from 'vitest';
import { clienteDaConta, provedorDoAmbiente } from '../src/cliente';
import { provedorDeAndaime } from '../src/andaime';

const pagador = {
  nome: 'Marcos Souza',
  cpfCnpj: '12345678901',
  email: 'm@souza.com.br',
  referenciaExterna: 'conta_1',
};

describe('o cliente da conta no provedor', () => {
  it('reaproveita o que já está gravado, sem criar outro lá', async () => {
    const { provedor } = provedorDeAndaime();
    const criar = vi.spyOn(provedor, 'criarCliente');

    const id = await clienteDaConta(provedor, {
      lerSalvo: () => Promise.resolve('cus_salvo'),
      salvar: () => Promise.reject(new Error('não devia gravar')),
      pagador: () => Promise.resolve(pagador),
    });

    expect(id).toBe('cus_salvo');
    expect(criar).not.toHaveBeenCalled();
  });

  it('cria no primeiro pagamento e devolve o que ficou gravado', async () => {
    const { provedor } = provedorDeAndaime();
    let gravado: string | undefined;

    const id = await clienteDaConta(provedor, {
      lerSalvo: () => Promise.resolve(undefined),
      salvar: (novo) => {
        gravado = novo;
        return Promise.resolve('cus_que_venceu_a_corrida');
      },
      pagador: () => Promise.resolve(pagador),
    });

    expect(gravado).toMatch(/^andaime_cus_/);
    expect(id).toBe('cus_que_venceu_a_corrida');
  });

  it('sem pagador, não cria nada', async () => {
    const { provedor } = provedorDeAndaime();
    const criar = vi.spyOn(provedor, 'criarCliente');

    const id = await clienteDaConta(provedor, {
      lerSalvo: () => Promise.resolve(undefined),
      salvar: () => Promise.reject(new Error('não devia gravar')),
      pagador: () => Promise.resolve(undefined),
    });

    expect(id).toBeUndefined();
    expect(criar).not.toHaveBeenCalled();
  });
});

describe('o provedor do ambiente', () => {
  it('sem chave, é o andaime — o padrão é não cobrar', () => {
    expect(provedorDoAmbiente({}).andaime).toBeDefined();
    expect(provedorDoAmbiente({ ASAAS_CHAVE: '  ' }).andaime).toBeDefined();
  });

  it('com chave, é o Asaas', () => {
    expect(provedorDoAmbiente({ ASAAS_CHAVE: 'chave' }).andaime).toBeUndefined();
  });
});
