'use client';

import { useActionState } from 'react';
import { Alerta, Botao, Campo } from '@marketize/ui';
import { enviarCadastro, type EstadoDoEnvio } from './acoes';

const INICIAL: EstadoDoEnvio = { estado: 'parado' };

/**
 * O cadastro (RF-58), e ele é curto de propósito.
 *
 * Quatro campos para digitar. O telefone já veio pelo WhatsApp e aparece
 * travado — não para esconder, mas porque é a única informação da tela que a
 * pessoa não precisa conferir: foi dela que o link saiu.
 *
 * O nome chega sugerido do perfil do WhatsApp, e é **editável**: o perfil às
 * vezes é "Padaria Souza 🥖", e o nome que vai no recibo precisa ser o da
 * pessoa.
 */
export function Formulario({
  codigo,
  nomeSugerido,
  telefone,
}: {
  codigo: string;
  nomeSugerido: string;
  telefone: string;
}) {
  const [estado, agir, enviando] = useActionState(enviarCadastro, INICIAL);

  if (estado.estado === 'pronto') return <Pronto />;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-titulo-de-pagina font-medium text-ink">Seu cadastro</h1>
        <p className="max-w-[52ch] text-corpo text-muted">
          Preciso disso uma vez só, para emitir o recibo no seu nome quando você investir. Leva um
          minuto, e depois a gente continua na conversa.
        </p>
      </div>

      <form action={agir} className="flex flex-col gap-4">
        <input type="hidden" name="codigo" value={codigo} />

        <Campo
          rotulo="Telefone"
          name="telefone"
          defaultValue={telefone}
          apoio="É o número desta conversa. Não dá para mudar aqui."
          readOnly
          required
        />

        <Campo
          rotulo="Seu nome"
          name="nome"
          defaultValue={nomeSugerido}
          autoComplete="name"
          required
        />

        <Campo
          rotulo="E-mail"
          name="email"
          type="email"
          autoComplete="email"
          apoio="É para onde vai o recibo."
          required
        />

        <Campo
          rotulo="Nome do negócio"
          name="empresa"
          autoComplete="organization"
          apoio="Como seus clientes conhecem você."
          required
        />

        <Campo
          rotulo="CPF ou CNPJ"
          name="documento"
          inputMode="numeric"
          autoComplete="off"
          apoio="Se o negócio tem CNPJ, use ele. Se não tem, o seu CPF serve."
          required
        />

        {estado.estado === 'erro' ? <Alerta tom="erro">{estado.mensagem}</Alerta> : null}

        <div className="mt-2">
          <Botao type="submit" variante="primaria" tamanho="lg" carregando={enviando}>
            Concluir cadastro
          </Botao>
        </div>
      </form>
    </div>
  );
}

/**
 * O fim do caminho é a conversa, não o portal.
 *
 * Nada de sessão aqui: o produto mora no WhatsApp, e manter a pessoa numa tela
 * depois do cadastro seria levá-la para onde ela não ia.
 */
function Pronto() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-titulo-de-pagina font-medium text-ink">Pronto!</h1>
        <p className="max-w-[52ch] text-corpo text-muted">
          Seu cadastro está feito. Agora é só voltar para a conversa no WhatsApp — já respondi por
          lá, e a gente continua de onde parou.
        </p>
      </div>

      <Alerta tom="informacao">
        Você não precisa guardar senha nenhuma. Quando precisar abrir o portal, eu mando o link.
      </Alerta>
    </div>
  );
}
