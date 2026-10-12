'use server';

import { redirect } from 'next/navigation';
import { escolher } from '../../../_dados/meta';

export type EstadoDaEscolha = { erro?: string };

const MOTIVOS = {
  sem_conexao: 'A conexão com a Meta não foi encontrada. Conecte de novo.',
  fora_das_opcoes:
    'Essa opção não veio da sua conta da Meta. Conecte de novo para atualizar a lista.',
  pagina_sem_instagram:
    'Essa Página não tem Instagram profissional ligado — e o anúncio precisa dos dois juntos.',
} as const;

/** A conta de anúncio e a Página escolhidas. O banco confere contra o que a Meta mostrou. */
export async function escolherAtivos(
  _anterior: EstadoDaEscolha,
  dados: FormData,
): Promise<EstadoDaEscolha> {
  const resultado = await escolher(
    String(dados.get('conta') ?? ''),
    String(dados.get('pagina') ?? ''),
  );
  if (!resultado.ok) return { erro: MOTIVOS[resultado.motivo] };
  redirect('/ativar/conectar?resultado=sucesso');
}
