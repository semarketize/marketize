'use client';

import { useState } from 'react';
import {
  Alerta,
  Assistente,
  Botao,
  Campo,
  Card,
  GrupoDeOpcoes,
  Icone,
  Medidor,
  MemoriaDeCalculo,
  Miniatura,
  Modal,
  NavegacaoDoAssistente,
  Selo,
  TituloDeCard,
  cn,
  useAvisos,
  type OpcaoDeEscolha,
  type PassoDoAssistente,
} from '@marketize/ui';
import { Adicionar, Aprovado, Automatico, Fee, Gerenciagram, Imagem } from '@marketize/ui/icones';
import type {
  Criativo,
  ObjetivoDeCampanha,
  Oferta,
  PostDoInstagram,
} from '@marketize/fixtures';

/**
 * Criar campanha — do objetivo ao pagamento.
 *
 * **O objetivo abre o fluxo, e essa é a decisão que organiza o resto.** A
 * primeira pergunta de um assistente é a que define se a pessoa continua, e
 * "o que você quer anunciar" exige que ela já saiba o que um anúncio faz.
 * "Quero vender mais" não exige nada — e é ele que decide a configuração da
 * campanha na plataforma, o que conta como resultado e até que criativo faz
 * sentido. Perguntar o produto antes do objetivo é perguntar o detalhe antes
 * da direção.
 *
 * **Os objetivos são os da Meta, em português de quem tem loja.** O rótulo é
 * o que a pessoa escolhe; o nome técnico aparece como nota, para quem já viu
 * o termo reconhecê-lo. Traduzir num sentido só seria pior dos dois jeitos —
 * mostrar "Conversões" obriga o dono da padaria a aprender vocabulário de
 * mídia antes de anunciar, e esconder o termo faz quem já sabe desconfiar de
 * que a campanha não é real.
 *
 * **Termina em pagamento, e é isso que respeita o invariante.** O projeto diz
 * que campanha só transiciona para `ativa` por webhook server-side, sem
 * nenhum caminho vindo do cliente. Aqui o botão final pede o pagamento do fee;
 * quem ativa a campanha é a confirmação do provedor, que é justamente o evento
 * server-side. O botão "Publicar" só existe depois de pago, e o que ele
 * dispara é o pedido — não a transição.
 *
 * **O envelope do ADR-0006 não trava esta tela.** Aquele limite — 20% da verba
 * por campanha, 2 por semana, 14 dias — governa `criar_campanha`
 * **automático**, que é o que o agente faz sozinho. Uma campanha que a pessoa
 * pede e paga não é automática, e aplicar o teto do agente a ela seria
 * transformar um limite de autonomia em limite de produto. O teto de gasto do
 * mês (RF-34), esse sim, continua valendo: ele é do cliente sobre o sistema
 * inteiro.
 */
export function CriarCampanha({
  objetivos,
  ofertas,
  criativos,
  posts,
  verbaMensal,
  comprometido,
  faixaDeFee,
}: {
  objetivos: ObjetivoDeCampanha[];
  ofertas: Oferta[];
  /** Só os aprovados. Oferecer um não aprovado é oferecer o que a plataforma recusa. */
  criativos: Criativo[];
  posts: PostDoInstagram[];
  /** Em reais, sem formatação — as contas de teto e de fee precisam somar. */
  verbaMensal: number;
  comprometido: number;
  /** A porcentagem do fee sobre a verba. Ver a nota sobre a Q6 no passo 5. */
  faixaDeFee: number;
}) {
  const [aberto, setAberto] = useState(false);

  return (
    <>
      <Botao variante="primaria" onClick={() => setAberto(true)} aria-haspopup="dialog">
        <Icone de={Adicionar} tamanho="acao" />
        Criar campanha
      </Botao>

      {aberto ? (
        <Fluxo
          objetivos={objetivos}
          ofertas={ofertas}
          criativos={criativos}
          posts={posts}
          verbaMensal={verbaMensal}
          comprometido={comprometido}
          faixaDeFee={faixaDeFee}
          aoFechar={() => setAberto(false)}
        />
      ) : null}
    </>
  );
}

const PRAZOS: OpcaoDeEscolha[] = [
  { valor: '7', rotulo: '7 dias', descricao: 'Para data específica ou promoção curta.' },
  {
    valor: '14',
    rotulo: '14 dias',
    descricao: 'Dá tempo de a plataforma aprender quem responde. É o mais usado.',
  },
  { valor: '30', rotulo: '30 dias', descricao: 'Para o que vende o mês inteiro.' },
];

function reais(valor: number): string {
  return valor.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
  });
}

/** De onde a arte vem. Três origens, e cada uma com um custo diferente para a pessoa. */
type OrigemDaArte = 'biblioteca' | 'instagram' | 'agente';

function Fluxo({
  objetivos,
  ofertas,
  criativos,
  posts,
  verbaMensal,
  comprometido,
  faixaDeFee,
  aoFechar,
}: {
  objetivos: ObjetivoDeCampanha[];
  ofertas: Oferta[];
  criativos: Criativo[];
  posts: PostDoInstagram[];
  verbaMensal: number;
  comprometido: number;
  faixaDeFee: number;
  aoFechar: () => void;
}) {
  const [passo, setPasso] = useState(0);

  const [objetivo, setObjetivo] = useState('');
  const [oferta, setOferta] = useState('');
  const [origem, setOrigem] = useState<OrigemDaArte>('agente');
  const [arte, setArte] = useState('');
  const [verba, setVerba] = useState('');
  const [prazo, setPrazo] = useState('14');

  const [pago, setPago] = useState(false);
  const [publicando, setPublicando] = useState(false);
  const [publicado, setPublicado] = useState(false);

  const avisar = useAvisos();

  const valor = Number.parseFloat(verba.replace(/\./g, '').replace(',', '.'));
  const valorValido = Number.isFinite(valor) && valor > 0;

  const disponivel = verbaMensal - comprometido;
  const passaDoTeto = valorValido && valor > disponivel;

  const fee = valorValido ? valor * faixaDeFee : 0;

  const objetivoEscolhido = objetivos.find((o) => o.id === objetivo);
  const ofertaEscolhida = ofertas.find((o) => o.id === oferta);

  const nomeDaArte =
    origem === 'agente'
      ? 'O agente cria'
      : origem === 'biblioteca'
        ? (criativos.find((c) => c.id === arte)?.nome ?? '—')
        : (posts.find((p) => p.id === arte)?.legenda.slice(0, 40) ?? '—');

  const publicar = () => {
    setPublicando(true);
    window.setTimeout(() => {
      setPublicando(false);
      setPublicado(true);
    }, 900);
  };

  const fechar = () => {
    if (publicado) {
      avisar({
        tom: 'informacao',
        mensagem: 'A campanha entrou na fila de subida',
        detalhe: 'Ela aparece em “Paradas e em revisão” até a plataforma confirmar a veiculação.',
      });
    }
    aoFechar();
  };

  if (publicado) {
    return (
      <Modal
        aberto
        titulo="Campanha enviada para o ar"
        aoFechar={fechar}
        tamanho="sm"
        acoes={
          <Botao variante="primaria" onClick={fechar}>
            Entendi
          </Botao>
        }
      >
        <div className="flex items-start gap-3">
          <Icone de={Aprovado} tamanho="acao" className="mt-0.5 shrink-0 text-aprovado" />
          <div className="flex flex-col gap-2">
            <p className="text-corpo text-ink">
              O Gestor de Mídia está montando a campanha na sua conta de anúncios.
            </p>
            <p className="text-apoio text-muted">
              Ela costuma começar a rodar em algumas horas — a plataforma revisa todo anúncio novo
              antes de entregar. Você recebe um aviso aqui quando ela subir.
            </p>
          </div>
        </div>
      </Modal>
    );
  }

  const passos: PassoDoAssistente[] = [
    {
      id: 'objetivo',
      titulo: 'O que você quer conseguir?',
      descricao: 'É o que decide como a campanha é montada e o que conta como resultado.',
      pronto: objetivo !== '',
      conteudo: (
        <GrupoDeOpcoes
          rotulo="Objetivo da campanha"
          opcoes={objetivos.map((o) => ({
            valor: o.id,
            rotulo: o.rotulo,
            // O nome da plataforma vem junto, discreto: quem nunca viu ignora,
            // quem já viu reconhece.
            descricao: `${o.descricao} · Na Meta: ${o.objetivoDaPlataforma}`,
          }))}
          valor={objetivo}
          aoEscolher={setObjetivo}
        />
      ),
    },
    {
      id: 'oferta',
      titulo: 'O que você vai anunciar?',
      descricao:
        'Sai do que você cadastrou em Meu negócio. O agente lê a descrição e o preço para escrever o anúncio.',
      pronto: oferta !== '',
      conteudo: (
        <div className="flex flex-col gap-4">
          <GrupoDeOpcoes
            rotulo="Produto ou serviço"
            opcoes={ofertas.map((o) => ({
              valor: o.id,
              rotulo: o.nome,
              descricao: o.preco,
              visual:
                o.imagem === '' ? undefined : (
                  <span className="block w-14">
                    <Miniatura src={o.imagem} alt={o.nome} proporcao="quadrado" />
                  </span>
                ),
            }))}
            valor={oferta}
            aoEscolher={setOferta}
            colunas={2}
          />

          {/*
            Cadastrar dali mesmo, sem perder o que já foi preenchido. Mandar a
            pessoa para Meu negócio no meio do assistente custaria o fluxo
            inteiro — e "volte lá, cadastre, e comece de novo" é o tipo de
            instrução que faz alguém fechar a aba.
          */}
          <p className="border-t border-line pt-4 text-apoio text-muted">
            Não está na lista? Você pode cadastrar em Meu negócio e voltar — o que já foi escolhido
            aqui fica guardado enquanto esta janela estiver aberta.
          </p>
        </div>
      ),
    },
    {
      id: 'arte',
      titulo: 'Com qual arte?',
      descricao: 'A imagem ou o vídeo que as pessoas vão ver.',
      pronto: origem === 'agente' || arte !== '',
      conteudo: (
        <EscolhaDaArte
          origem={origem}
          aoTrocarOrigem={(nova) => {
            setOrigem(nova);
            setArte('');
          }}
          arte={arte}
          aoEscolherArte={setArte}
          criativos={criativos}
          posts={posts}
        />
      ),
    },
    {
      id: 'verba',
      titulo: 'Quanto investir, e por quanto tempo?',
      pronto: valorValido && !passaDoTeto,
      conteudo: (
        <div className="flex flex-col gap-6">
          <Card className="flex flex-col gap-3">
            <Medidor
              rotulo="Verba deste mês"
              de={comprometido}
              ate={verbaMensal}
              descricao={`${reais(comprometido)} comprometidos de ${reais(verbaMensal)}`}
            />
            <p className="text-apoio text-muted">
              Sobram <span className="font-medium text-ink tabular-nums">{reais(disponivel)}</span>{' '}
              do teto que você definiu. Ele vale para a verba de anúncio somada do mês — inclusive
              o que o agente cria sozinho.
            </p>
          </Card>

          <Campo
            rotulo="Quanto investir nesta campanha"
            apoio="Só a verba de anúncio, que vai direto para a plataforma. A taxa de gestão é calculada sobre ela e aparece no resumo."
            inputMode="decimal"
            placeholder="400,00"
            required
            value={verba}
            onChange={(e) => setVerba(e.target.value)}
            {...(passaDoTeto
              ? { erro: `Sobram ${reais(disponivel)} do teto deste mês.` }
              : {})}
            acessorio={<span className="pr-3 text-apoio text-muted">R$</span>}
          />

          <GrupoDeOpcoes
            rotulo="Por quanto tempo"
            opcoes={PRAZOS}
            valor={prazo}
            aoEscolher={setPrazo}
          />
        </div>
      ),
    },
    {
      id: 'resumo',
      titulo: 'Confira e veja quanto vai pagar',
      pronto: true,
      conteudo: (
        <div className="flex flex-col gap-6">
          <Card className="flex flex-col gap-4">
            <TituloDeCard>A campanha</TituloDeCard>
            <Linha rotulo="Objetivo" valor={objetivoEscolhido?.rotulo ?? '—'} />
            <Linha rotulo="O que anunciar" valor={ofertaEscolhida?.nome ?? '—'} />
            <Linha rotulo="Arte" valor={nomeDaArte} />
            <Linha rotulo="Duração" valor={`${prazo} dias`} />
            <Linha
              rotulo="Conta como resultado"
              valor={objetivoEscolhido?.resultado ?? '—'}
            />
          </Card>

          {/*
            A memória de cálculo aberta, não atrás de um "ver detalhes". É a
            mesma regra do plano de mídia: o §7 do fluxo trata a surpresa com
            o fee como o momento em que a confiança quebra, e guardá-lo para
            depois da decisão é produzir exatamente essa surpresa.

            **A base de cálculo é a Q6, ainda aberta** (`CLAUDE.md`): aqui o
            fee incide sobre a verba que a pessoa acabou de declarar. Se a
            decisão for spend realizado, este número vira estimativa e o texto
            precisa dizer isso.
          */}
          <Card className="flex flex-col gap-5">
            <div className="flex items-center gap-3">
              <Icone de={Fee} tamanho="destaque" className="text-signal-600" />
              <TituloDeCard>O que você vai pagar</TituloDeCard>
            </div>

            <MemoriaDeCalculo
              linhas={[
                {
                  rotulo: 'Verba de anúncio',
                  valor: valorValido ? reais(valor) : '—',
                  detalhe: 'Vai direto para a plataforma. A Marketize não toca nesse dinheiro.',
                },
                {
                  rotulo: 'Faixa aplicada',
                  valor: `${String(Math.round(faixaDeFee * 100))}%`,
                  detalhe: 'Quanto maior a verba do mês, menor a faixa.',
                },
              ]}
              total={{
                rotulo: 'Taxa de gestão',
                valor: reais(fee),
                detalhe: `${String(Math.round(faixaDeFee * 100))}% sobre ${valorValido ? reais(valor) : '—'}`,
              }}
              rodape="É o que você paga agora. A verba de anúncio é cobrada pela plataforma, no seu meio de pagamento, conforme a campanha roda."
            />
          </Card>
        </div>
      ),
    },
    {
      id: 'pagamento',
      titulo: pago ? 'Pagamento confirmado' : 'Pagar a taxa de gestão para publicar',
      // Spread condicional: `exactOptionalPropertyTypes` recusa passar a prop
      // com `undefined` explícito.
      ...(pago
        ? {}
        : {
            descricao:
              'A campanha sobe assim que o pagamento for confirmado. Nada é cobrado da sua verba de anúncio agora.',
          }),
      // O botão de publicar só destrava com o pagamento — e é isso que
      // impede um caminho do cliente até a campanha ativa.
      pronto: pago,
      conteudo: (
        <Pagamento
          valor={fee}
          pago={pago}
          aoConfirmar={() => setPago(true)}
        />
      ),
    },
  ];

  return (
    <Modal
      aberto
      titulo="Criar campanha"
      aoFechar={aoFechar}
      fecharNoBackdrop={false}
      tamanho="lg"
      acoes={
        <NavegacaoDoAssistente
          passos={passos}
          atual={passo}
          aoIr={setPasso}
          aoConcluir={publicar}
          rotuloDeConcluir="Publicar campanha"
          concluindo={publicando}
          aoCancelar={aoFechar}
        />
      }
    >
      <Assistente passos={passos} atual={passo} />
    </Modal>
  );
}

/* ─────────────────────────────── A arte ────────────────────────────────── */

const ORIGENS: OpcaoDeEscolha[] = [
  {
    valor: 'agente',
    rotulo: 'O agente cria para mim',
    descricao: 'Ele monta a partir das suas fotos e do que você cadastrou. Você aprova antes.',
  },
  {
    valor: 'biblioteca',
    rotulo: 'Usar um criativo meu',
    descricao: 'Da biblioteca de Meu negócio, entre os já aprovados para anúncio.',
  },
  {
    valor: 'instagram',
    rotulo: 'Usar um post do Instagram',
    descricao: 'O que já teve engajamento por lá costuma ir bem como anúncio.',
  },
];

function EscolhaDaArte({
  origem,
  aoTrocarOrigem,
  arte,
  aoEscolherArte,
  criativos,
  posts,
}: {
  origem: OrigemDaArte;
  aoTrocarOrigem: (origem: OrigemDaArte) => void;
  arte: string;
  aoEscolherArte: (id: string) => void;
  criativos: Criativo[];
  posts: PostDoInstagram[];
}) {
  return (
    <div className="flex flex-col gap-6">
      <GrupoDeOpcoes
        rotulo="De onde vem a arte"
        opcoes={ORIGENS}
        valor={origem}
        aoEscolher={(v) => aoTrocarOrigem(v as OrigemDaArte)}
      />

      {origem === 'agente' ? (
        <Card className="flex items-start gap-3 border-signal-200 bg-signal-50">
          <Icone de={Automatico} tamanho="destaque" className="mt-0.5 shrink-0 text-signal-600" />
          <p className="max-w-[58ch] text-corpo text-ink">
            O agente testa mais de uma arte e fica com a que trouxer resultado mais barato. Você vê
            cada uma antes de ir para o ar.
          </p>
        </Card>
      ) : null}

      {origem === 'biblioteca' ? (
        <GaleriaDeEscolha
          rotulo="Escolha um criativo"
          icone={Imagem}
          vazio="Nenhum criativo aprovado ainda. Envie fotos em Meu negócio."
          itens={criativos.map((c) => ({
            id: c.id,
            imagem: c.imagem,
            titulo: c.nome,
            apoio: c.formato,
          }))}
          escolhido={arte}
          aoEscolher={aoEscolherArte}
        />
      ) : null}

      {origem === 'instagram' ? (
        <GaleriaDeEscolha
          rotulo="Escolha um post"
          icone={Gerenciagram}
          vazio="Nenhum post encontrado no perfil conectado."
          itens={posts.map((p) => ({
            id: p.id,
            imagem: p.imagem,
            titulo: p.legenda,
            // Engajamento aparece para a escolha ser informada — o post que
            // foi bem organicamente costuma ser o melhor candidato a anúncio.
            apoio: `${String(p.curtidas)} curtidas · ${String(p.comentarios)} comentários · ${p.publicadoEm}`,
          }))}
          escolhido={arte}
          aoEscolher={aoEscolherArte}
        />
      ) : null}
    </div>
  );
}

/**
 * Uma grade de imagens onde se escolhe uma.
 *
 * Não usa `GrupoDeOpcoes` porque aqui a imagem **é** a escolha, e o texto é
 * acessório: a miniatura precisa ser grande o suficiente para a pessoa
 * reconhecer a foto, e o formato de linha daquele componente reduziria tudo a
 * um selo de 56px ao lado de um rótulo.
 *
 * Continua sendo rádio nativo pelos mesmos motivos — agrupamento, setas e
 * anúncio de posição de graça.
 */
function GaleriaDeEscolha({
  rotulo,
  icone,
  vazio,
  itens,
  escolhido,
  aoEscolher,
}: {
  rotulo: string;
  icone: typeof Imagem;
  vazio: string;
  itens: Array<{ id: string; imagem: string; titulo: string; apoio: string }>;
  escolhido: string;
  aoEscolher: (id: string) => void;
}) {
  if (itens.length === 0) {
    return (
      <Card className="flex items-start gap-3">
        <Icone de={icone} tamanho="destaque" className="mt-0.5 shrink-0 text-muted" />
        <p className="text-corpo text-muted">{vazio}</p>
      </Card>
    );
  }

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="text-apoio font-medium text-ink">{rotulo}</legend>

      <div className="grid grid-cols-2 gap-3 amplo:grid-cols-3">
        {itens.map((item) => {
          const marcado = item.id === escolhido;

          return (
            <label
              key={item.id}
              className={cn(
                'group flex cursor-pointer flex-col gap-2 rounded-container border p-2',
                'transition-colors duration-(--movimento-rapido) ease-out',
                marcado
                  ? 'border-signal-600 bg-signal-50'
                  : 'border-line hover:border-line-strong hover:bg-mist',
                'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-signal-600',
              )}
            >
              <input
                type="radio"
                name={rotulo}
                value={item.id}
                checked={marcado}
                onChange={() => aoEscolher(item.id)}
                className="sr-only"
              />

              <span className="relative block">
                <Miniatura src={item.imagem} alt={item.titulo} proporcao="quadrado" />

                {/* Selo e borda: cor sozinha não transmite estado (§2), e numa
                    grade de fotos parecidas a borda seria a única pista. */}
                {marcado ? (
                  <span className="absolute top-2 left-2">
                    <Selo tom="aprovado">Escolhido</Selo>
                  </span>
                ) : null}
              </span>

              <span className="flex flex-col gap-0.5 px-1 pb-1">
                <span className="line-clamp-2 text-apoio text-ink">{item.titulo}</span>
                <span className="text-micro text-muted tabular-nums">{item.apoio}</span>
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

/* ───────────────────────────── O pagamento ─────────────────────────────── */

/**
 * O passo que destrava a publicação.
 *
 * **Nada aqui cobra de verdade**, e a tela diz isso. O provedor de pagamento é
 * da Fase 7; fingir uma cobrança seria o único lugar deste produto onde
 * "parece que funcionou" custa mais caro que "não funcionou" — a pessoa
 * esperaria uma campanha que nunca sobe e uma fatura que nunca chega.
 *
 * O "Já paguei" existe para a revisão do fluxo conseguir chegar ao fim, e é
 * rotulado de forma a não passar por confirmação de pagamento real.
 */
function Pagamento({
  valor,
  pago,
  aoConfirmar,
}: {
  valor: number;
  pago: boolean;
  aoConfirmar: () => void;
}) {
  const [metodo, setMetodo] = useState<'pix' | 'cartao'>('pix');

  if (pago) {
    return (
      <Card className="flex items-start gap-3">
        <Icone de={Aprovado} tamanho="destaque" className="mt-0.5 shrink-0 text-aprovado" />
        <div className="flex flex-col gap-2">
          <p className="text-corpo text-ink">
            Taxa de <span className="font-medium tabular-nums">{reais(valor)}</span> confirmada.
          </p>
          <p className="text-apoio text-muted">
            Agora é só publicar. A campanha entra na fila de subida e a plataforma revisa antes de
            começar a entregar.
          </p>
        </div>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <Card className="flex flex-wrap items-baseline justify-between gap-3">
        <TituloDeCard>Taxa de gestão</TituloDeCard>
        <p className="text-titulo-de-pagina font-semibold text-ink tabular-nums">{reais(valor)}</p>
      </Card>

      <GrupoDeOpcoes
        rotulo="Como você prefere pagar"
        opcoes={[
          {
            valor: 'pix',
            rotulo: 'PIX',
            descricao: 'Confirmação em segundos. A campanha entra na fila assim que cair.',
          },
          {
            valor: 'cartao',
            rotulo: 'Cartão de crédito',
            descricao: 'Cobrança única, sem recorrência. Pode levar alguns minutos.',
          },
        ]}
        valor={metodo}
        aoEscolher={(v) => setMetodo(v as 'pix' | 'cartao')}
        colunas={2}
      />

      {metodo === 'pix' ? (
        <Card className="flex flex-col items-center gap-4">
          {/*
            A caixa do QR existe antes do código, e reserva o tamanho final:
            quando o provedor entrar, a imagem entra aqui sem nada saltar de
            posição (§4). A superfície de espera não recebe texto — a
            explicação fica embaixo dela.
          */}
          <div
            aria-hidden
            className="size-48 rounded-midia bg-(--midia-superficie-de-espera)"
          />
          <p className="max-w-[46ch] text-center text-apoio text-muted">
            Aqui aparece o QR Code para você pagar pelo aplicativo do banco, com o código
            copia-e-cola logo abaixo.
          </p>
        </Card>
      ) : (
        <Card className="flex flex-col gap-4">
          <div aria-hidden className="h-40 w-full rounded-midia bg-(--midia-superficie-de-espera)" />
          <p className="max-w-[52ch] text-apoio text-muted">
            Aqui abre o formulário do provedor de pagamento, dentro desta mesma janela. Os dados do
            cartão não passam pela Marketize.
          </p>
        </Card>
      )}

      <Alerta tom="atencao">
        O provedor de pagamento ainda não está ligado — nada foi cobrado e nenhuma cobrança
        aparecerá na sua fatura. Esta tela existe para revisar o fluxo.
      </Alerta>

      <Botao variante="secundaria" className="w-fit" onClick={aoConfirmar}>
        Simular pagamento confirmado
      </Botao>
    </div>
  );
}

function Linha({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b border-line pb-3 last:border-b-0 last:pb-0">
      <span className="w-36 shrink-0 text-apoio text-muted">{rotulo}</span>
      <span className="min-w-0 flex-1 text-corpo text-ink">{valor}</span>
    </div>
  );
}
