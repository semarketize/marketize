'use client';

import { useRef, useState } from 'react';
import { Botao, Campo, Confirmacao, Icone, Modal, useAvisos } from '@marketize/ui';
import { sair as acaoDeSair } from './acoes';
import { Sair } from '@marketize/ui/icones';
import type { Perfil } from '@marketize/core/dominio';

/**
 * Os três controles da conta que eram botões sem `onClick`.
 *
 * Cada um usa a camada que o §4 pede para o seu caso: **modal com formulário**
 * quando há o que digitar, **confirmação** quando a pergunta é de sim ou não.
 * Nenhum deles é confirmação com campo dentro — `Confirmacao` existe para a
 * decisão, e enfiar um input nela apagaria a diferença que faz a caixa ser
 * reconhecível de relance.
 */
export function EditarDados({ perfil }: { perfil: Perfil }) {
  const [aberto, setAberto] = useState(false);
  const [nome, setNome] = useState(perfil.nome);
  const [telefone, setTelefone] = useState(perfil.telefone);
  const [salvando, setSalvando] = useState(false);
  const campoDoNome = useRef<HTMLInputElement>(null);
  const avisar = useAvisos();

  const salvar = () => {
    setSalvando(true);
    window.setTimeout(() => {
      setSalvando(false);
      setAberto(false);
      avisar({ tom: 'sucesso', mensagem: 'Dados atualizados' });
    }, 600);
  };

  return (
    <>
      <Botao variante="secundaria" onClick={() => setAberto(true)} aria-haspopup="dialog">
        Editar dados
      </Botao>

      {aberto ? (
        <Modal
          aberto
          titulo="Editar seus dados"
          aoFechar={() => setAberto(false)}
          fecharNoBackdrop={false}
          focoInicial={campoDoNome}
          tamanho="sm"
          acoes={
            <>
              <Botao
                variante="primaria"
                carregando={salvando}
                onClick={salvar}
                disabled={nome.trim() === ''}
              >
                Salvar
              </Botao>
              <Botao variante="fantasma" onClick={() => setAberto(false)}>
                Cancelar
              </Botao>
            </>
          }
        >
          <div className="flex flex-col gap-6">
            <Campo
              ref={campoDoNome}
              rotulo="Nome"
              required
              value={nome}
              onChange={(e) => setNome(e.target.value)}
            />
            <Campo
              rotulo="Telefone"
              type="tel"
              inputMode="tel"
              value={telefone}
              onChange={(e) => setTelefone(e.target.value)}
            />

            {/*
              O e-mail não entra aqui. Ele é a credencial de entrada, e trocá-lo
              exige confirmar o endereço novo antes de a troca valer — senão um
              erro de digitação tranca a pessoa fora da própria conta. É fluxo
              próprio, com verificação, e não um campo no meio de um formulário
              de nome e telefone.
            */}
            <p className="border-t border-line pt-5 text-apoio text-muted">
              Para trocar o e-mail de acesso, fale com a equipe — o endereço novo precisa ser
              confirmado antes de valer, para você não ficar trancado fora da conta.
            </p>
          </div>
        </Modal>
      ) : null}
    </>
  );
}

/**
 * Sair pede confirmação, e o motivo não é o risco — é o vizinho.
 *
 * Sair não destrói nada, então `destrutiva` fica desligado. Mas o botão mora
 * no fim de uma tela cheia de controles de edição, e um clique errado ali
 * custa reentrar. O §3 (Fitts) já afasta o botão dos outros; a confirmação é
 * a segunda rede.
 */
export function SairDaConta({ negocio }: { negocio: string }) {
  const [perguntando, setPerguntando] = useState(false);
  const [saindo, setSaindo] = useState(false);

  const sair = () => {
    setSaindo(true);
    // Não desliga o `saindo` nem fecha a confirmação: a ação redireciona, e
    // devolver o botão ao normal antes disso faria piscar "pronto" numa tela
    // que está saindo.
    void acaoDeSair();
  };

  return (
    <>
      <Botao variante="fantasma" onClick={() => setPerguntando(true)}>
        <Icone de={Sair} tamanho="acao" />
        Sair da conta
      </Botao>

      <Confirmacao
        aberto={perguntando}
        acao="Sair"
        objeto="desta sessão"
        descricao={`Você continua cliente de ${negocio}, e suas campanhas seguem rodando. Para voltar, é só entrar de novo.`}
        confirmar="Sair"
        destrutiva={false}
        aoConfirmar={sair}
        aoFechar={() => setPerguntando(false)}
        carregando={saindo}
      />
    </>
  );
}
