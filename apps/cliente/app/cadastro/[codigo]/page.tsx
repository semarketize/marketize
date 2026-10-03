import { MolduraDeAutenticacao } from '../../(auth)/Moldura';
import { conferirCodigo } from '../../_dados/cadastro';
import { Formulario } from './Formulario';
import { CodigoRecusado } from './CodigoRecusado';

export const metadata = { title: 'Criar seu cadastro · Marketize' };

/**
 * Onde o link do agente aterrissa (RF-58).
 *
 * Componente de servidor porque a conferência do código **tem** que acontecer
 * no servidor: no navegador, qualquer pessoa abriria as ferramentas e veria
 * como burlar. O acesso ao banco vem de `app/_dados/`, que é o único lugar do
 * app autorizado a isso — e cada módulo de lá importa `server-only`, que
 * quebra o build se for arrastado para o navegador.
 *
 * A conferência **não queima** o código. Quem abre a tela e fecha a aba sem
 * preencher precisa conseguir voltar; a queima acontece no envio.
 */
export default async function Cadastro({ params }: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await params;
  const conferido = await conferirCodigo(codigo);

  if (!conferido.ok) {
    return (
      <MolduraDeAutenticacao>
        <CodigoRecusado motivo={conferido.motivo} />
      </MolduraDeAutenticacao>
    );
  }

  // Sem `MolduraDeAutenticacao`: o quiz ocupa a janela inteira, como app
  // nativo. A moldura é para as telas que são um cartão no meio da página.
  return (
    <Formulario
      codigo={codigo}
      nomeSugerido={conferido.nome ?? ''}
      telefone={conferido.telefone ?? ''}
    />
  );
}
