import { randomBytes } from 'node:crypto';
import type {
  EstadoNoProvedor,
  NovaCobranca,
  NovoCliente,
  Pix,
  ProvedorDePagamento,
} from './porta';

/**
 * O provedor que não cobra nada, e o controle dele.
 *
 * Existe para que o fluxo inteiro — wizard, QR, espera, webhook, aviso na
 * conversa — possa ser percorrido e revisado antes de haver conta no Asaas.
 * É a mesma inversão que `CLAUDE.md` registra para o projeto todo: a interface
 * primeiro, para ser aprovada, e só depois a origem do dado.
 *
 * **Ele grita.** Um andaime silencioso é o que faz alguém demonstrar o produto
 * para um cliente achando que cobrou. O `console.warn` é a única coisa que
 * atravessa um log sem ninguém procurar por ela, e a tela diz o mesmo em voz
 * alta — `MetodoDePagamento.tsx` já faz isso hoje.
 *
 * **`declararPago` é devolvido ao lado da porta, não dentro dela.** Se fosse
 * método da `ProvedorDePagamento`, existiria um "marcar como pago" na
 * interface que os apps importam — e é por aí que um dia alguém ativa campanha
 * sem webhook. O invariante é que a transição vem do provedor; este atalho
 * *simula* o provedor, e para alcançá-lo é preciso ter construído o andaime,
 * o que nenhum caminho de produção faz.
 */
export type Andaime = {
  provedor: ProvedorDePagamento;
  /** Faz o provedor passar a responder `paga`, como o Asaas responderia. */
  declararPago(idNoProvedor: string): void;
  /** Faz o provedor passar a responder `vencida`, para exercitar o desfecho. */
  declararVencida(idNoProvedor: string): void;
};

export function provedorDeAndaime(
  // Injetável para o teste fixar o tempo sem mexer no relógio global.
  agora: () => Date = () => new Date(),
): Andaime {
  const estados = new Map<string, EstadoNoProvedor>();

  const provedor: ProvedorDePagamento = {
    criarCliente(novo: NovoCliente) {
      console.warn(
        `[pagamento] ANDAIME: nenhum cliente criado no provedor para ${novo.referenciaExterna}.`,
      );
      return Promise.resolve({
        idNoProvedor: `andaime_cus_${randomBytes(9).toString('base64url')}`,
      });
    },

    criarCobranca(nova: NovaCobranca) {
      /*
        Aleatório, e não um contador.

        O contador começava em 1 a cada processo, e o banco de desenvolvimento
        sobrevive ao reinício: na segunda subida o andaime reemitia
        `andaime_0001` e o `unique` de `id_no_provedor` recusava a cobrança —
        com a falha aparecendo no `update`, longe da causa. Id de provedor
        atravessa reinício por definição, então não pode depender de estado de
        processo. O Asaas também não emite id sequencial.
      */
      const idNoProvedor = `andaime_${randomBytes(9).toString('base64url')}`;
      estados.set(idNoProvedor, 'aberta');

      console.warn(
        `[pagamento] ANDAIME: nada foi cobrado. ${nova.referenciaExterna} ` +
          `pediria ${String(nova.valor)} centavos ao provedor real.`,
      );

      return Promise.resolve({ idNoProvedor });
    },

    pixDaCobranca(idNoProvedor: string): Promise<Pix> {
      /*
        Um payload com a forma certa e conteúdo falso.

        A forma importa porque é ela que a tela exercita: comprimento que
        quebra linha, caracteres que o botão de copiar precisa preservar. O
        conteúdo é deliberadamente impagável — um payload de PIX válido num
        andaime é como alguém paga para o lugar errado.
      */
      return Promise.resolve({
        payload:
          `00020126ANDAIME-NAO-E-UM-PIX-VALIDO-${idNoProvedor}` +
          '-5204000053039865802BR5909MARKETIZE6009SAO PAULO62070503***6304ANDA',
        /*
          Xadrez cinza 8×8, a convenção universal de "lugar reservado".

          **Não é um QR, e tem de parecer que não é.** A primeira versão usava
          um 1×1 que eu supus transparente; o base64 estava corrompido e o
          navegador desenhou um quadrado vermelho sólido — que numa tela de
          pagamento lê como erro, não como andaime. O xadrez diz o que é sem
          depender de ninguém ler o aviso em volta, e desenhar um QR de
          verdade aqui seria convidar alguém a apontar a câmera.
        */
        imagemBase64:
          'iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAGklEQVR42mN48eLNlSu3MEkGrKJAkmFQ6gAAilenwbIS3l4AAAAASUVORK5CYII=',
        expiraEm: new Date(agora().getTime() + 30 * 60 * 1000),
      });
    },

    estadoDaCobranca(idNoProvedor: string) {
      return Promise.resolve(estados.get(idNoProvedor) ?? 'aberta');
    },

    cancelar(idNoProvedor: string) {
      estados.set(idNoProvedor, 'cancelada');
      return Promise.resolve();
    },

    reembolsar(idNoProvedor: string) {
      estados.set(idNoProvedor, 'cancelada');
      console.warn(`[pagamento] ANDAIME: nada foi devolvido em ${idNoProvedor}.`);
      return Promise.resolve();
    },
  };

  return {
    provedor,
    declararPago: (id) => estados.set(id, 'paga'),
    declararVencida: (id) => estados.set(id, 'vencida'),
  };
}
