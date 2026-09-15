import { Card, Icone } from '@marketize/ui';
import { Seguranca } from '@marketize/ui/icones';
import { FormularioDeEntrada } from './FormularioDeEntrada';

export const metadata = { title: 'Entrar · Gestor' };

/**
 * Fluxo próprio, separado do cliente (RF-02, T0.13). Não há link para criar
 * conta: operador é provisionado, nunca se cadastra sozinho — e oferecer o
 * caminho aqui ensinaria o contrário.
 *
 * O aviso de auditoria fica **fora** do cartão, junto do título. Dentro dele
 * viraria letra miúda de formulário; fora, é uma das duas frases que a pessoa
 * lê antes de digitar — que é o peso certo para a regra que governa todo o
 * acesso desta superfície (ADR-0002).
 */
export default function Entrar() {
  return (
    <>
      <div className="mb-6">
        <h1 className="text-titulo-de-pagina font-semibold text-paper">Painel de operação</h1>

        <p className="mt-3 flex items-start gap-2.5 text-corpo text-paper/70">
          <Icone de={Seguranca} tamanho="inline" className="mt-1 shrink-0" />
          <span className="max-w-[58ch]">
            Acesso restrito à equipe. Todo acesso a dado de cliente fica registrado na auditoria,
            com autor e horário.
          </span>
        </p>
      </div>

      <Card>
        <FormularioDeEntrada />
      </Card>
    </>
  );
}
