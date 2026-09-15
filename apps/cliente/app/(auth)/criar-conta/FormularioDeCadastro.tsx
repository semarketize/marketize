'use client';

import { useState, type FormEvent } from 'react';
import { Alerta, Botao, Campo } from '@marketize/ui';

const MINIMO_DE_SENHA = 8;

export function FormularioDeCadastro() {
  const [enviando, setEnviando] = useState(false);
  const [erros, setErros] = useState<Record<string, string>>({});
  const [falha, setFalha] = useState<string | undefined>(undefined);

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const dados = new FormData(evento.currentTarget);
    const senha = String(dados.get('senha') ?? '');

    const novosErros: Record<string, string> = {};
    if (senha.length < MINIMO_DE_SENHA) {
      // "Erro é direção" (§4): diz o que aconteceu e o que fazer, sem jargão
      // e sem culpar a pessoa.
      novosErros['senha'] = `Use pelo menos ${MINIMO_DE_SENHA} caracteres.`;
    }
    setErros(novosErros);
    if (Object.keys(novosErros).length > 0) return;

    setEnviando(true);
    setFalha(undefined);
    await new Promise((resolve) => setTimeout(resolve, 400));
    setFalha('O cadastro ainda não está ligado. Falta o port de auth (T0.11) e o provedor.');
    setEnviando(false);
  }

  return (
    <form onSubmit={enviar} className="flex flex-col gap-4">
      <Campo rotulo="Nome do seu negócio" name="negocio" required placeholder="Padaria Souza" />
      <Campo
        rotulo="E-mail"
        name="email"
        type="email"
        autoComplete="email"
        required
        placeholder="voce@seunegocio.com.br"
      />
      <Campo
        rotulo="Senha"
        name="senha"
        type="password"
        autoComplete="new-password"
        required
        apoio={`Pelo menos ${MINIMO_DE_SENHA} caracteres.`}
        erro={erros['senha']}
      />

      {falha !== undefined ? <Alerta tom="erro">{falha}</Alerta> : null}

      <Botao type="submit" variante="primaria" tamanho="lg" carregando={enviando}>
        Criar conta grátis
      </Botao>
    </form>
  );
}
