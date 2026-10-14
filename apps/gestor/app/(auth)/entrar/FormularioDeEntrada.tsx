'use client';

import { useActionState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Alerta, Botao, Campo, CampoDeSenha } from '@marketize/ui';
import { entrar, type EstadoDaEntrada } from './acoes';

const INICIAL: EstadoDaEntrada = { estado: 'parado' };

/**
 * E-mail e senha — a única superfície do produto que ainda os pede.
 *
 * O cliente entra por link, porque o número dele está na conversa (ADR-0014).
 * O operador não tem esse canal e entra de qualquer máquina, então tem senha.
 *
 * O redirecionamento acontece **no cliente, depois do estado voltar**, e não
 * com `redirect()` dentro da action: o `useActionState` precisa receber a
 * resposta para distinguir "entrou e precisa trocar a senha" de "entrou". Um
 * `redirect()` na action descartaria essa informação no meio do caminho.
 */
export function FormularioDeEntrada() {
  const [estado, agir, enviando] = useActionState(entrar, INICIAL);
  const router = useRouter();

  useEffect(() => {
    if (estado.estado !== 'dentro') return;
    // `replace` e não `push`: voltar para a tela de entrada já logado não é
    // um passo que alguém queira refazer.
    //
    // **Quem está com a senha de provisionamento vai direto para `/perfil`.**
    // Antes ia para `/?trocar-senha=1`, e nada no app lia esse parâmetro: o
    // trabalho de descobrir que `trocadaEm` é nulo acabava na barra de
    // endereço, e a pessoa seguia com a senha que alguém escolheu por ela. Um
    // aviso na home seria pior que o destino — banner sem ação é banner que se
    // aprende a ignorar.
    router.replace(estado.precisaTrocarSenha ? '/perfil' : '/');
  }, [estado, router]);

  return (
    <form action={agir} className="flex flex-col gap-4">
      <Campo
        rotulo="E-mail"
        name="email"
        type="email"
        autoComplete="email"
        required
        placeholder="voce@semarketize.com"
      />
      {/*
        `CampoDeSenha` e não `Campo` com `type="password"`: o olho de revelar
        existe no sistema justamente para quem digita senha, e o operador é
        quem ainda digita (RF-02).
      */}
      <CampoDeSenha rotulo="Senha" name="senha" autoComplete="current-password" required />

      {estado.estado === 'recusado' ? <Alerta tom="erro">{estado.mensagem}</Alerta> : null}

      <Botao
        type="submit"
        variante="primaria"
        tamanho="lg"
        carregando={enviando || estado.estado === 'dentro'}
      >
        Entrar no painel
      </Botao>
    </form>
  );
}
