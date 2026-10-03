'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AreaDeTexto,
  Campo,
  GrupoDeOpcoes,
  Logotipo,
  Quiz as CascaDeQuiz,
  type PassoDoQuiz,
} from '@marketize/ui';
import { PERGUNTAS } from './perguntas';

/**
 * O briefing do negócio, uma pergunta por tela.
 *
 * A casca — progresso, foco, rodapé fixo — mora em `packages/ui`, porque o
 * cadastro usa o mesmo desenho e duplicar aquelas cento e tantas linhas de
 * layout e acessibilidade é como as duas telas divergem. Aqui fica só o que é
 * desta tela: as perguntas e o que fazer no fim.
 *
 * **O que ele guarda:** nada além da sessão. Sem backend, prometer "salvo
 * automaticamente" seria mentira — e é por isso que o rodapé não promete.
 */
export function Quiz() {
  const [respostas, setRespostas] = useState<Record<string, string>>({});
  const [enviando, setEnviando] = useState(false);
  const router = useRouter();

  const responder = (id: string, valor: string) =>
    setRespostas((atual) => ({ ...atual, [id]: valor }));

  const passos: PassoDoQuiz[] = PERGUNTAS.map((pergunta) => {
    const resposta = respostas[pergunta.id] ?? '';

    return {
      id: pergunta.id,
      titulo: pergunta.titulo,
      apoio: pergunta.apoio,
      pronto: pergunta.opcional === true || resposta.trim().length > 0,
      conteudo:
        pergunta.tipo === 'escolha' && pergunta.opcoes !== undefined ? (
          <GrupoDeOpcoes
            /*
              O rótulo do grupo repetiria o `<h1>` na tela, então ele vai para o
              `<legend>` e o cartão fica só com as opções. O `GrupoDeOpcoes`
              exige o rótulo de propósito — é o que nomeia o conjunto para quem
              ouve —, e aqui a pergunta é esse nome.
            */
            rotulo={pergunta.titulo}
            opcoes={pergunta.opcoes}
            valor={resposta}
            aoEscolher={(valor) => responder(pergunta.id, valor)}
            rotuloOculto
          />
        ) : pergunta.tipo === 'texto-livre' ? (
          <AreaDeTexto
            rotulo={pergunta.titulo}
            rows={5}
            limite={pergunta.limite ?? 600}
            escrito={resposta.length}
            value={resposta}
            onChange={(evento) => responder(pergunta.id, evento.target.value)}
            placeholder={pergunta.placeholder ?? ''}
            rotuloOculto
            required={pergunta.opcional !== true}
          />
        ) : (
          <Campo
            rotulo={pergunta.titulo}
            value={resposta}
            onChange={(evento) => responder(pergunta.id, evento.target.value)}
            placeholder={pergunta.placeholder ?? ''}
            rotuloOculto
            required={pergunta.opcional !== true}
          />
        ),
      nota:
        pergunta.opcional === true ? (
          <p className="text-apoio text-muted">
            Pode deixar em branco. O plano vai propor um valor, e você decide depois.
          </p>
        ) : undefined,
    };
  });

  return (
    <CascaDeQuiz
      passos={passos}
      marca={<Logotipo />}
      rotuloDoFim="Montar meu plano"
      enviando={enviando}
      aoConcluir={() => {
        setEnviando(true);
        // Sem backend ainda: o destino é a tela que mostra o Estrategista
        // escrevendo, que é o que acontece depois do envio de verdade.
        window.setTimeout(() => router.push('/plano/estrategico?geracao=gerando'), 700);
      }}
    />
  );
}
