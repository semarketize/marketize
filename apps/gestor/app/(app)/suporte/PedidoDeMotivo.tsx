'use client';

import { useRef, useState, type ReactNode } from 'react';
import { AreaDeTexto, Botao, Modal } from '@marketize/ui';

/**
 * A pergunta "por quê?" antes de uma ação que muda a conversa de alguém.
 *
 * **O motivo é obrigatório, e o botão só acende com ele.** O motor recusa ação
 * de operador sem motivo escrito (ADR-0010), e deixar clicar para recusar
 * depois ensinaria que o campo é decoração. O motivo vai para a auditoria com
 * o nome de quem agiu.
 *
 * Fecha só pelo botão de cancelar, nunca pelo fundo: há texto escrito aqui, e
 * perdê-lo num clique fora é o tipo de descuido que faz a pessoa escrever
 * "teste" no lugar do motivo da segunda vez.
 */
export function PedidoDeMotivo({
  aberto,
  titulo,
  descricao,
  rotulo = 'Por quê',
  placeholder,
  confirmar,
  destrutiva = false,
  aoConfirmar,
  aoFechar,
  children,
}: {
  aberto: boolean;
  titulo: string;
  descricao: string;
  rotulo?: string;
  placeholder: string;
  confirmar: string;
  destrutiva?: boolean;
  /** Devolve verdadeiro quando deu certo — só então o modal fecha e o texto some. */
  aoConfirmar: (motivo: string) => Promise<boolean>;
  aoFechar: () => void;
  /** Um aviso a mais, acima do campo — o que não tem volta, por exemplo. */
  children?: ReactNode;
}) {
  const [motivo, setMotivo] = useState('');
  const [trabalhando, setTrabalhando] = useState(false);
  const campo = useRef<HTMLTextAreaElement>(null);

  async function confirmarAgora() {
    if (motivo.trim() === '' || trabalhando) return;
    setTrabalhando(true);
    try {
      if (await aoConfirmar(motivo.trim())) {
        setMotivo('');
        aoFechar();
      }
    } finally {
      setTrabalhando(false);
    }
  }

  return (
    <Modal
      aberto={aberto}
      titulo={titulo}
      descricao={descricao}
      aoFechar={aoFechar}
      tamanho="sm"
      fecharNoBackdrop={false}
      focoInicial={campo}
      acoes={
        <>
          <Botao variante="secundaria" disabled={trabalhando} onClick={aoFechar}>
            Cancelar
          </Botao>
          <Botao
            variante={destrutiva ? 'perigo' : 'primaria'}
            carregando={trabalhando}
            disabled={motivo.trim() === ''}
            onClick={() => void confirmarAgora()}
          >
            {confirmar}
          </Botao>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {children}
        <AreaDeTexto
          ref={campo}
          rotulo={rotulo}
          apoio="Vai para a auditoria junto com o seu nome."
          required
          rows={3}
          value={motivo}
          onChange={(evento) => {
            setMotivo(evento.target.value);
          }}
          placeholder={placeholder}
        />
      </div>
    </Modal>
  );
}
