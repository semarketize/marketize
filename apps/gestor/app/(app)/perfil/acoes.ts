'use server';

import { trocarMinhaSenha, type ResultadoDaTroca } from '../../_dados/senha';

export async function trocarSenha(
  _anterior: ResultadoDaTroca | undefined,
  dados: FormData,
): Promise<ResultadoDaTroca> {
  const texto = (nome: string) => {
    const valor = dados.get(nome);
    return typeof valor === 'string' ? valor : '';
  };

  return trocarMinhaSenha({
    atual: texto('atual'),
    nova: texto('nova'),
    confirmacao: texto('confirmacao'),
  });
}
