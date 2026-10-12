import { numeroDoAgente } from '../_dados/agente';
import { conferirCodigo } from '../_dados/cadastro';
import { MolduraDeAutenticacao } from '../(auth)/Moldura';
import { CodigoRecusado } from '../cadastro/[codigo]/CodigoRecusado';
import { Assistente } from './Assistente';

export const metadata = { title: 'Criar conta · Marketize' };

// O número do agente vem do ambiente da Hostinger na hora do pedido, não do build.
export const dynamic = 'force-dynamic';

/**
 * O cadastro — **uma rota para as duas portas** (12/10/2026).
 *
 * Pelo site: nome e e-mail, o WhatsApp confirmado por código, e o negócio com
 * CPF ou CNPJ. Pelo link do agente (`?convite=…`): a mesma tela, sem o passo
 * do número, porque o link já é a prova de que o número é da pessoa. O link
 * antigo, `/cadastro/<código>`, redireciona para cá.
 *
 * O Google fica escondido até o login com o Google existir. Sem moldura: o
 * passo a passo ocupa a janela inteira, como app.
 */
export default async function CriarConta({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const bruto = (await searchParams)['convite'];
  const convite = typeof bruto === 'string' && bruto !== '' ? bruto : undefined;

  if (convite !== undefined) {
    const conferido = await conferirCodigo(convite);
    if (!conferido.ok) {
      return (
        <MolduraDeAutenticacao>
          <CodigoRecusado motivo={conferido.motivo} />
        </MolduraDeAutenticacao>
      );
    }
    return (
      <Assistente
        googleLigado={false}
        numeroDoAgente={await numeroDoAgente()}
        convite={{
          codigo: convite,
          nome: conferido.nome ?? '',
          telefone: conferido.telefone ?? '',
        }}
      />
    );
  }

  return <Assistente googleLigado={false} numeroDoAgente={await numeroDoAgente()} />;
}
