import { Notificacoes } from '@marketize/ui/icones';
import { EmBreve } from '../EmBreve';

export const metadata = { title: 'Notificações · Marketize' };

/**
 * A central de notificações — fluxo-e-navegacao.md §11.
 *
 * A RF-43 já descreve a notificação de campanha criada sozinha, mas o destino
 * dela é `/campanhas/{id}`: o aviso chega por fora e leva direto ao objeto. O
 * que não existe é o lugar que **reúne** o histórico, e é esse lugar que esta
 * tela anuncia.
 */
export default function PaginaDeNotificacoes() {
  return (
    <EmBreve
      nome="Notificações"
      promessa="Ver num lugar só tudo que aconteceu na sua conta: campanhas que subiram, pedidos respondidos e cobranças."
      enquantoIsso="Por enquanto, os avisos importantes chegam por e-mail e por WhatsApp, e o que está pendente aparece no Início."
      icone={Notificacoes}
    />
  );
}
