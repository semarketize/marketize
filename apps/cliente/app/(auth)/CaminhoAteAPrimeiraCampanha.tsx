import { Jornada, type PassoDaJornada } from '@marketize/ui';

/**
 * O que a pessoa está prestes a começar, nos termos dela.
 *
 * Não é peça de marketing: é a mesma jornada que ela vê depois de entrar
 * (ADR-0007 §1), começando dois passos antes. Mostrar o caminho inteiro antes
 * de pedir a senha responde a dúvida que de fato trava o cadastro — "no que
 * estou entrando, e em que ponto alguém me cobra alguma coisa".
 *
 * Os passos 3 e 4 fazem o trabalho pesado: eles dizem, sem prometer nada, que
 * nada vai para o ar sem aprovação.
 */
export function CaminhoAteAPrimeiraCampanha({ passo }: { passo: 1 | 2 }) {
  const passos: PassoDaJornada[] = [
    { rotulo: 'Criar conta', estado: passo > 1 ? 'concluido' : 'atual' },
    {
      rotulo: 'Confirmar o e-mail',
      estado: passo > 2 ? 'concluido' : passo === 2 ? 'atual' : 'futuro',
    },
    { rotulo: 'Contar sobre o seu negócio', estado: 'futuro' },
    { rotulo: 'Aprovar o plano e ver o fee', estado: 'futuro' },
    { rotulo: 'Campanha no ar', estado: 'futuro' },
  ];

  return (
    <section aria-label="Caminho até a primeira campanha" className="flex flex-col gap-5">
      <div className="flex max-w-[42ch] flex-col gap-2">
        <h2 className="text-titulo-de-card font-medium text-ink">
          O caminho até a primeira campanha
        </h2>
        <p className="text-apoio text-muted">
          Cinco passos, e você decide nos dois últimos. Leva cerca de quatro minutos do seu lado.
        </p>
      </div>

      <Jornada passos={passos} />
    </section>
  );
}
