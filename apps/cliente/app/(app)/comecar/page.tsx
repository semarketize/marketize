import { CabecalhoDePagina } from '@marketize/ui';
import { Questionario } from './Questionario';

export const metadata = { title: 'Sobre o seu negócio · Marketize' };

/**
 * Arquétipo "formulário em passos" (fluxo-e-navegacao.md §8), Fase 1.
 *
 * O título não é "Onboarding" nem "Questionário": é o que a pessoa vai fazer.
 * Nome de processo interno no título obriga a traduzir antes de começar.
 */
export default function Comecar() {
  return (
    <div className="flex flex-col gap-10">
      <CabecalhoDePagina
        titulo="Conte sobre o seu negócio"
        descricao="Oito perguntas em três blocos, cerca de quatro minutos. É o que os agentes leem antes de montar qualquer coisa — sem isso não dá para gerar o plano."
      />

      <Questionario />
    </div>
  );
}
