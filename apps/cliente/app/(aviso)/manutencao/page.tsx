import { TelaDeAviso } from '../TelaDeAviso';

export const metadata = { title: 'Em manutenção · Marketize' };

/**
 * §10 — manutenção.
 *
 * **"Página estática, sem depender do app"**, diz o §10, e esta cumpre metade
 * disso: não lê fixtures, não lê sessão, não tem nenhum componente cliente, e
 * por isso o Next a pré-renderiza em HTML no build.
 *
 * A outra metade é de infraestrutura e não de código: numa queda de verdade,
 * quem serve esta página tem de ser o edge, não a aplicação — uma página de
 * manutenção hospedada pelo que está fora do ar não aparece. O HTML gerado no
 * build é o que se aponta lá. **Registrado aqui porque a rota existir dá a
 * falsa impressão de que o problema está resolvido; sem a regra no edge, ela
 * só funciona nas manutenções planejadas.**
 *
 * Sem botão de "tentar de novo": ele voltaria para a mesma tela e ensinaria a
 * pessoa que clicar não adianta. Recarregar é o gesto que ela já conhece.
 */
export default function Manutencao() {
  return (
    <TelaDeAviso
      titulo="Estamos em manutenção"
      explicacao="O painel volta em alguns minutos. É uma parada planejada, não uma falha."
      tranquilizador="Suas campanhas continuam rodando normalmente — a manutenção é só desta tela. Nenhuma verba deixa de ser investida e nenhum resultado deixa de ser contado."
      acoes={
        <p className="text-apoio text-muted">
          Recarregue a página em alguns minutos para voltar.
        </p>
      }
    />
  );
}
