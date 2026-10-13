import { provedorAsaas } from './asaas';
import { provedorDeAndaime, type Andaime } from './andaime';
import type { NovoCliente, ProvedorDePagamento } from './porta';

/**
 * O cliente da conta no provedor — um por conta, criado no primeiro
 * pagamento.
 *
 * As três dependências são do banco, e chegam como funções: este pacote é
 * protocolo e não importa `@marketize/db`. Quem chama liga cada uma à sua
 * tabela (`clientes_no_provedor`, e o cadastro para o pagador).
 *
 * `undefined` quando não há pagador — conta sem cadastro completo. Quem chama
 * diz isso à pessoa em vez de criar uma cobrança sem dono.
 */
export async function clienteDaConta(
  provedor: ProvedorDePagamento,
  fonte: {
    lerSalvo: () => Promise<string | undefined>;
    salvar: (idNoProvedor: string) => Promise<string>;
    pagador: () => Promise<NovoCliente | undefined>;
  },
): Promise<string | undefined> {
  const salvo = await fonte.lerSalvo();
  if (salvo !== undefined) return salvo;

  const pagador = await fonte.pagador();
  if (pagador === undefined) return undefined;

  const { idNoProvedor } = await provedor.criarCliente(pagador);
  // O que volta é o que ficou gravado: numa corrida, vale o primeiro.
  return fonte.salvar(idNoProvedor);
}

/**
 * O provedor conforme o ambiente: Asaas com `ASAAS_CHAVE`, andaime sem ela.
 *
 * **O padrão é não cobrar.** Um ambiente mal configurado que caísse no Asaas
 * por engano cobraria de alguém de verdade; caindo no andaime, ele grita no
 * log e não move dinheiro. O erro tem de pender para o lado recuperável.
 *
 * `ASAAS_BASE` vazia vale produção. Para testar com dinheiro de mentira,
 * aponte para o sandbox — chave de produção com base de produção cobra gente
 * de verdade na primeira chamada que der certo.
 */
export function provedorDoAmbiente(env: NodeJS.ProcessEnv = process.env): {
  provedor: ProvedorDePagamento;
  andaime?: Andaime;
} {
  const chave = env['ASAAS_CHAVE']?.trim();
  if (chave === undefined || chave === '') {
    const andaime = provedorDeAndaime();
    return { provedor: andaime.provedor, andaime };
  }

  const base = env['ASAAS_BASE']?.trim();
  return {
    provedor: provedorAsaas({
      chave,
      base: base === undefined || base === '' ? 'https://api.asaas.com/v3' : base,
    }),
  };
}
