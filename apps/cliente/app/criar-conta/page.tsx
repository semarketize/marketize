import { numeroDoAgente } from '../_dados/agente';
import { Assistente } from './Assistente';

export const metadata = { title: 'Criar conta · Marketize' };

// O número do agente vem do ambiente da Hostinger na hora do pedido, não do build.
export const dynamic = 'force-dynamic';

/**
 * O cadastro pelo site, em passos: nome e e-mail, o WhatsApp confirmado por
 * código de seis números, e o negócio com CPF ou CNPJ. A conta nasce no fim,
 * numa transação só (`acoes.ts`).
 *
 * O Google fica escondido até o login com o Google existir — falta a rota
 * `/google/retorno` e as credenciais do Google. Sem moldura, como o cadastro
 * por link: o passo a passo ocupa a janela inteira, como app.
 */
export default async function CriarConta() {
  return <Assistente googleLigado={false} numeroDoAgente={await numeroDoAgente()} />;
}
