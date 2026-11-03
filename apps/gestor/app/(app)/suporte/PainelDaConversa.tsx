'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Alerta, AreaDeTexto, Avatar, Botao, Icone, Selo, cn, elo, useAvisos } from '@marketize/ui';
import {
  Atencao,
  Automatico,
  Interromper,
  Pessoa,
  Voltar,
  type LucideIcon,
} from '@marketize/ui/icones';
import type {
  ConversaAbertaNoSuporte,
  EventoNoSuporte,
  FalaNoSuporte,
} from '@marketize/core/dominio';
import { rotuloDoTipo } from '../tipo-de-excecao';
import {
  assumirNoSuporte,
  bloquearNoSuporte,
  desbloquearNoSuporte,
  devolverNoSuporte,
  liberarNoSuporte,
  mandarNoSuporte,
} from './acoes';
import { PedidoDeMotivo } from './PedidoDeMotivo';
import { TextoDoWhatsApp } from './TextoDoWhatsApp';
import { diaDe, diaEHora, horaDe, marcadorDoSistema, rotuloDoDia, telefoneLegivel } from './tempo';

type Pedido = 'assumir' | 'bloquear' | 'desbloquear' | 'liberar';

/**
 * A coluna da direita: a conversa aberta, como no WhatsApp Web — e o que a
 * equipe pode fazer com ela.
 *
 * **As marcas no meio da conversa são o ponto da aba.** "Pediu para falar
 * com alguém", "Ana assumiu", "voltou ao agente", "número bloqueado" aparecem
 * na hora em que aconteceram, entre as mensagens, e não numa lista à parte:
 * a pergunta é sempre "o que a pessoa leu antes e depois disso?".
 *
 * Três vozes, e nenhuma se distingue só pela cor (design-system §4): cada
 * bolha diz quem fala — o nome da pessoa, "Agente" (e "frase fixa" quando não
 * foi o modelo) ou "Ana · equipe".
 */
export function PainelDaConversa({
  conversa,
  voltarPara,
}: {
  conversa: ConversaAbertaNoSuporte;
  /** A lista com a busca e o filtro de onde a pessoa veio — no celular, é o voltar. */
  voltarPara: string;
}) {
  const avisar = useAvisos();
  const [pedido, setPedido] = useState<Pedido | undefined>(undefined);
  const [devolvendo, setDevolvendo] = useState(false);

  const titulo = conversa.nome ?? telefoneLegivel(conversa.telefone);
  const nomeDaPessoa = conversa.nome ?? 'A pessoa';
  const suspeita = conversa.silenciadoAte !== undefined || conversa.suspeitaAberta;

  const recusou = (resultado: { tipo: string; porque?: string }) => {
    avisar({
      tom: 'atencao',
      mensagem: 'Não deu',
      detalhe:
        resultado.tipo === 'recusada' && resultado.porque !== undefined
          ? resultado.porque
          : (MOTIVO_DA_FALHA[resultado.tipo] ?? 'Tente de novo em instantes.'),
    });
  };

  async function devolver() {
    setDevolvendo(true);
    try {
      const resultado = await devolverNoSuporte({ contatoId: conversa.contatoId });
      if (resultado.tipo === 'devolvido') {
        avisar({
          tom: 'sucesso',
          mensagem: 'Devolvida ao agente',
          detalhe: 'Ele responde a próxima mensagem.',
        });
      } else recusou(resultado);
    } finally {
      setDevolvendo(false);
    }
  }

  async function assumir(motivo: string) {
    const resultado = await assumirNoSuporte({ contatoId: conversa.contatoId, motivo });
    if (resultado.tipo === 'assumido') {
      avisar({
        tom: 'informacao',
        mensagem: 'Conversa assumida',
        detalhe: 'O agente não responde este número até você devolver — ou por 24 horas.',
      });
      return true;
    }
    recusou(resultado);
    return false;
  }

  async function bloquear(motivo: string) {
    const resultado = await bloquearNoSuporte({ contatoId: conversa.contatoId, motivo });
    if (resultado.tipo === 'bloqueado') {
      avisar({
        tom: 'sucesso',
        mensagem: 'Número bloqueado',
        detalhe: resultado.naMeta
          ? 'A Meta também bloqueou: ele não consegue mais escrever para o agente.'
          : 'O agente ignora este número. A Meta bloqueia na próxima vez que ele escrever.',
      });
      return true;
    }
    recusou(resultado);
    return false;
  }

  async function desbloquear(motivo: string) {
    const resultado = await desbloquearNoSuporte({ contatoId: conversa.contatoId, motivo });
    if (resultado.tipo === 'desbloqueado') {
      avisar({
        tom:
          resultado.naMeta === 'recusou' || resultado.naMeta === 'falhou' ? 'atencao' : 'sucesso',
        mensagem: 'Número desbloqueado',
        detalhe: DESBLOQUEIO_NA_META[resultado.naMeta],
      });
      return true;
    }
    recusou(resultado);
    return false;
  }

  async function liberar(motivo: string) {
    const resultado = await liberarNoSuporte({ contatoId: conversa.contatoId, motivo });
    if (resultado.tipo === 'liberado') {
      avisar({
        tom: 'sucesso',
        mensagem: 'Conversa devolvida',
        detalhe: 'O agente volta a responder este número.',
      });
      return true;
    }
    recusou(resultado);
    return false;
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* ---- Quem é ---------------------------------------------------- */}
      <header className="flex flex-col gap-3 border-b border-line px-4 py-3 amplo:px-6">
        <Link
          href={voltarPara}
          className={cn(elo, 'inline-flex items-center gap-1.5 amplo:hidden')}
        >
          <Icone de={Voltar} tamanho="inline" />
          Voltar às conversas
        </Link>

        <div className="flex flex-wrap items-center gap-3">
          <Avatar nome={conversa.nome ?? 'Sem nome'} tamanho="md" />
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-corpo font-semibold text-ink">{titulo}</h2>
            <p className="truncate text-micro text-muted tabular-nums">
              {/* Sem nome, o título já é o telefone: repetir não diz nada. */}
              {conversa.nome === null
                ? `Sem nome no WhatsApp · primeiro contato em ${diaEHora(conversa.primeiroContatoEm)}`
                : telefoneLegivel(conversa.telefone)}
              {conversa.nomeDoPerfil !== null && conversa.nomeDoPerfil !== conversa.nome
                ? ` · no WhatsApp: ${conversa.nomeDoPerfil}`
                : null}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {conversa.atendimento === undefined ? (
              <Botao
                tamanho="sm"
                variante="secundaria"
                disabled={conversa.bloqueio !== undefined}
                onClick={() => setPedido('assumir')}
              >
                Assumir a conversa
              </Botao>
            ) : (
              <Botao
                tamanho="sm"
                variante="secundaria"
                carregando={devolvendo}
                onClick={() => void devolver()}
              >
                Devolver ao agente
              </Botao>
            )}
            {suspeita && conversa.bloqueio === undefined ? (
              <Botao tamanho="sm" variante="secundaria" onClick={() => setPedido('liberar')}>
                É gente — voltar a responder
              </Botao>
            ) : null}
            {conversa.bloqueio === undefined ? (
              <Botao tamanho="sm" variante="perigo" onClick={() => setPedido('bloquear')}>
                Bloquear número
              </Botao>
            ) : (
              <Botao tamanho="sm" variante="secundaria" onClick={() => setPedido('desbloquear')}>
                Desbloquear
              </Botao>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          {conversa.cliente ? (
            conversa.contas.map((conta) => (
              <Link key={conta.id} href={`/contas/${conta.id}`} className={cn(elo, 'text-apoio')}>
                {conta.nome}
              </Link>
            ))
          ) : (
            <Selo tom="neutro">Sem cadastro</Selo>
          )}
          {conversa.atendimento !== undefined ? (
            <Selo tom="aprovado">Com {conversa.atendimento.quem}</Selo>
          ) : null}
          {conversa.bloqueio !== undefined ? <Selo tom="rejeitado">Bloqueado</Selo> : null}
          {suspeita && conversa.bloqueio === undefined ? (
            <Selo tom="pendente">Parece robô</Selo>
          ) : null}
        </div>
      </header>

      {/* ---- O que está valendo agora ---------------------------------- */}
      <EstadoAgora conversa={conversa} />

      {/* ---- A conversa ------------------------------------------------ */}
      <LinhaDoTempo conversa={conversa} nomeDaPessoa={nomeDaPessoa} />

      {/* ---- Responder ------------------------------------------------- */}
      <Resposta conversa={conversa} />

      {/* ---- Os pedidos de motivo -------------------------------------- */}
      <PedidoDeMotivo
        aberto={pedido === 'assumir'}
        titulo={`Assumir a conversa com ${titulo}`}
        descricao="O agente para de responder este número até você devolver, ou por 24 horas. Você responde por aqui."
        placeholder="Pediu para falar com alguém sobre a cobrança."
        confirmar="Assumir"
        aoConfirmar={assumir}
        aoFechar={() => setPedido(undefined)}
      />
      <PedidoDeMotivo
        aberto={pedido === 'bloquear'}
        titulo={`Bloquear ${telefoneLegivel(conversa.telefone)}`}
        descricao="O agente para de responder este número de vez, sem nem marcar como lida. É para robô de atendimento e para abuso — não para cliente difícil."
        placeholder="Robô de atendimento de operadora: menu numerado e a mesma mensagem a cada poucos segundos."
        confirmar="Bloquear"
        destrutiva
        aoConfirmar={bloquear}
        aoFechar={() => setPedido(undefined)}
      >
        <Alerta tom="atencao">
          <strong>Na Meta, pode não ter volta.</strong> O bloqueio também é pedido à Meta, e ela só
          aceita desbloquear quem escreveu nas últimas 24 horas — o que um número bloqueado não
          consegue fazer. Do nosso lado, desbloquear funciona sempre.
        </Alerta>
      </PedidoDeMotivo>
      <PedidoDeMotivo
        aberto={pedido === 'desbloquear'}
        titulo={`Desbloquear ${telefoneLegivel(conversa.telefone)}`}
        descricao="O agente volta a responder este número na próxima mensagem dele."
        placeholder="Era o dono da padaria, e não um robô."
        confirmar="Desbloquear"
        aoConfirmar={desbloquear}
        aoFechar={() => setPedido(undefined)}
      />
      <PedidoDeMotivo
        aberto={pedido === 'liberar'}
        titulo={`${titulo} é gente`}
        descricao="O silêncio por suspeita de robô sai agora, e a suspeita sai da Supervisão. O agente responde a próxima mensagem."
        placeholder="Respondeu rápido porque estava com o celular na mão; é a dona da loja."
        confirmar="Voltar a responder"
        aoConfirmar={liberar}
        aoFechar={() => setPedido(undefined)}
      />
    </div>
  );
}

const MOTIVO_DA_FALHA: Record<string, string> = {
  sem_sessao: 'Sua sessão expirou. Entre de novo.',
  ja_atendido: 'Outra pessoa da equipe já está atendendo esta conversa.',
  nada_a_devolver: 'Ninguém estava atendendo — o agente já está respondendo.',
  nao_achei: 'Não achei esta conversa. Ela pode ter sido apagada.',
  nao_estava_bloqueado: 'Este número já não estava bloqueado.',
  fora_da_janela: 'Passou das 24 horas desde a última mensagem da pessoa. A Meta não entrega.',
  bloqueado: 'O número está bloqueado. Desbloqueie para falar com ele.',
  fora_do_ar: 'A Meta recusou o envio, ou falta chave no ambiente. Veja o log.',
};

const DESBLOQUEIO_NA_META: Record<'desbloqueado' | 'nao_estava' | 'recusou' | 'falhou', string> = {
  desbloqueado: 'A Meta também desbloqueou. O agente responde a próxima mensagem dele.',
  nao_estava: 'O bloqueio era só nosso. O agente responde a próxima mensagem dele.',
  recusou:
    'Do nosso lado, desbloqueado. A Meta recusou o desbloqueio — o número pode continuar sem conseguir escrever.',
  falhou: 'Do nosso lado, desbloqueado. Não consegui falar com a Meta agora; veja o log.',
};

// ---------------------------------------------------------------------------

/** O que vale agora: quem está atendendo, o silêncio, o bloqueio. Some quando nada vale. */
function EstadoAgora({ conversa }: { conversa: ConversaAbertaNoSuporte }) {
  const { atendimento, bloqueio, silenciadoAte } = conversa;
  if (atendimento === undefined && bloqueio === undefined && silenciadoAte === undefined)
    return null;

  return (
    <div className="flex flex-col gap-2 border-b border-line px-4 py-3 amplo:px-6">
      {atendimento !== undefined ? (
        <Alerta tom="informacao">
          <strong>
            {atendimento.quem} está atendendo desde {diaEHora(atendimento.desde)}.
          </strong>{' '}
          O agente não responde este número até alguém devolver, ou até{' '}
          {diaEHora(atendimento.devolveEm)}. Motivo: {atendimento.motivo}
        </Alerta>
      ) : null}

      {bloqueio !== undefined ? (
        <Alerta tom="atencao">
          <strong>Número bloqueado em {diaEHora(bloqueio.em)}.</strong>{' '}
          {bloqueio.naMetaEm !== null
            ? 'Também bloqueado na Meta: ele não consegue mais escrever para o agente.'
            : bloqueio.metaRecusou !== null
              ? `Só do nosso lado por enquanto — a Meta recusou (${bloqueio.metaRecusou}). O agente pede de novo quando o número escrever.`
              : 'Só do nosso lado por enquanto. O agente pede o bloqueio à Meta quando o número escrever.'}{' '}
          {bloqueio.tentativas > 0
            ? `Tentou escrever ${String(bloqueio.tentativas)} ${bloqueio.tentativas === 1 ? 'vez' : 'vezes'} desde o bloqueio, sem resposta e sem custo. `
            : null}
          Motivo: {bloqueio.motivo}
        </Alerta>
      ) : silenciadoAte !== undefined ? (
        <Alerta tom="atencao">
          <strong>O agente está calado com este número até {diaEHora(silenciadoAte)}</strong>, por
          suspeita de robô. Se é gente, use “É gente — voltar a responder”; se é robô, bloqueie.
        </Alerta>
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------------------

type ItemDaLinha =
  | { tipo: 'dia'; chave: string; rotulo: string }
  | { tipo: 'fala'; chave: string; fala: FalaNoSuporte }
  | { tipo: 'evento'; chave: string; evento: EventoNoSuporte };

function itensDaLinha(conversa: ConversaAbertaNoSuporte): ItemDaLinha[] {
  const juntos = [
    ...conversa.falas.map((fala) => ({
      em: fala.em,
      item: { tipo: 'fala' as const, chave: fala.id, fala },
    })),
    ...conversa.eventos.map((evento, indice) => ({
      em: evento.em,
      item: { tipo: 'evento' as const, chave: `evento-${String(indice)}-${evento.em}`, evento },
    })),
  ].sort((a, b) => a.em.localeCompare(b.em));

  const agora = new Date();
  const itens: ItemDaLinha[] = [];
  let diaAtual = '';
  for (const { em, item } of juntos) {
    const dia = diaDe(new Date(em));
    if (dia !== diaAtual) {
      diaAtual = dia;
      itens.push({ tipo: 'dia', chave: `dia-${dia}`, rotulo: rotuloDoDia(em, agora) });
    }
    itens.push(item);
  }
  return itens;
}

/**
 * As mensagens e as marcas, da mais antiga para a mais nova — e a rolagem
 * começa no fim, que é onde está o que importa.
 */
function LinhaDoTempo({
  conversa,
  nomeDaPessoa,
}: {
  conversa: ConversaAbertaNoSuporte;
  nomeDaPessoa: string;
}) {
  const rolagem = useRef<HTMLDivElement>(null);
  const itens = useMemo(() => itensDaLinha(conversa), [conversa]);
  // O último item, mensagem ou marca: é ele que muda quando algo acontece.
  const ultimo = itens.at(-1)?.chave;

  // Ao abrir e quando chega algo novo — mensagem, ou a marca de quem assumiu
  // ou bloqueou: o fim da conversa. Não a cada releitura: quem rolou para cima
  // para ler o começo não é puxado de volta por uma mudança que não é nova.
  useEffect(() => {
    const alvo = rolagem.current;
    if (alvo !== null) alvo.scrollTop = alvo.scrollHeight;
  }, [conversa.contatoId, ultimo]);

  return (
    <div
      ref={rolagem}
      className="min-h-64 flex-1 overflow-y-auto bg-paper px-4 py-4 amplo:px-6"
      aria-label={`Conversa com ${nomeDaPessoa}`}
      role="log"
    >
      {itens.length === 0 ? (
        <p className="py-10 text-center text-corpo text-muted">Nenhuma mensagem ainda.</p>
      ) : (
        <ol className="flex flex-col gap-3">
          {conversa.cortada ? (
            <li className="text-center text-micro text-muted">
              Mostrando as últimas {String(conversa.falas.length)} mensagens.
            </li>
          ) : null}
          {itens.map((item) => (
            <li key={item.chave}>
              {item.tipo === 'dia' ? (
                <p className="py-1 text-center text-micro font-medium text-muted">{item.rotulo}</p>
              ) : item.tipo === 'fala' ? (
                <Bolha fala={item.fala} nomeDaPessoa={nomeDaPessoa} />
              ) : (
                <Marca evento={item.evento} />
              )}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

const ENTREGA: Record<NonNullable<FalaNoSuporte['entrega']>, string> = {
  enviada: 'Enviada',
  entregue: 'Entregue',
  lida: 'Lida',
  falhou: 'Não chegou',
};

function Bolha({ fala, nomeDaPessoa }: { fala: FalaNoSuporte; nomeDaPessoa: string }) {
  const marcador = marcadorDoSistema(fala.texto);
  if (marcador !== undefined) {
    return (
      <Nota icone={Automatico} hora={horaDe(fala.em)}>
        Mensagem automática: {marcador}
      </Nota>
    );
  }

  const daPessoa = fala.papel === 'pessoa';
  const daEquipe = fala.equipe !== null;
  const autor = daPessoa
    ? nomeDaPessoa
    : daEquipe
      ? `${fala.equipe ?? 'Equipe'} · equipe`
      : fala.modelo === null
        ? 'Agente · frase fixa'
        : 'Agente';

  return (
    <div className={cn('flex', daPessoa ? 'justify-start' : 'justify-end')}>
      <div
        className={cn(
          'max-w-[min(52ch,85%)] rounded-container px-4 py-2.5',
          daPessoa ? 'bg-mist' : daEquipe ? 'border border-line-strong bg-paper' : 'bg-signal-50',
        )}
      >
        <p className="text-micro font-medium text-muted">{autor}</p>
        <p className="mt-0.5 whitespace-pre-wrap break-words text-corpo text-ink">
          <TextoDoWhatsApp texto={fala.texto} />
        </p>
        <p className="mt-1 text-right text-micro text-muted tabular-nums">
          {horaDe(fala.em)}
          {daPessoa || fala.entrega === null ? null : ` · ${ENTREGA[fala.entrega]}`}
        </p>
        {fala.entrega === 'falhou' && fala.entregaErro !== null ? (
          <p className="mt-1 text-micro text-rejeitado">{fala.entregaErro}</p>
        ) : null}
      </div>
    </div>
  );
}

function Marca({ evento }: { evento: EventoNoSuporte }) {
  const hora = horaDe(evento.em);
  switch (evento.tipo) {
    case 'excecao':
      return (
        <Nota icone={Atencao} hora={hora}>
          {evento.resumo === '' ? rotuloDoTipo(evento.tipoDaExcecao) : evento.resumo}
          {evento.estado === 'aberta'
            ? ' — na Supervisão'
            : evento.estado === 'resolvida'
              ? ' — resolvido'
              : ' — dispensado'}
        </Nota>
      );
    case 'assumida':
      return (
        <Nota icone={Pessoa} hora={hora}>
          {evento.quem} assumiu a conversa, e o agente parou de responder. Motivo: {evento.motivo}
        </Nota>
      );
    case 'devolvida':
      return (
        <Nota icone={Automatico} hora={hora}>
          {evento.peloPrazo
            ? 'A conversa voltou ao agente: passaram as 24 horas do atendimento.'
            : 'A conversa voltou ao agente.'}
        </Nota>
      );
    case 'bloqueado':
      return (
        <Nota icone={Interromper} hora={hora}>
          Número bloqueado. Motivo: {evento.motivo}
        </Nota>
      );
  }
}

/** A marca no meio da conversa: centralizada, pequena, com ícone **e** texto. */
function Nota({
  icone,
  hora,
  children,
}: {
  icone: LucideIcon;
  hora: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex justify-center">
      <p className="inline-flex max-w-[60ch] items-start gap-1.5 rounded-container border border-line bg-paper px-3 py-1.5 text-micro text-ink">
        <Icone de={icone} tamanho="inline" className="mt-0.5 shrink-0 text-muted" />
        <span>
          {children} <span className="text-muted tabular-nums">· {hora}</span>
        </span>
      </p>
    </div>
  );
}

// ---------------------------------------------------------------------------

/**
 * Responder como equipe.
 *
 * **A janela de 24 horas é dita antes, não depois**, como na conversa da
 * conta: a Meta só entrega texto livre até 24 horas da última mensagem da
 * pessoa, e deixar escrever para falhar no envio seria deixar o operador
 * achar que falou.
 *
 * Enter manda e Shift+Enter quebra a linha — o atalho do WhatsApp Web, que é
 * o que a mão de quem atende já sabe.
 */
function Resposta({ conversa }: { conversa: ConversaAbertaNoSuporte }) {
  const avisar = useAvisos();
  const [texto, setTexto] = useState('');
  const [mandando, setMandando] = useState(false);

  // Trocar de conversa leva o rascunho junto, não: a frase para a Camilla
  // não deve aparecer escrita na conversa do Marcos.
  useEffect(() => {
    setTexto('');
  }, [conversa.contatoId]);

  if (conversa.bloqueio !== undefined) {
    return (
      <div className="border-t border-line px-4 py-3 text-apoio text-muted amplo:px-6">
        Número bloqueado: não dá para mandar mensagem. Desbloqueie para falar com ele.
      </div>
    );
  }

  const janelaAberta =
    conversa.janelaAbertaAte !== undefined &&
    new Date(conversa.janelaAbertaAte).getTime() > Date.now();

  async function mandar() {
    if (texto.trim() === '' || mandando || !janelaAberta) return;
    setMandando(true);
    try {
      const resultado = await mandarNoSuporte({ contatoId: conversa.contatoId, texto });
      if (resultado.tipo === 'enviado') {
        setTexto('');
        return;
      }
      avisar({
        tom: 'atencao',
        mensagem: 'Não foi',
        detalhe:
          resultado.tipo === 'recusada'
            ? resultado.porque
            : (MOTIVO_DA_FALHA[resultado.tipo] ?? 'Tente de novo em instantes.'),
      });
    } finally {
      setMandando(false);
    }
  }

  return (
    <div className="flex flex-col gap-2 border-t border-line px-4 py-3 amplo:px-6">
      {janelaAberta ? null : (
        <Alerta tom="atencao">
          <strong>A janela de 24 horas está fechada.</strong>{' '}
          {conversa.janelaAbertaAte === undefined
            ? 'Esta pessoa nunca escreveu para o agente, então o WhatsApp não aceita mensagem nossa.'
            : 'A Meta só entrega mensagem escrita por nós até 24 horas depois da última mensagem da pessoa.'}{' '}
          Para falar agora, ela precisa escrever primeiro.
        </Alerta>
      )}
      <div className="flex items-end gap-3">
        <div className="min-w-0 flex-1">
          <AreaDeTexto
            rotulo="Responder como equipe"
            rotuloOculto
            // Sem isto o leitor de tela anuncia "Responder como equipe
            // (opcional)" — e mandar sem texto é a única coisa que não se faz.
            required
            rows={2}
            value={texto}
            disabled={!janelaAberta}
            onChange={(evento) => {
              setTexto(evento.target.value);
            }}
            onKeyDown={(evento) => {
              if (evento.key === 'Enter' && !evento.shiftKey && !evento.nativeEvent.isComposing) {
                evento.preventDefault();
                void mandar();
              }
            }}
            placeholder="Aqui é a Ana, da Marketize. Já vi o que aconteceu e…"
          />
        </div>
        <Botao
          variante="primaria"
          carregando={mandando}
          disabled={!janelaAberta || texto.trim() === ''}
          onClick={() => void mandar()}
        >
          Mandar
        </Botao>
      </div>
      <p className="text-micro text-muted">
        Enter manda; Shift+Enter quebra a linha. Diga que é a equipe falando.{' '}
        {conversa.atendimento !== undefined
          ? 'O agente está calado enquanto a conversa estiver com a equipe.'
          : conversa.silenciadoAte !== undefined
            ? 'O agente está calado com este número por suspeita de robô.'
            : 'O agente continua respondendo — para ele parar, assuma a conversa.'}
      </p>
    </div>
  );
}
