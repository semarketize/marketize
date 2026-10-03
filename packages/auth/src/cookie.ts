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
