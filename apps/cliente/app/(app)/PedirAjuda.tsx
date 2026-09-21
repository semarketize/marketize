'use client';

import Link from 'next/link';
import { useState } from 'react';
import {
  AreaDeTexto,
  Botao,
  EnvioDeArquivo,
  Icone,
  Modal,
  Seletor,
  cn,
  elo,
  type ArquivoEscolhido,
} from '@marketize/ui';
import { Aprovado, Solicitacoes } from '@marketize/ui/icones';
import { PRAZO_DE_RESPOSTA, TIPOS_DE_PEDIDO } from './solicitacoes/tipos-de-pedido';

/**
 * O botão de ajuda que acompanha a pessoa em toda tela — e o pedido que ele
 * abre.
 *
 * **Por que ele existe.** Solicitações saiu do menu lateral quando "nova
 * solicitação" virou "criar projeto". Sem este botão, pedir socorro passaria a
 * exigir que a pessoa soubesse que o caminho está dentro de Configurações — e
 * o momento em que alguém precisa de ajuda é exatamente o momento em que ela
 * não vai caçar menu. Pedido de ajuda é a única coisa no produto que precisa
 * estar ao alcance de onde quer que a pessoa esteja, inclusive perdida.
 *
 * **Por que camada e não rota.** O ADR-0007 dá o critério: rota para o que é
 * longo, linkável e precisa sobreviver a um refresh; camada para o que
 * devolve a pessoa de onde ela veio. Pedir ajuda é interrupção — quem está
 * olhando uma campanha e estranha um número quer perguntar *sobre aquilo* e
 * continuar olhando. Mandar para outra página faria perder o contexto que
 * motivou a pergunta. A rota `/solicitacoes/nova` continua existindo para
 * quem chega por link.
 *
 * **Canto inferior direito, fixo.** A barra do celular neste app é superior
 * (`BarraDoCelular` fecha com `border-b`), então não há disputa por espaço
 * embaixo em nenhuma largura — o botão usa o mesmo canto nas duas.
 */
export function PedirAjuda() {
  const [aberto, setAberto] = useState(false);

  return (
    <>
      {/*
        O rótulo à esquerda não é decoração: o §1.9 pede que botão só-ícone
        tenha `aria-label` **e** dica visível, e `Dica` ainda não existe no
        sistema. Enquanto não existir, este par resolve a regra inteira — o
        `aria-label` atende quem ouve, o rótulo revelado atende quem vê e não
        reconhece o glifo. `aria-hidden` nele para o nome não ser anunciado
        duas vezes.
      */}
      <div className="group fixed right-5 bottom-5 z-40 flex items-center gap-3 amplo:right-8 amplo:bottom-8">
        <span
          aria-hidden
          className={cn(
            'pointer-events-none rounded-controle bg-ink px-3 py-1.5 text-apoio text-paper',
            'opacity-0 transition-opacity duration-(--movimento-rapido) ease-out',
            'group-hover:opacity-100 group-focus-within:opacity-100',
            // Escondido em telas estreitas: ali ele roubaria largura do
            // conteúdo sem ter o hover que o revelaria.
            'hidden amplo:block',
          )}
        >
          Falar com a equipe
        </span>

        <button
          type="button"
          onClick={() => setAberto(true)}
          aria-label="Falar com a equipe"
          aria-haspopup="dialog"
          className={cn(
            'alvo-de-toque grid size-14 place-items-center rounded-full',
            'bg-signal-600 text-paper shadow-toast',
            'transition-colors duration-(--movimento-rapido) ease-out hover:bg-signal-800',
            'foco-visivel [--foco-offset-local:3px]',
          )}
        >
          <Icone de={Solicitacoes} tamanho="acao" />
        </button>
      </div>

      {/*
        Montado sob condição, e não sempre com `aberto={false}`: o conteúdo é
        formulário, e o `Modal` mantém filhos montados enquanto fechado para
        ter animação de saída. Sem isto, o texto digitado e descartado numa
        abertura reapareceria na seguinte.
      */}
      {aberto ? <ModalDeAjuda aoFechar={() => setAberto(false)} /> : null}
    </>
  );
}

function ModalDeAjuda({ aoFechar }: { aoFechar: () => void }) {
  const [tipo, setTipo] = useState('');
  const [descricao, setDescricao] = useState('');
  const [anexos, setAnexos] = useState<ArquivoEscolhido[]>([]);
  const [enviando, setEnviando] = useState(false);
  const [enviado, setEnviado] = useState(false);

  const enviar = () => {
    setEnviando(true);
    window.setTimeout(() => {
      setEnviando(false);
      setEnviado(true);
    }, 600);
  };

  if (enviado) {
    return (
      <Modal
        aberto
        titulo="Pedido enviado"
        aoFechar={aoFechar}
        tamanho="sm"
        acoes={
          <>
            <Botao variante="primaria" onClick={aoFechar}>
              Voltar ao que eu estava fazendo
            </Botao>
            <Link href="/configuracoes/solicitacoes" className={elo} onClick={aoFechar}>
              Ver meus pedidos
            </Link>
          </>
        }
      >
        {/*
          O §1.9 proíbe ícone carregando significado sozinho, e o §2 proíbe cor
          transmitindo estado sozinha: por isso o certo vem acompanhado da
          frase, e não no lugar dela.
        */}
        <div className="flex items-start gap-3">
          <Icone de={Aprovado} tamanho="acao" className="mt-0.5 shrink-0 text-aprovado" />
          <div className="flex flex-col gap-2">
            <p className="text-corpo text-ink">
              Chegou na fila da equipe. {PRAZO_DE_RESPOSTA}
            </p>
            <p className="text-apoio text-muted">
              A resposta vem por escrito e fica guardada junto do pedido — você também recebe um
              aviso aqui no painel.
            </p>
          </div>
        </div>
      </Modal>
    );
  }

  return (
    <Modal
      aberto
      titulo="Falar com a equipe"
      descricao="Conte o que você precisa com suas palavras. Não precisa saber o nome técnico de nada."
      aoFechar={aoFechar}
      // Há texto a perder aqui dentro: fechar sem perguntar é aceitável quando
      // o modal só mostra, não quando ele guarda o que a pessoa escreveu.
      //
      // Sem `focoInicial` de propósito, apesar de o modal pedir digitação. O
      // primeiro controle é um `<select>`, e select focado consome seta para
      // cima e para baixo trocando de valor — quem abrisse e tentasse rolar a
      // lista mudaria a classificação do próprio pedido sem perceber. Com o
      // foco no diálogo, o leitor de tela anuncia título e descrição, e a
      // descrição aqui é justamente a instrução de como escrever.
      fecharNoBackdrop={false}
      acoes={
        <>
          <Botao
            variante="primaria"
            carregando={enviando}
            onClick={enviar}
            disabled={tipo === '' || descricao.trim() === ''}
          >
            Enviar pedido
          </Botao>
          <Botao variante="fantasma" onClick={aoFechar}>
            Cancelar
          </Botao>
          <p className="text-apoio text-muted">{PRAZO_DE_RESPOSTA}</p>
        </>
      }
    >
      <div className="flex flex-col gap-6">
        <Seletor
          rotulo="Do que se trata"
          apoio="Serve para a gente encaminhar mais rápido. Se nada encaixar, escolha “Outra coisa”."
          opcoes={[...TIPOS_DE_PEDIDO]}
          value={tipo}
          onChange={(e) => setTipo(e.target.value)}
          required
        />

        <AreaDeTexto
          rotulo="O que você precisa"
          apoio="Escreva do seu jeito, como falaria com alguém do balcão."
          placeholder="As fotos da vitrine estão velhas, tirei umas novas ontem de manhã. Dá para usar essas no lugar?"
          required
          rows={4}
          limite={1000}
          escrito={descricao.length}
          value={descricao}
          onChange={(e) => setDescricao(e.target.value)}
        />

        <EnvioDeArquivo
          rotulo="Anexos"
          apoio="Foto, vídeo ou print. Ajuda quando é mais fácil mostrar que explicar."
          arquivos={anexos}
          aoEscolher={(arquivos) =>
            setAnexos((atuais) => [
              ...atuais,
              ...arquivos.map((arquivo, indice): ArquivoEscolhido => {
                const base = { id: `${arquivo.name}-${String(atuais.length + indice)}`, arquivo };
                return arquivo.type.startsWith('image/')
                  ? { ...base, previa: URL.createObjectURL(arquivo) }
                  : base;
              }),
            ])
          }
          aoRemover={(id) => setAnexos((atuais) => atuais.filter((a) => a.id !== id))}
        />
      </div>
    </Modal>
  );
}
