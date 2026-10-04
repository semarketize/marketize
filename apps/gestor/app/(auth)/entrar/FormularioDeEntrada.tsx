'use client';

import { useState, type FormEvent } from 'react';
import { Alerta, Botao, Campo, CampoDeSenha } from '@marketize/ui';

export function FormularioDeEntrada() {
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | undefined>(undefined);

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setEnviando(true);
    setErro(undefined);
    await new Promise((resolve) => setTimeout(resolve, 400));
    setErro('A autenticação ainda não está ligada. Falta o port de auth (T0.11) e o provedor.');
    setEnviando(false);
  }

  return (
    <form onSubmit={enviar} className="flex flex-col gap-4">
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

      {erro !== undefined ? <Alerta tom="erro">{erro}</Alerta> : null}

      <Botao type="submit" variante="primaria" tamanho="lg" carregando={enviando}>
        Entrar no painel
      </Botao>
    </form>
  );
}
