import Link from 'next/link';
import { Icone, aparenciaDeBotao, elo } from '@marketize/ui';
import { Email } from '@marketize/ui/icones';
import { TelaDeAviso } from '../TelaDeAviso';

export const metadata = { title: 'Conta bloqueada · Marketize' };

/**
 * 403 — RF-04, §10.
 *
 * **Sem jargão e sem a palavra "403".** Quem chega aqui não é desenvolvedor, e
 * um código HTTP na cara é a forma mais rápida de transformar um contratempo
 * numa sensação de parede.
 *
 * **A segunda frase é a que importa.** Num produto que gasta verba de anúncio,
 * a primeira pergunta de quem é bloqueado não é "por quê" — é "estou perdendo
 * dinheiro agora?". O §10 exige dizer que as campanhas já foram pausadas pelo
 * sistema, e essa informação vem antes de qualquer explicação.
 *
 * **Não diz o motivo do bloqueio.** Ele pode ser suspeita de fraude ou
 * inadimplência, e detalhar na tela ou entrega informação a quem está tentando
 * burlar, ou acusa em público quem só tem um boleto atrasado. O canal de
 * contato existe para isso, com gente do outro lado.
 */
export default function ContaBloqueada() {
  return (
    <TelaDeAviso
      titulo="Sua conta está bloqueada"
      explicacao="O acesso ao painel foi suspenso. Isso acontece por questões de segurança ou de pagamento, e a equipe consegue resolver com você."
      tranquilizador="Suas campanhas já foram pausadas automaticamente — nenhuma verba está sendo gasta enquanto isto não se resolve. Nada do que você criou foi apagado."
      acoes={
        <>
          <a
            href="mailto:suporte@semarketize.com"
            className={aparenciaDeBotao({ variante: 'primaria', tamanho: 'lg' })}
          >
            <Icone de={Email} tamanho="acao" />
            Falar com a equipe
          </a>

          <Link href="/entrar" className={elo}>
            Entrar com outra conta
          </Link>
        </>
      }
    />
  );
}
