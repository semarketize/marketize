import { Alerta } from '@marketize/ui';

/**
 * Os quatro desfechos de um código que não serve — cada um nomeado, com o
 * caminho de volta.
 *
 * O caminho é sempre o mesmo e é sempre a conversa: pedir outro link ao
 * agente. Mandar a pessoa "tentar de novo" numa tela que ela não consegue
 * destravar sozinha é como se abandona alguém no meio do cadastro.
 */
const RECUSAS = {
  expirado: {
    titulo: 'Esse link venceu',
    corpo:
      'Links de cadastro valem 15 minutos, porque quem tiver o link entra no seu lugar. Peça um novo na conversa e eu mando na hora.',
  },
  ja_usado: {
    titulo: 'Esse link já foi usado',
    corpo:
      'Cada link funciona uma vez só. Se o cadastro não chegou a ser salvo, me peça outro na conversa.',
  },
  inexistente: {
    titulo: 'Não reconheci esse link',
    corpo:
      'Pode ser que o endereço tenha sido copiado pela metade. Abra o link direto da conversa, ou me peça outro.',
  },
  finalidade_errada: {
    titulo: 'Esse link é de outra coisa',
    corpo:
      'Cada link serve para uma coisa só — é o que impede que um link de cadastro abra as suas cobranças. Me peça o de cadastro na conversa.',
  },
} as const;

export function CodigoRecusado({ motivo }: { motivo: keyof typeof RECUSAS }) {
  const recusa = RECUSAS[motivo];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-titulo-de-pagina font-medium text-ink">{recusa.titulo}</h1>
        <p className="max-w-[52ch] text-corpo text-muted">{recusa.corpo}</p>
      </div>

      <Alerta tom="informacao">
        Volte para a conversa no WhatsApp e escreva{' '}
        <strong className="font-medium">cadastro</strong>. Eu mando um link novo.
      </Alerta>
    </div>
  );
}
