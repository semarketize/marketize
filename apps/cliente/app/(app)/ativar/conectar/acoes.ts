'use server';

import { redirect } from 'next/navigation';
import { desconectar, escolher } from '../../../_dados/meta';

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

/**
 * Desconectar a Meta: pausa o que está no ar, devolve as permissões lá e apaga
 * a conexão daqui.
 *
 * O desfecho vai na URL porque a página inteira muda de estado — e porque um
 * `revalidate` sozinho deixaria a pessoa olhando uma tela nova sem nenhuma
 * frase dizendo o que aconteceu com as campanhas dela.
 */
export async function desconectarDaMeta(): Promise<never> {
  const resultado = await desconectar();
  if (!resultado.ok) redirect('/entrar');
  redirect(
    `/ativar/conectar?resultado=desconectado&pausadas=${String(resultado.campanhasPausadas)}`,
  );
}
