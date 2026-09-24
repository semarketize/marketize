'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Acordeao,
  AreaDeTexto,
  Botao,
  Campo,
  Medidor,
  Seletor,
  elo,
  type PassoDoAcordeao,
} from '@marketize/ui';

/**
 * As oito respostas em três blocos temáticos — ADR-0007 §2 (3-3-2).
 *
 * **Esta é a tela de revisão, não a de entrada.** Quem responde pela primeira
 * vez vai para `/bem-vindo`, que faz uma pergunta por tela. O acordeão em
 * blocos seria fricção ali e é exatamente o certo aqui: quem vem corrigir o
 * endereço quer abrir um bloco, mudar uma linha e sair — e três painéis
 * fechados mostram de relance onde cada coisa está.
 *
 * O medidor começa em 1/4 por decisão do ADR: progresso concedido na largada,
 * porque uma barra que nasce vazia parece um trabalho que nem começou.
 *
 * Autosave ao avançar de bloco, não ao sair do campo: salvar a cada tecla
 * produziria dezenas de versões do contexto e nenhuma delas coerente. O aviso
 * abaixo do medidor diz isso em uma linha, porque "posso parar no meio?" é a
 * pergunta que faz a pessoa não começar.
 */
const SEGMENTOS = [
  { valor: '', rotulo: 'Escolha um' },
  { valor: 'alimentacao', rotulo: 'Alimentação — padaria, restaurante, lanchonete' },
  { valor: 'saude', rotulo: 'Saúde — clínica, consultório, laboratório' },
  { valor: 'beleza', rotulo: 'Beleza — salão, barbearia, estética' },
  { valor: 'varejo', rotulo: 'Loja física' },
  { valor: 'servicos', rotulo: 'Serviços — oficina, pet shop, academia' },
];

const RAIOS = [
  { valor: '3', rotulo: 'Até 3 km — quem vem a pé ou mora perto' },
  { valor: '5', rotulo: 'Até 5 km — o bairro e os vizinhos' },
  { valor: '10', rotulo: 'Até 10 km — a região' },
  { valor: 'cidade', rotulo: 'A cidade inteira' },
];

export function Questionario() {
  const [bloco, setBloco] = useState(1);
  const [enviando, setEnviando] = useState(false);
  const router = useRouter();

  /**
   * O botão final era `disabled` fixo — a pessoa preenchia os três blocos e
   * chegava num controle morto, sem nada explicando por quê. Desabilitado
   * permanente é o pior estado possível: ele parece um bloqueio que a pessoa
   * causou e não sabe desfazer.
   *
   * Agora ele leva ao plano com a geração em curso, que é exatamente o que
   * acontece depois do envio: o Estrategista começa a escrever e a pessoa
   * acompanha. Sem backend, o que muda é só a origem do texto.
   */
  const enviar = () => {
    setEnviando(true);
    window.setTimeout(() => {
      router.push('/plano/estrategico?geracao=gerando');
    }, 600);
  };
  const [objetivo, setObjetivo] = useState('');

  const passos: PassoDoAcordeao[] = [
    {
      id: 'negocio',
      titulo: 'Sobre o negócio',
      concluido: bloco > 1,
      conteudo: (
        <div className="flex flex-col gap-5">
          <Campo rotulo="Nome do negócio" required defaultValue="Padaria Souza" />
          <Seletor rotulo="O que você faz" opcoes={SEGMENTOS} required defaultValue="alimentacao" />
          <Campo
            rotulo="Endereço"
            apoio="Serve para definir até onde o anúncio aparece. Não vai para o anúncio."
            required
            defaultValue="Rua Pernambuco, 1200 — Savassi, Belo Horizonte"
          />
          <div>
            <Botao variante="primaria" onClick={() => setBloco(2)}>
              Salvar e continuar
            </Botao>
          </div>
        </div>
      ),
    },
    {
      id: 'clientes',
      titulo: 'Quem são seus clientes',
      concluido: bloco > 2,
      conteudo: (
        <div className="flex flex-col gap-5">
          <Seletor
            rotulo="Até onde vale a pena aparecer"
            apoio="Pagar para aparecer longe demais é pagar por quem nunca vai entrar."
            opcoes={RAIOS}
            required
            defaultValue="3"
          />
          <AreaDeTexto
            rotulo="Quem entra na sua loja, num dia comum"
            apoio="Escreva do seu jeito. Não precisa de termo técnico — é isso que o agente lê para montar a estratégia."
            required
            limite={600}
            escrito={objetivo.length}
            value={objetivo}
            onChange={(e) => setObjetivo(e.target.value)}
            placeholder="De manhã é gente indo trabalhar, comprando pão e café. À tarde esvazia bastante."
          />
          <Campo
            rotulo="O que você mais vende"
            apoio="O produto que já funciona é o mais barato de anunciar."
            required
            defaultValue="Pão na chapa e pão de queijo"
          />
          <div className="flex flex-wrap items-center gap-4">
            <Botao variante="primaria" onClick={() => setBloco(3)}>
              Salvar e continuar
            </Botao>
            <button type="button" onClick={() => setBloco(1)} className={elo}>
              Voltar ao bloco anterior
            </button>
          </div>
        </div>
      ),
    },
    {
      id: 'meta',
      titulo: 'O que você quer que aconteça',
      concluido: false,
      conteudo: (
        <div className="flex flex-col gap-5">
          <AreaDeTexto
            rotulo="Se desse tudo certo em três meses, o que teria mudado"
            apoio="Mais gente à tarde? Mais encomenda? Fila menor de manhã? Seja concreto — é o que o agente usa para escolher onde colocar a verba."
            required
            rows={4}
          />
          <Campo
            rotulo="Quanto você pode investir por mês"
            apoio="Só a verba de anúncio. A taxa de gestão vem depois, calculada sobre ela, e você vê a conta antes de pagar."
            required
            inputMode="numeric"
            placeholder="R$ 2.000,00"
          />
          <div className="flex flex-wrap items-center gap-4">
            <Botao
              variante="primaria"
              tamanho="lg"
              carregando={enviando}
              onClick={enviar}
            >
              Enviar para o Estrategista
            </Botao>
            <button type="button" onClick={() => setBloco(2)} className={elo}>
              Voltar ao bloco anterior
            </button>
          </div>
          <p className="text-apoio text-muted">
            O envio de verdade chega na Fase 1. Daqui o plano leva cerca de 40 segundos para ficar
            pronto —{' '}
            <Link href="/plano/estrategico" className={elo}>
              veja como ele fica
            </Link>
            .
          </p>
        </div>
      ),
    },
  ];

  return (
    // A medida de leitura governa o bloco inteiro, não só os campos: um
    // acordeão de 1160px com um formulário de 720px dentro deixa meio metro de
    // vão à direita de cada linha, e o olho tem de voltar longe demais entre o
    // rótulo e o campo seguinte.
    <div className="flex max-w-(--medida-largura-de-leitura) flex-col gap-8">
      {/*
        O medidor conta blocos, não perguntas, e começa em 1 de 4 mesmo com
        nada preenchido: ADR-0007 §2, progresso concedido na largada.
      */}
      <div className="max-w-(--medida-largura-de-cartao)">
        <Medidor rotulo="Seu contexto" de={bloco} ate={4} descricao={`Bloco ${bloco} de 3`} />
        <p className="mt-3 text-apoio text-muted">
          Dá para mexer num bloco só. O que você alterar fica salvo ao avançar.
        </p>
      </div>

      <Acordeao rotulo="Blocos do questionário" passos={passos} />
    </div>
  );
}
