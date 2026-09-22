import Link from 'next/link';
import { Icone, elo } from '@marketize/ui';
import { Voltar } from '@marketize/ui/icones';
import { MolduraDeAutenticacao } from '../Moldura';
import { FormularioDeRecuperacao } from './Formulario';

export const metadata = { title: 'Recuperar a senha · Marketize' };

/**
 * O link de "Esqueci a senha" existia em `/entrar` e caía em 404 desde o
 * primeiro dia — a única rota morta que a varredura de links encontrava.
 *
 * Sem painel lateral, como `/entrar`: quem chega aqui já tem conta e está
 * resolvendo um problema. O painel de "o caminho até a primeira campanha"
 * seria propaganda no meio de um contratempo.
 */
export default function EsqueciSenha() {
  return (
    <MolduraDeAutenticacao>
      <Link
        href="/entrar"
        className="mb-6 inline-flex w-fit items-center gap-2 text-apoio text-muted transition-colors duration-(--movimento-rapido) ease-out hover:text-ink foco-visivel"
      >
        <Icone de={Voltar} tamanho="acao" />
        Voltar para a entrada
      </Link>

      <div className="mb-6">
        <h1 className="text-titulo-de-pagina font-semibold text-ink">Recuperar a senha</h1>
        <p className="mt-3 max-w-[62ch] text-corpo text-muted">
          Diga o e-mail da conta e mandamos um link para você criar uma senha nova.
        </p>
      </div>

      <FormularioDeRecuperacao />

      <p className="mt-8 border-t border-line pt-6 text-apoio text-muted">
        Lembrou a senha?{' '}
        <Link href="/entrar" className={elo}>
          Voltar para a entrada
        </Link>
        .
      </p>
    </MolduraDeAutenticacao>
  );
}
