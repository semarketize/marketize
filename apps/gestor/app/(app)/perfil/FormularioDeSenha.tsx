'use client';

import { useActionState } from 'react';
import { Alerta, Botao, CampoDeSenha } from '@marketize/ui';
import { trocarSenha } from './acoes';

/** O que a pessoa lê quando a troca é recusada. Diz o que fazer, não só o que houve. */
const MOTIVO = {
  sem_sessao: 'Sua sessão expirou. Entre de novo e repita a troca.',
  senha_atual_errada: 'A senha atual não confere. Nada foi trocado.',
  curta: 'A senha nova precisa de ao menos 8 caracteres.',
  diferentes: 'A confirmação não bate com a senha nova.',
  igual: 'A senha nova precisa ser diferente da atual.',
} as const;

export function FormularioDeSenha() {
  const [resultado, enviar, enviando] = useActionState(trocarSenha, undefined);

  return (
    <form action={enviar} className="flex flex-col gap-4">
      <CampoDeSenha name="atual" rotulo="Senha atual" autoComplete="current-password" required />
      <CampoDeSenha
        name="nova"
        rotulo="Senha nova"
        autoComplete="new-password"
        minLength={8}
        required
      />
      <CampoDeSenha
        name="confirmacao"
        rotulo="Repita a senha nova"
        autoComplete="new-password"
        minLength={8}
        required
      />

      {resultado?.ok === true ? (
        <Alerta tom="informacao">Senha trocada. Use a nova no próximo login.</Alerta>
      ) : resultado?.ok === false ? (
        <Alerta tom="erro">{MOTIVO[resultado.motivo]}</Alerta>
      ) : null}

      <div>
        <Botao variante="primaria" type="submit" carregando={enviando}>
          Trocar a senha
        </Botao>
      </div>
    </form>
  );
}
