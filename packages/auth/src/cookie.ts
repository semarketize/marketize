/**
 * O cookie onde o selo mora.
 *
 * As opções não são preferência: cada uma fecha um caminho conhecido.
 */
export const NOME_DO_COOKIE = 'marketize_sessao';

export function opcoesDoCookie({
  producao,
  validadeEmDias,
}: {
  producao: boolean;
  validadeEmDias: number;
}) {
  return {
    /** JavaScript da página não lê. Fecha o roubo de sessão por XSS. */
    httpOnly: true,
    /**
     * Só por HTTPS — exceto em desenvolvimento, onde não há HTTPS e marcar
     * isto faria o cookie nunca ser gravado, e a sessão "não funcionar" sem
     * erro nenhum.
     */
    secure: producao,
    /**
     * `lax` e não `strict`: o link do agente chega de fora, e com `strict` o
     * cookie não acompanharia a primeira navegação — a pessoa tocaria no link
     * e cairia deslogada. `lax` ainda barra o envio em requisição de outro
     * site, que é o que o CSRF precisa.
     */
    sameSite: 'lax' as const,
    path: '/',
    maxAge: validadeEmDias * 24 * 60 * 60,
  };
}

/**
 * O cookie do gestor é outro — e o segredo que o assina também.
 *
 * O ADR-0002 separa as duas superfícies, e aqui isso tem consequência
 * concreta. Em produção os subdomínios já separam o cookie por host, mas
 * **cookie ignora porta**: em desenvolvimento os dois apps vivem na mesma
 * `localhost`, e um nome só faria o cookie do cliente chegar ao gestor.
 *
 * Nome diferente resolve o acidente. **Segredo diferente resolve o ataque** —
 * porque o selo de um cliente é um selo legítimo, e copiado para cá passaria
 * pela assinatura. Com segredos separados ele não confere, e a fronteira deixa
 * de depender de alguém lembrar de conferir o papel num `if`. O `if` continua
 * lá; o que muda é ele não ser a única coisa.
 */
export const NOME_DO_COOKIE_DO_GESTOR = 'marketize_gestor';
