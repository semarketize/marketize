import Link from 'next/link';
import { Avatar, NadaPendente, Selo, cn, elo } from '@marketize/ui';
import type { ConversaNaListaDoSuporte } from '@marketize/core/dominio';
import { marcadorDoSistema, quandoNaLista, telefoneLegivel } from './tempo';
import { semMarcas } from './TextoDoWhatsApp';

/**
 * A coluna da esquerda: quem falou com o agente, da conversa mais recente para
 * a mais antiga — como o WhatsApp Web.
 *
 * **Os estados vão em texto, sob o nome**, e não num ponto colorido: "Pediu
 * alguém" é a razão de o operador ter aberto a aba, e cor sozinha não diz isso
 * a ninguém (design-system §4).
 *
 * Componente de servidor: cada item é um link, e navegar entre conversas é
 * navegação, com o botão de voltar do navegador funcionando como se espera.
 */
export function ListaDeConversas({
  conversas,
  ativa,
  consulta,
  buscando,
}: {
  conversas: ConversaNaListaDoSuporte[];
  /** O contato aberto à direita, para marcar na lista. */
  ativa?: string | undefined;
  /** A busca e o filtro atuais, que viajam junto ao abrir uma conversa. */
  consulta: string;
  buscando: boolean;
}) {
  if (conversas.length === 0) {
    return (
      <div className="px-4 pb-4">
        <NadaPendente
          titulo={buscando ? 'Nenhuma conversa encontrada' : 'Nenhuma conversa ainda'}
          descricao={
            buscando
              ? 'Tente pelo nome do negócio, pelo nome do perfil no WhatsApp ou pelos últimos números do telefone.'
              : 'Quando alguém escrever para o agente, a conversa aparece aqui.'
          }
          saida={
            buscando ? (
              <Link href="/suporte" className={elo}>
                Ver todas as conversas
              </Link>
            ) : undefined
          }
        />
      </div>
    );
  }

  const agora = new Date();

  return (
    <ul className="flex flex-col">
      {conversas.map((conversa) => {
        const selecionada = conversa.contatoId === ativa;
        const titulo = conversa.nome ?? telefoneLegivel(conversa.telefone);
        const negocio = conversa.contas.map((c) => c.nome).join(', ');
        return (
          <li key={conversa.contatoId} className="border-b border-line">
            <Link
              href={`/suporte/${conversa.contatoId}${consulta === '' ? '' : `?${consulta}`}`}
              aria-current={selecionada ? 'page' : undefined}
              scroll={false}
              className={cn(
                'flex gap-3 px-4 py-3 foco-visivel transition-colors duration-(--movimento-rapido)',
                selecionada ? 'bg-signal-50' : 'hover:bg-mist',
              )}
            >
              {/* Sem nome, as iniciais do telefone seriam "+5": nada a reconhecer. */}
              <Avatar nome={conversa.nome ?? 'Sem nome'} tamanho="md" />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="truncate text-corpo font-medium text-ink">
                    {titulo}
                    {negocio === '' ? null : (
                      <span className="font-normal text-muted"> · {negocio}</span>
                    )}
                  </p>
                  {conversa.ultima === undefined ? null : (
                    <span className="shrink-0 text-micro text-muted tabular-nums">
                      {quandoNaLista(conversa.ultima.em, agora)}
                    </span>
                  )}
                </div>

                <p className="truncate text-apoio text-muted">{previa(conversa)}</p>

                <Estados conversa={conversa} />
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** A última mensagem, com quem a mandou quando não foi a pessoa. */
function previa(conversa: ConversaNaListaDoSuporte): string {
  const ultima = conversa.ultima;
  if (ultima === undefined) return 'Ainda sem mensagens';
  if (marcadorDoSistema(ultima.texto) !== undefined) return 'Agente: mensagem automática';
  const texto = semMarcas(ultima.texto);
  return ultima.papel === 'agente' ? `Agente: ${texto}` : texto;
}

/**
 * Os estados que pedem atenção, do mais urgente ao que é só registro. Sem
 * nenhum, a linha não ganha altura à toa.
 */
function Estados({ conversa }: { conversa: ConversaNaListaDoSuporte }) {
  const selos: { tom: 'pendente' | 'rejeitado' | 'neutro' | 'aprovado'; texto: string }[] = [];
  if (conversa.pediuPessoa) selos.push({ tom: 'pendente', texto: 'Pediu alguém' });
  if (conversa.atendente !== undefined) {
    selos.push({ tom: 'aprovado', texto: `Com ${conversa.atendente}` });
  }
  if (conversa.bloqueado) selos.push({ tom: 'rejeitado', texto: 'Bloqueado' });
  else if (conversa.suspeito) selos.push({ tom: 'pendente', texto: 'Parece robô' });
  if (selos.length === 0) return null;

  return (
    <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1">
      {selos.map((selo) => (
        <Selo key={selo.texto} tom={selo.tom}>
          {selo.texto}
        </Selo>
      ))}
    </div>
  );
}
