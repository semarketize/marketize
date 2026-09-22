'use client';

import { useRef, useState } from 'react';
import {
  Botao,
  Campo,
  CampoDeSenha,
  Confirmacao,
  Icone,
  Modal,
  useAvisos,
} from '@marketize/ui';
import { Sair, Senha } from '@marketize/ui/icones';
import type { Perfil } from '@marketize/fixtures';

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

export function TrocarASenha() {
  const [aberto, setAberto] = useState(false);
  const [atual, setAtual] = useState('');
  const [nova, setNova] = useState('');
  const [salvando, setSalvando] = useState(false);
  const avisar = useAvisos();

  const curta = nova.length > 0 && nova.length < 8;

  const salvar = () => {
    setSalvando(true);
    window.setTimeout(() => {
      setSalvando(false);
      setAberto(false);
      setAtual('');
      setNova('');
      avisar({
        tom: 'sucesso',
        mensagem: 'Senha trocada',
        detalhe: 'As outras sessões continuam abertas. Se você não reconhece alguma, fale com a equipe.',
      });
    }, 600);
  };

  return (
    <>
      <Botao variante="secundaria" onClick={() => setAberto(true)} aria-haspopup="dialog">
        <Icone de={Senha} tamanho="acao" />
        Trocar a senha
      </Botao>

      {aberto ? (
        <Modal
          aberto
          titulo="Trocar a senha"
          descricao="A senha atual é pedida para garantir que é você — não para conferir se você lembra."
          aoFechar={() => setAberto(false)}
          fecharNoBackdrop={false}
          tamanho="sm"
          acoes={
            <>
              <Botao
                variante="primaria"
                carregando={salvando}
                onClick={salvar}
                disabled={atual === '' || nova.length < 8}
              >
                Trocar a senha
              </Botao>
              <Botao variante="fantasma" onClick={() => setAberto(false)}>
                Cancelar
              </Botao>
            </>
          }
        >
          <div className="flex flex-col gap-6">
            <CampoDeSenha
              rotulo="Senha atual"
              autoComplete="current-password"
              required
              value={atual}
              onChange={(e) => setAtual(e.target.value)}
            />
            <CampoDeSenha
              rotulo="Senha nova"
              apoio="Pelo menos 8 caracteres. Uma frase que só você saberia funciona melhor que uma palavra com símbolos."
              autoComplete="new-password"
              required
              value={nova}
              onChange={(e) => setNova(e.target.value)}
              // O erro só aparece depois de a pessoa começar a digitar: acusar
              // "curta demais" num campo vazio é repreender antes da tentativa.
              {...(curta ? { erro: 'Faltam alguns caracteres para chegar a 8.' } : {})}
            />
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
  const avisar = useAvisos();

  const sair = () => {
    setSaindo(true);
    window.setTimeout(() => {
      setSaindo(false);
      setPerguntando(false);
      avisar({
        tom: 'informacao',
        mensagem: 'A saída ainda não está ligada',
        detalhe: 'Falta o port de auth (T0.11). A tela de confirmação já é a definitiva.',
      });
    }, 500);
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
