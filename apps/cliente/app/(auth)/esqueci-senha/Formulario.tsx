'use client';

import { useState, type FormEvent } from 'react';
import { Alerta, Botao, Campo, Card, Icone } from '@marketize/ui';
import { Aprovado, Email } from '@marketize/ui/icones';

/**
 * Avança para a confirmação, ao contrário do `FormularioDeEntrada`, que
 * devolve erro honesto — e a diferença entre os dois é o que a pessoa pode
 * fazer de errado com a resposta.
 *
 * Em `/entrar`, fingir sucesso colocaria alguém dentro do app sem sessão: o
 * clique seguinte quebraria e o erro apareceria longe da causa. Aqui o
 * desfecho é "espere um e-mail", e a tela de confirmação é justamente a que
 * precisa existir para ser revisada — é nela que mora a decisão de segurança
 * de não revelar se a conta existe. É o mesmo tratamento do modal de ajuda,
 * que já mostra "Pedido enviado" sobre fixtures.
 *
 * O envio de verdade depende do port de auth (T0.11) e do provedor de e-mail.
 */
export function FormularioDeRecuperacao() {
  const [email, setEmail] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [enviado, setEnviado] = useState(false);
  const [erro, setErro] = useState<string | undefined>(undefined);

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setEnviando(true);
    setErro(undefined);

    await new Promise((resolve) => setTimeout(resolve, 400));
    setEnviando(false);
    setEnviado(true);
  }

  if (enviado) {
    return <Confirmacao email={email} />;
  }

  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-6">
      {erro !== undefined ? <Alerta tom="erro">{erro}</Alerta> : null}

      <Card className="flex flex-col gap-6">
        <Campo
          rotulo="E-mail da conta"
          apoio="O mesmo que você usa para entrar."
          type="email"
          name="email"
          autoComplete="email"
          inputMode="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />

        <Botao
          type="submit"
          variante="primaria"
          tamanho="lg"
          carregando={enviando}
          disabled={email.trim() === ''}
          className="self-start"
        >
          Enviar o link de recuperação
        </Botao>
      </Card>
    </form>
  );
}

/**
 * A resposta **não** diz se o e-mail existe, e isso é decisão de segurança,
 * não de texto.
 *
 * Um formulário de recuperação que responde "esse e-mail não está cadastrado"
 * vira oráculo: qualquer pessoa descobre quais endereços têm conta aqui
 * testando um por um. A frase é a mesma nos dois casos — e é por isso que ela
 * fala de "se existir uma conta", em vez de afirmar que o e-mail foi enviado.
 *
 * O custo é real: quem digitou errado não é avisado. A instrução de conferir a
 * digitação existe para cobrir exatamente esse caso, e é por isso que o
 * endereço aparece escrito de volta — a pessoa confere sozinha o que o sistema
 * não pode confirmar para ela.
 */
function Confirmacao({ email }: { email: string }) {
  return (
    <Card className="flex flex-col gap-4">
      <p className="flex items-start gap-2.5 text-corpo text-ink">
        <Icone de={Aprovado} tamanho="inline" className="mt-1 shrink-0 text-aprovado" />
        <span className="max-w-[52ch]">
          Se existir uma conta com <strong className="font-medium">{email}</strong>, o link de
          recuperação chega em alguns minutos.
        </span>
      </p>

      <p className="flex items-start gap-2.5 text-apoio text-muted">
        <Icone de={Email} tamanho="inline" className="mt-0.5 shrink-0" />
        <span className="max-w-[52ch]">
          Não chegou? Confira a caixa de spam e a digitação do endereço. O link vale por 1 hora.
        </span>
      </p>
    </Card>
  );
}
