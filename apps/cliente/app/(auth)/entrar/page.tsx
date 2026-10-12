import Link from 'next/link';
import { Alerta, Logotipo, cn, elo } from '@marketize/ui';
import { PainelDeMidia } from './PainelDeMidia';
import { FormularioDeEntrada } from './FormularioDeEntrada';
import { EntradaDeDesenvolvimento } from './EntradaDeDesenvolvimento';
import { entradaDeDesenvolvimentoLiberada } from '../../_dados/entrar-em-desenvolvimento';

export const metadata = { title: 'Entrar · Marketize' };

/** Rotas ainda não construídas. Ficam num lugar só para o dia em que existirem. */
const LEGAL = [
  { href: '/termos', rotulo: 'Termos de uso' },
  { href: '/privacidade', rotulo: 'Política de privacidade' },
];

/**
 * Job to be done: "Quero voltar pra onde eu estava."
 *
 * Duas colunas acima de 860px, uma abaixo — e a moldura é local, não a
 * `MolduraDeAutenticacao` compartilhada.
 *
 * Esta tela é para quem já é cliente e abriu o site direto — o caminho comum
 * é o agente mandar o link na conversa. Quem ainda não tem conta é levado ao
 * `/criar-conta`, ou ao agente.
 *
 * **Sem `Card`.** A coluna direita já é `paper`, então um cartão branco sobre
 * branco não desenha fronteira nenhuma — seria borda por hábito. O §1.11 é
 * explícito: agrupar por espaço em branco primeiro, cartão só quando o grupo
 * precisa de fronteira real. Aqui a própria coluna é a fronteira.
 *
 * Tudo alinhado à esquerda, inclusive o rodapé. Formulário centralizado
 * obriga o olho a reencontrar o início de cada campo.
 */
/**
 * Por que o link não serviu, quando ele não serve.
 *
 * O route handler de `/entrar/[codigo]` redireciona para cá com o motivo,
 * porque ele não desenha HTML — e um redirecionamento mudo faria a pessoa
 * achar que o link simplesmente não fez nada.
 */
const RECUSAS: Record<string, string> = {
  expirado: 'Esse link venceu. Eles valem 15 minutos, porque quem tiver o link entra no seu lugar.',
  ja_usado: 'Esse link já foi usado. Cada um funciona uma vez só.',
  inexistente: 'Não reconheci esse link. Talvez tenha sido copiado pela metade.',
  finalidade_errada:
    'Esse link é de outra coisa. Cada um serve para uma coisa só — é o que impede um link de cadastro abrir suas cobranças.',
  sem_cadastro:
    'Esse número ainda não tem cadastro. Fale com o agente no WhatsApp: ele abre sua conta durante a conversa.',
};

export default async function Entrar({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const bruto = (await searchParams)['erro'];
  const erro = typeof bruto === 'string' ? RECUSAS[bruto] : undefined;

  return (
    <div className="grid min-h-dvh amplo:grid-cols-2">
      <PainelDeMidia />

      {/*
        `bg-paper` sobrepondo o `mist` do layout de autenticação: a coluna do
        formulário é superfície de conteúdo, não fundo de app. É o que faz a
        divisão entre as duas metades ser lida como divisão.
      */}
      <div className="flex min-h-dvh flex-col bg-paper px-6 py-10 amplo:px-16">
        {/*
          A marca aparece **uma vez** por tela. No desktop ela vive sobre a
          foto; aqui, só no celular, onde aquela coluna não existe. As duas
          instâncias nunca coexistem — logotipo repetido na mesma tela é como
          marca vira papel de parede.
        */}
        <Logotipo altura={30} className="mb-10 amplo:hidden" />

        <main className="flex flex-1 items-center">
          <div className="w-full max-w-(--medida-largura-de-cartao)">
            <div className="mb-8">
              <h1 className="text-titulo-de-pagina font-semibold text-ink">Entrar</h1>
              <p className="mt-3 text-corpo text-muted">
                Sem senha. Eu mando um código no seu WhatsApp.
              </p>
            </div>

            {erro === undefined ? null : (
              <div className="mb-6">
                <Alerta tom="atencao">{erro}</Alerta>
              </div>
            )}

            <FormularioDeEntrada />

            {/*
              Duas portas para quem ainda não tem conta: o cadastro pelo site,
              com o número provado por código, e o agente, que abre a conta
              durante a conversa. O link fica em azul porque é acionável.
            */}
            <p className="mt-8 max-w-[46ch] text-apoio text-muted">
              Ainda não tem conta?{' '}
              <Link href="/criar-conta" className={elo}>
                Crie em um minuto
              </Link>
              , ou chame o agente no WhatsApp — ele abre sua conta durante a conversa.
            </p>

            {/*
              O atalho de desenvolvimento, depois de tudo: ele não pode
              competir com o caminho de verdade, que é o campo do telefone.
              Quem está desenvolvendo encontra; quem está olhando a tela lê
              primeiro o que o cliente leria.
            */}
            {entradaDeDesenvolvimentoLiberada() ? <EntradaDeDesenvolvimento /> : null}
          </div>
        </main>

        {/*
          Ancorado no fim da coluna pelo `flex-1` do bloco acima, e não por
          posicionamento absoluto: numa janela baixa ele desce junto com o
          conteúdo em vez de cobrir o formulário.
        */}
        <footer className="mt-10 w-full max-w-(--medida-largura-de-cartao)">
          <ul className="flex flex-wrap gap-x-6 gap-y-2">
            {LEGAL.map((item) => (
              <li key={item.href}>
                {/*
                  Continua azul, e em `elo`, apesar de o rodapé da referência
                  ser cinza. O §1.2 é uma regra e não um gosto: azul é o que a
                  pessoa pode acionar. Um link cinza aqui ensinaria, na
                  primeira tela do produto, que a regra tem exceções.
                */}
                <Link href={item.href} className={cn(elo, 'text-apoio')}>
                  {item.rotulo}
                </Link>
              </li>
            ))}
          </ul>
        </footer>
      </div>
    </div>
  );
}
