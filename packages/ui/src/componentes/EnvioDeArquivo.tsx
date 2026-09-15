'use client';

import { useId, useState, type ChangeEvent, type DragEvent } from 'react';
import { cn } from '../cn';
import { aparenciaDeBotao } from './Botao';
import { Icone } from './Icone';
import { Miniatura } from './Miniatura';
import { Enviar, Remover } from '../icones';

export type ArquivoEscolhido = {
  /** Estável entre renderizações: `File` não serve de chave, dois iguais colidem. */
  id: string;
  arquivo: File;
  /** `URL.createObjectURL`, quando é imagem. Quem chama revoga ao descartar. */
  previa?: string;
};

/**
 * Envio de arquivo — docs/design-system.md §1.10 e o `FileUpload` do §7.
 *
 * Arrastar é atalho, nunca o único caminho. Quem usa teclado, leitor de tela
 * ou celular não arrasta — e o público deste produto sobe foto de fachada pelo
 * telefone, no balcão. Por isso o alvo real é um `<input type="file">` de
 * verdade, com rótulo, e a área de soltar é uma conveniência por cima.
 *
 * A prévia usa `Miniatura`, então a caixa já nasce com a proporção final e a
 * lista não pula quando as imagens decodificam (§4).
 *
 * Não sobe nada. Entrega os arquivos escolhidos a quem chamou — o upload de
 * verdade depende de storage, que é Fase 2.
 */
export function EnvioDeArquivo({
  rotulo,
  apoio,
  aceita = 'image/*,video/*',
  multiplo = true,
  arquivos,
  aoEscolher,
  aoRemover,
  className,
}: {
  rotulo: string;
  apoio?: string;
  aceita?: string;
  multiplo?: boolean;
  arquivos: ArquivoEscolhido[];
  aoEscolher: (novos: File[]) => void;
  aoRemover: (id: string) => void;
  className?: string;
}) {
  const idDoCampo = useId();
  const idDoApoio = useId();
  const [arrastando, setArrastando] = useState(false);

  const receber = (lista: FileList | null) => {
    if (lista === null || lista.length === 0) return;
    aoEscolher(Array.from(lista));
  };

  const aoSoltar = (evento: DragEvent<HTMLDivElement>) => {
    evento.preventDefault();
    setArrastando(false);
    receber(evento.dataTransfer.files);
  };

  const aoMudar = (evento: ChangeEvent<HTMLInputElement>) => {
    receber(evento.target.files);
    // Zera para que escolher o mesmo arquivo duas vezes seguidas dispare de novo.
    evento.target.value = '';
  };

  return (
    <fieldset className={cn('flex flex-col gap-4 border-0 p-0', className)}>
      {/*
        `fieldset`/`legend` em vez de um rótulo solto: o leitor de tela anuncia
        a legenda como contexto do grupo ao entrar no campo, o que deixa o
        rótulo do controle livre para dizer o que ele faz ("Escolher arquivos")
        em vez de repetir o nome da seção.
      */}
      <legend className="flex flex-col gap-1 p-0">
        <span className="text-corpo font-medium text-ink">{rotulo}</span>
        {apoio !== undefined ? (
          <span id={idDoApoio} className="text-apoio text-muted">
            {apoio}
          </span>
        ) : null}
      </legend>

      {/*
        A área de soltar não tem `tabIndex` nem `role`: arrastar é atalho de
        mouse, e duplicar o alvo faria o teclado parar duas vezes no mesmo
        lugar.

        O controle real é o `<input>`, e ele é o **único** ponto de parada. Note
        que `sr-only` esconde da vista mas **não** tira da ordem de tabulação —
        por isso o botão visível é um `<label>`, não um `<button>`: um botão
        somaria um segundo alvo para a mesma ação. Como `<label>` ele aciona o
        campo nativamente, sem JavaScript, e `peer-focus-visible` traz o anel de
        foco do input escondido para o elemento que se vê.
      */}
      <div
        onDragOver={(evento) => {
          evento.preventDefault();
          setArrastando(true);
        }}
        onDragLeave={() => setArrastando(false)}
        onDrop={aoSoltar}
        className={cn(
          'flex flex-col items-center gap-3 rounded-container border border-dashed px-6 py-8 text-center',
          'transition-colors duration-(--movimento-rapido) ease-out',
          arrastando ? 'border-signal-600 bg-signal-50' : 'border-line-strong bg-mist',
        )}
      >
        <Icone de={Enviar} tamanho="destaque" className="text-muted" />
        <p className="text-apoio text-muted">Arraste os arquivos aqui, ou escolha do aparelho.</p>

        <input
          id={idDoCampo}
          type="file"
          accept={aceita}
          multiple={multiplo}
          onChange={aoMudar}
          aria-describedby={apoio !== undefined ? idDoApoio : undefined}
          className="peer sr-only"
        />
        <label
          htmlFor={idDoCampo}
          className={cn(
            aparenciaDeBotao({ tamanho: 'sm' }),
            'cursor-pointer',
            'peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-signal-600',
          )}
        >
          Escolher arquivos
        </label>
      </div>

      {arquivos.length > 0 ? (
        <ul className="grade-de-cartoes list-none">
          {arquivos.map(({ id, arquivo, previa }) => (
            <li key={id} className="flex flex-col gap-2">
              {previa !== undefined ? (
                <Miniatura src={previa} alt={arquivo.name} proporcao="quadrado" />
              ) : (
                <Miniatura proporcao="quadrado" />
              )}

              <div className="flex items-start justify-between gap-2">
                <span className="min-w-0 flex-1 truncate text-apoio text-ink" title={arquivo.name}>
                  {arquivo.name}
                </span>

                <button
                  type="button"
                  onClick={() => aoRemover(id)}
                  className={cn(
                    'alvo-de-toque grid size-7 shrink-0 place-items-center rounded-controle',
                    'text-muted transition-colors duration-(--movimento-rapido) ease-out',
                    'hover:bg-mist hover:text-rejeitado',
                    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal-600',
                  )}
                >
                  {/* Nomeia o objeto, não a ação (§4): "Remover" sozinho não diz o quê. */}
                  <Icone de={Remover} tamanho="acao" rotulo={`Remover ${arquivo.name}`} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
    </fieldset>
  );
}
