'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import {
  AreaDeTexto,
  Botao,
  Campo,
  EnvioDeArquivo,
  Icone,
  Modal,
  Seletor,
  aparenciaDeBotao,
  type ArquivoEscolhido,
  type VarianteDeBotao,
} from '@marketize/ui';
import { Adicionar, Aprovado } from '@marketize/ui/icones';
import { EloDeAjuda } from './PedirAjuda';

/**
 * "Criar novo" — a porta de entrada do trabalho, a partir de Início.
 *
 * **O que mudou e por quê.** O botão desta posição levava a `/solicitacoes`.
 * Solicitação é um pedido avulso: troca esta foto, pausa aquela campanha. O
 * que o dono de negócio tem na cabeça quando chega aqui raramente é avulso —
 * é "Dia das Mães", "reabertura", "promoção de quarta". Isso rende criativo,
 * anúncio e post ao mesmo tempo, e é exatamente o que `Projeto` nomeia.
 * Começar pelo projeto é começar pela unidade que a pessoa já pensa.
 *
 * **Camada e não rota**, pelo critério do ADR-0007: criar é rápido e devolve a
 * pessoa ao painel. Já o projeto criado tem rota própria — ele é longo,
 * linkável e precisa sobreviver a um refresh. A assimetria é deliberada: a
 * criação é camada, o resultado é endereço.
 *
 * Sem backend, "criar" é o efeito local que o plano fixou: a tela confirma
 * nomeando o que foi criado e oferece o caminho para a biblioteca. Nada aqui
 * inventa persistência — no dia em que a origem for real, só o `enviar` muda.
 */
export function CriarProjeto({
  rotulo = 'Criar novo',
  variante = 'primaria',
  /** Esconde o "+" quando o rótulo já diz que cria — "Criar o primeiro projeto". */
  comIcone = true,
}: {
  rotulo?: string;
  variante?: VarianteDeBotao;
  comIcone?: boolean;
} = {}) {
  const [aberto, setAberto] = useState(false);

  return (
    <>
      <Botao variante={variante} onClick={() => setAberto(true)} aria-haspopup="dialog">
        {comIcone ? <Icone de={Adicionar} tamanho="acao" /> : null}
        {rotulo}
      </Botao>

      {/* Montado sob condição: o conteúdo é formulário, e o `Modal` mantém
          filhos montados enquanto fechado. Sem isto, o rascunho descartado
          numa abertura reapareceria na seguinte. */}
      {aberto ? <ModalDeProjeto aoFechar={() => setAberto(false)} /> : null}
    </>
  );
}

/**
 * Quando o trabalho precisa estar pronto.
 *
 * Presets e não calendário: o §3 limita o que se decide de relance, e a
 * pergunta real do dono de negócio é "é para já ou dá tempo?", não "que dia
 * exatamente". "Tem data marcada" abre o campo de data para o caso em que a
 * data **é** o motivo do projeto — Dia das Mães sem data é outro projeto.
 */
const PRAZOS = [
  { valor: 'sem_pressa', rotulo: 'Sem prazo — quando der' },
  { valor: 'semana', rotulo: 'Nesta semana' },
  { valor: 'mes', rotulo: 'Neste mês' },
  { valor: 'data', rotulo: 'Tem data marcada' },
];

function ModalDeProjeto({ aoFechar }: { aoFechar: () => void }) {
  const [nome, setNome] = useState('');
  const [objetivo, setObjetivo] = useState('');
  const [prazo, setPrazo] = useState('sem_pressa');
  const [data, setData] = useState('');
  const [referencias, setReferencias] = useState<ArquivoEscolhido[]>([]);
  const [criando, setCriando] = useState(false);
  const [criado, setCriado] = useState(false);
  const campoDoNome = useRef<HTMLInputElement>(null);

  const criar = () => {
    setCriando(true);
    window.setTimeout(() => {
      setCriando(false);
      setCriado(true);
    }, 600);
  };

  if (criado) {
    return (
      <Modal
        aberto
        titulo={`“${nome.trim()}” foi criado`}
        aoFechar={aoFechar}
        tamanho="sm"
        acoes={
          <>
            {/*
              Link com aparência de botão, não botão dentro de link: navegar é
              `<a>` (§1.9), e `aparenciaDeBotao` existe exatamente para o caso
              em que o destino é um endereço e o peso visual é de ação.
            */}
            <Link
              href="/projetos"
              className={aparenciaDeBotao({ variante: 'primaria' })}
              onClick={aoFechar}
            >
              Ver na biblioteca
            </Link>
            <Botao variante="fantasma" onClick={aoFechar}>
              Fechar
            </Botao>
          </>
        }
      >
        <div className="flex items-start gap-3">
          <Icone de={Aprovado} tamanho="acao" className="mt-0.5 shrink-0 text-aprovado" />
          <div className="flex flex-col gap-2">
            <p className="text-corpo text-ink">
              O Estrategista já recebeu o pedido e vai montar a proposta do que fazer.
            </p>
            <p className="text-apoio text-muted">
              Você aprova cada peça antes de qualquer coisa ir para o ar. O projeto aparece na
              biblioteca com tudo que sair dele junto.
            </p>
          </div>
        </div>
      </Modal>
    );
  }

  return (
    <Modal
      aberto
      titulo="Criar um projeto"
      descricao="Um projeto reúne tudo que sai de uma mesma ideia — as artes, os anúncios e os posts."
      aoFechar={aoFechar}
      fecharNoBackdrop={false}
      focoInicial={campoDoNome}
      acoes={
        <>
          <Botao
            variante="primaria"
            carregando={criando}
            onClick={criar}
            disabled={nome.trim() === '' || objetivo.trim() === ''}
          >
            Criar projeto
          </Botao>
          <Botao variante="fantasma" onClick={aoFechar}>
            Cancelar
          </Botao>
        </>
      }
    >
      <div className="flex flex-col gap-6">
        <Campo
          ref={campoDoNome}
          rotulo="Nome do projeto"
          apoio="Um nome curto, do jeito que você chama isso na sua cabeça."
          placeholder="Dia das Mães"
          required
          value={nome}
          onChange={(e) => setNome(e.target.value)}
        />

        <AreaDeTexto
          rotulo="O que você quer conseguir"
          apoio="É o que os agentes leem antes de propor qualquer coisa. Quanto mais concreto, menos ida e volta."
          placeholder="Vender mais bolo por encomenda na semana do Dia das Mães. No ano passado a gente vendeu 40 e queria passar disso."
          required
          rows={4}
          limite={600}
          escrito={objetivo.length}
          value={objetivo}
          onChange={(e) => setObjetivo(e.target.value)}
        />

        <Seletor
          rotulo="Quando precisa estar pronto"
          opcoes={PRAZOS}
          value={prazo}
          onChange={(e) => setPrazo(e.target.value)}
        />

        {prazo === 'data' ? (
          <Campo
            rotulo="Data"
            type="date"
            required
            value={data}
            onChange={(e) => setData(e.target.value)}
          />
        ) : null}

        <EnvioDeArquivo
          rotulo="Referências"
          apoio="Foto do produto, arte de outro ano, print de algo que você gostou. Serve de ponto de partida."
          arquivos={referencias}
          aoEscolher={(arquivos) =>
            setReferencias((atuais) => [
              ...atuais,
              ...arquivos.map((arquivo, indice): ArquivoEscolhido => {
                const base = { id: `${arquivo.name}-${String(atuais.length + indice)}`, arquivo };
                return arquivo.type.startsWith('image/')
                  ? { ...base, previa: URL.createObjectURL(arquivo) }
                  : base;
              }),
            ])
          }
          aoRemover={(id) => setReferencias((atuais) => atuais.filter((a) => a.id !== id))}
        />

        {/*
          Fecha este modal e abre o de ajuda, em vez de navegar: a rota de
          solicitação deixou de existir, e trocar de camada é o movimento
          certo — a pessoa errou de porta, não de tela.
        */}
        <p className="border-t border-line pt-5 text-apoio text-muted">
          Precisa de uma mudança pontual em algo que já está no ar?{' '}
          <EloDeAjuda antes={aoFechar} sobre="Veio de “Criar um projeto”">
            Abra uma solicitação
          </EloDeAjuda>{' '}
          — é mais rápido que criar um projeto.
        </p>
      </div>
    </Modal>
  );
}
