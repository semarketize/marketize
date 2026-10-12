'use server';

import {
  concluirCadastroPorConvite as concluirConvite,
  concluirCadastroPeloSite as concluir,
  conferirCodigo as conferir,
  enviarCodigo as enviar,
  type Resultado,
} from '../_dados/criar-conta';

/**
 * As três ações do cadastro pelo site. O trabalho mora em
 * `_dados/criar-conta`, que é por onde o app fala com o banco.
 */
export type { Resultado };

export async function enviarCodigo(telefone: string): Promise<Resultado> {
  return enviar(telefone);
}

export async function conferirCodigo(telefone: string, codigo: string): Promise<Resultado> {
  return conferir(telefone, codigo);
}

export async function concluirCadastroPeloSite(dados: FormData): Promise<Resultado> {
  return concluir(dados);
}

export async function concluirCadastroPorConvite(
  convite: string,
  dados: FormData,
): Promise<Resultado> {
  return concluirConvite(convite, dados);
}
