import Link from 'next/link';
import { Card, Icone, elo } from '@marketize/ui';
import { Confirmar } from '@marketize/ui/icones';
import { MolduraDeAutenticacao } from '../Moldura';
import { CaminhoAteAPrimeiraCampanha } from '../CaminhoAteAPrimeiraCampanha';
import { FormularioDeCadastro } from './FormularioDeCadastro';

export const metadata = { title: 'Criar conta · Marketize' };

/**
 * Job to be done: "Quero começar sem falar com vendedor."
 *
 * Então a primeira coisa dita é o que torna isso possível — o modelo de
 * cobrança. É a característica mais própria deste negócio: não há assinatura
 * nem taxa de adesão, e o fee incide sobre o que a pessoa investe em anúncio.
 * Quem chega aqui vindo de uma agência tradicional está esperando o oposto, e
 * essa é a dúvida que trava o cadastro.
 *
 * O título continua sendo o nome da tarefa, e não uma manchete de venda: quem
 * chegou aqui já clicou em "criar conta". O que falta não é convencimento, é
 * remover atrito — e isso quem faz são as três condições abaixo e o caminho
 * no painel ao lado.
 */
const CONDICOES = [
  'Cadastro grátis, sem taxa de adesão',
  'Sem assinatura mensal',
  'Você paga um fee sobre o que investir em anúncio, e só quando investir',
];

export default function CriarConta() {
  return (
    <MolduraDeAutenticacao painel={<CaminhoAteAPrimeiraCampanha passo={1} />}>
      <div className="mb-6">
        <h1 className="text-titulo-de-pagina font-semibold text-ink">Criar conta</h1>
        <p className="mt-3 max-w-[62ch] text-corpo text-muted">Marketize o seu negócio.</p>

        {/*
          Marcador em ícone, não em filete à esquerda.
          
          A versão anterior usava `border-l-2 border-signal-600`, que são dois
          dos três sinais que o §4 reserva para atribuição de IA (superfície
          `signal-50`, filete de 2px, rótulo textual). Emprestar esse desenho
          para bullets de marketing gasta o sinal que existe para dizer "isto
          veio da máquina" — e ele precisa estar intacto quando o Estrategista
          entregar o primeiro plano.
        */}
        <ul className="mt-5 flex flex-col gap-2.5">
          {CONDICOES.map((condicao) => (
            <li key={condicao} className="flex items-start gap-2.5 text-corpo text-ink">
              <Icone de={Confirmar} tamanho="inline" className="mt-1 text-signal-600" />
              <span className="max-w-[52ch]">{condicao}</span>
            </li>
          ))}
        </ul>
      </div>

      <Card>
        <FormularioDeCadastro />
      </Card>

      <p className="mt-6 text-apoio text-muted">
        Já tem conta?{' '}
        <Link href="/entrar" className={elo}>
          Entrar
        </Link>
      </p>
    </MolduraDeAutenticacao>
  );
}
