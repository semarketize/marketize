'use client';

import { useState } from 'react';
import { Alerta, Botao, GrupoDeOpcoes, Icone, Modal, aparenciaDeBotao } from '@marketize/ui';
import { Adicionar, LinkExterno } from '@marketize/ui/icones';
import type { CampanhaPrevista } from '@marketize/core/dominio';
import { conversaCom } from '@marketize/core/conversa';

/**
 * Subir campanha é conversa, não formulário — ADR-0013.
 *
 * **O que havia aqui antes.** Um assistente de cinco passos: objetivo, oferta,
 * criativo, verba e pagamento, 987 linhas. Ele nasceu quando o portal era a
 * superfície principal, e o ADR-0013 inverteu isso — o produto é o agente, e
 * o painel é apoio alcançado por link.
 *
 * Ele também contradizia um invariante. O ADR-0009 registra que o assistente
 * "calcula a taxa sobre o número que a pessoa digita, com a faixa fixa em 20%",
 * e o invariante diz que **taxa nunca é calculada a partir de valor informado
 * pelo cliente** — sempre verificada por API, com o teto gravado na plataforma
 * e lido de volta. O formulário não tinha como cumprir isso; a conversa tem,
 * porque quem grava o teto é o nosso código, depois do motor de autonomia.
 *
 * **O que ficou, e por que não é só um link.** O portal continua fazendo o que
 * faz melhor que a conversa: mostrar várias opções lado a lado com o porquê de
 * cada uma. A escolha acontece aqui, com o olho; a execução acontece lá, com o
 * agente. A mensagem sai pré-escrita para a conversa não começar do zero
 * perguntando o que a pessoa acabou de responder.
 */
export function SubirCampanha({
  previstas,
  negocio,
  numero,
}: {
  /** As campanhas do plano de mídia aprovado. Vazio quando não há plano. */
  previstas: CampanhaPrevista[];
  /**
   * O nome do negócio, para a mensagem nomear a conta.
   *
   * Um usuário pode ter vários negócios, e o invariante manda nomear o negócio
   * em toda ação com dinheiro. A mensagem que chega ao agente precisa dizer de
   * qual conta se trata — senão a desambiguação vira mais uma pergunta na
   * conversa, no pior momento.
   */
  negocio: string;
  /**
   * O número do agente, ou `undefined` quando o ambiente não o define.
   *
   * String e não função: o React recusa função atravessando de servidor para
   * cliente. O número é público — vai no próprio link — então descê-lo não
   * expõe nada.
   */
  numero: string | undefined;
}) {
  const [aberto, setAberto] = useState(false);

  return (
    <>
      <Botao variante="primaria" onClick={() => setAberto(true)} aria-haspopup="dialog">
        <Icone de={Adicionar} tamanho="acao" />
        Subir campanha
      </Botao>

      {aberto ? (
        <Escolha
          previstas={previstas}
          negocio={negocio}
          numero={numero}
          aoFechar={() => setAberto(false)}
        />
      ) : null}
    </>
  );
}

/** O valor reservado para "não é nenhuma destas". */
const OUTRA = 'outra';

function Escolha({
  previstas,
  negocio,
  numero,
  aoFechar,
}: {
  previstas: CampanhaPrevista[];
  negocio: string;
  numero: string | undefined;
  aoFechar: () => void;
}) {
  // Já vem escolhida a primeira: o plano é uma recomendação, e abrir com tudo
  // em branco faria a tela pedir uma decisão que o agente já tomou. Quem
  // discorda troca; quem concorda só segue.
  const [escolhida, setEscolhida] = useState(previstas[0]?.nome ?? OUTRA);

  const opcoes = [
    ...previstas.map((c) => ({
      valor: c.nome,
      rotulo: c.nome,
      // Verba, fatia e objetivo na mesma linha: é o que faz a escolha ser
      // informada em vez de um nome solto. O "porquê" completo fica no plano
      // de mídia, a um clique — aqui cabe o que decide entre duas.
      descricao: `${c.verba} · ${String(c.porcentagem)}% da verba · ${c.objetivo}`,
    })),
    {
      valor: OUTRA,
      rotulo: 'Outra coisa',
      descricao: 'Eu explico na conversa o que quero anunciar.',
    },
  ];

  const daLista = previstas.find((c) => c.nome === escolhida);
  const mensagem =
    daLista === undefined
      ? `Olá! Quero subir uma campanha nova para ${negocio}.`
      : `Olá! Quero subir a campanha "${daLista.nome}" (${daLista.verba}) do meu plano de mídia, para ${negocio}.`;

  const href = numero === undefined ? undefined : conversaCom(numero, mensagem);

  return (
    <Modal
      aberto
      titulo="Subir uma campanha"
      aoFechar={aoFechar}
      tamanho="md"
      acoes={
        <>
          {href === undefined ? (
            <Botao variante="primaria" disabled>
              Abrir o WhatsApp
            </Botao>
          ) : (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className={aparenciaDeBotao({ variante: 'primaria' })}
            >
              Abrir o WhatsApp
              <Icone de={LinkExterno} tamanho="acao" />
            </a>
          )}
          <Botao variante="fantasma" onClick={aoFechar}>
            Cancelar
          </Botao>
        </>
      }
    >
      <div className="flex flex-col gap-6">
        <p className="max-w-[62ch] text-corpo text-ink">
          Quem sobe campanha é o agente, na conversa. Ele monta, calcula a taxa sobre a verba
          declarada e só sobe depois que você confirmar — aqui você escolhe o quê, e a conversa já
          começa sabendo.
        </p>

        {previstas.length === 0 ? (
          <Alerta tom="informacao">
            Você ainda não tem plano de mídia aprovado. Pode falar com o agente mesmo assim: é na
            conversa que o plano nasce.
          </Alerta>
        ) : (
          <GrupoDeOpcoes
            rotulo="O que você quer subir"
            opcoes={opcoes}
            valor={escolhida}
            aoEscolher={setEscolhida}
          />
        )}

        {href === undefined ? (
          <Alerta tom="atencao">
            O número do agente não está configurado neste ambiente. Defina{' '}
            <code>WHATSAPP_NUMERO_DO_AGENTE</code> para o botão funcionar.
          </Alerta>
        ) : null}
      </div>
    </Modal>
  );
}
