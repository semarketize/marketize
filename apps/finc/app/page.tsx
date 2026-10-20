import { numeroDoAgente } from './_dados/agente';
import { Formulario } from './Formulario';

/**
 * A única rota desta página — e isso é parte do desenho, não falta de tempo.
 *
 * Um app com uma rota não tem para onde alguém navegar: não existe endereço
 * administrativo escondido, não existe parâmetro de redirecionamento, não
 * existe sessão para roubar. A superfície é o formulário.
 */
export const dynamic = 'force-dynamic';

export default async function PreCadastro() {
  return <Formulario numeroDoAgente={await numeroDoAgente()} />;
}
