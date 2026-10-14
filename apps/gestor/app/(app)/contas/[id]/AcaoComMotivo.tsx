'use client';

import { useState, type ReactNode } from 'react';
import { AreaDeTexto, Botao, Confirmacao, useAvisos, type VarianteDeBotao } from '@marketize/ui';

/**
 * O desfecho de uma ação, do jeito mais largo que as cinco produzem.
 *
 * Os campos são opcionais em vez de uma união discriminada porque cada ação
 * devolve um formato próprio — a da Meta tem `meta_recusou`, a de dinheiro tem
 * `nada` —, e discriminar aqui obrigaria cada chamador a traduzir antes de
 * passar. O que o componente precisa saber é só: deu certo, e se não, por quê.
 */
export type Desfecho = {
  tipo: string;
  detalhe?: string | undefined;
  porque?: string | undefined;
};

/**
 * Uma ação de operador: motivo obrigatório, confirmação nomeando o objeto, e o
 * desfecho dito por extenso.
 *
 * **Existe porque o padrão se repete cinco vezes** — pausar campanha, cancelar
 * proposta, lançar crédito, estornar, anonimizar — e cinco cópias é onde uma
 * delas perde a confirmação, ou passa a aceitar motivo vazio, sem ninguém ver.
 * O motor recusa sem motivo de qualquer forma; o que esta peça garante é que a
 * recusa não chegue como surpresa depois do clique.
 *
 * A confirmação nomeia o objeto (`design-system.md` §4): "Estornar a taxa da
 * Padaria Souza?", nunca "Tem certeza?".
 */
export function AcaoComMotivo({
  rotulo,
  verbo,
  objeto,
  consequencia,
  placeholder,
  variante = 'primaria',
  destrutiva = false,
  desabilitada = false,
  executar,
  children,
}: {
  rotulo: string;
  /** O infinitivo, para a pergunta da confirmação: "Estornar", "Anonimizar". */
  verbo: string;
  /** O que sofre a ação, com artigo: "a taxa da Padaria Souza". */
  objeto: string;
  consequencia: string;
  placeholder: string;
  variante?: VarianteDeBotao;
  destrutiva?: boolean;
  desabilitada?: boolean;
  executar: (motivo: string) => Promise<Desfecho>;
  /** Campos extras entre o motivo e o botão — o valor do crédito, por exemplo. */
  children?: ReactNode;
}) {
  const [motivo, setMotivo] = useState('');
  const [confirmando, setConfirmando] = useState(false);
  const [trabalhando, setTrabalhando] = useState(false);
  const avisar = useAvisos();

  async function agir() {
    setConfirmando(false);
    setTrabalhando(true);
    try {
      const desfecho = await executar(motivo);
      if (desfecho.tipo === 'feito') {
        setMotivo('');
        avisar({
          tom: 'sucesso',
          mensagem: `${rotulo}: feito`,
          ...(desfecho.detalhe === undefined ? {} : { detalhe: desfecho.detalhe }),
        });
        return;
      }
      avisar({
        tom: 'atencao',
        mensagem: desfecho.tipo === 'nada' ? 'Não havia o que mudar' : `${rotulo}: não deu`,
        ...(desfecho.porque === undefined ? {} : { detalhe: desfecho.porque }),
      });
    } finally {
      setTrabalhando(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <AreaDeTexto
        rotulo="Por quê"
        apoio="Fica na auditoria, com o seu nome."
        required
        rows={2}
        value={motivo}
        onChange={(evento) => {
          setMotivo(evento.target.value);
        }}
        placeholder={placeholder}
      />

      {children}

      <div>
        <Botao
          variante={variante}
          carregando={trabalhando}
          disabled={desabilitada || motivo.trim() === ''}
          onClick={() => {
            setConfirmando(true);
          }}
        >
          {rotulo}
        </Botao>
      </div>

      <Confirmacao
        aberto={confirmando}
        acao={verbo}
        objeto={objeto}
        descricao={consequencia}
        confirmar={rotulo}
        destrutiva={destrutiva}
        carregando={trabalhando}
        aoConfirmar={() => void agir()}
        aoFechar={() => {
          setConfirmando(false);
        }}
      />
    </div>
  );
}
