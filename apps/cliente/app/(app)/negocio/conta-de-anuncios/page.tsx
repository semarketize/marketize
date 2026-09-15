import Link from 'next/link';
import {
  Botao,
  CabecalhoDePagina,
  Card,
  Icone,
  Medidor,
  SecaoDePagina,
  Selo,
  TituloDeCard,
  aparenciaDeBotao,
  elo,
} from '@marketize/ui';
import { Conexao, Fee, Voltar } from '@marketize/ui/icones';

export const metadata = { title: 'Conta de anúncios · Marketize' };

/**
 * `/negocio/conta-de-anuncios` — fluxo-e-navegacao.md §3.
 *
 * Duas coisas moram aqui, e a segunda é a que justifica a rota existir: a
 * conexão e o **teto de gasto**. O teto é controle de dinheiro do cliente
 * sobre um sistema que opera sozinho — enterrá-lo dentro de uma aba de outra
 * tela seria esconder o freio.
 *
 * O invariante que governa esta tela: teto verificado **antes** da chamada de
 * escrita, nunca depois. A interface não impõe isso, mas também não pode
 * sugerir que o limite é uma preferência — por isso o texto diz que a escrita
 * é recusada, não que "o agente evita passar".
 */
export default function ContaDeAnuncios() {
  return (
    <div className="flex max-w-(--medida-largura-de-leitura) flex-col gap-10">
      <Link
        href="/negocio"
        className="inline-flex w-fit items-center gap-2 text-apoio text-muted transition-colors duration-(--movimento-rapido) ease-out hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal-600"
      >
        <Icone de={Voltar} tamanho="acao" />
        Meu negócio
      </Link>

      <CabecalhoDePagina
        titulo="Conta de anúncios"
        descricao="Onde sua verba é cobrada e até onde os agentes podem ir sem perguntar."
      />

      <SecaoDePagina titulo="Conexões">
        <div className="grid gap-(--grade-gutter) amplo:grid-cols-2">
          <Card className="flex flex-col gap-3">
            <div className="flex items-center gap-3">
              <Icone de={Conexao} tamanho="destaque" className="text-signal-600" />
              <TituloDeCard>Meta</TituloDeCard>
              <div className="ml-auto">
                <Selo tom="aprovado">Conectada</Selo>
              </div>
            </div>
            <p className="text-apoio text-muted">
              Conta <span className="tabular-nums">act_8842190337</span>, no seu nome. Conectada em
              12/03/2026.
            </p>
            <div className="mt-1 flex flex-wrap gap-3">
              <Botao tamanho="sm" variante="perigo">
                Revogar acesso
              </Botao>
            </div>
          </Card>

          <Card className="flex flex-col gap-3">
            <div className="flex items-center gap-3">
              <Icone de={Conexao} tamanho="destaque" className="text-muted" />
              <TituloDeCard>Google</TituloDeCard>
              <div className="ml-auto">
                <Selo tom="neutro">Não conectada</Selo>
              </div>
            </div>
            <p className="text-apoio text-muted">
              Amplia o alcance para quem procura por você no buscador. Dá para conectar depois, sem
              mexer no que já está no ar.
            </p>
            <div className="mt-1">
              <Link href="/ativar/conectar" className={aparenciaDeBotao({ tamanho: 'sm' })}>
                Conectar o Google
              </Link>
            </div>
          </Card>
        </div>
      </SecaoDePagina>

      <SecaoDePagina
        titulo="Teto de gasto"
        descricao="O limite que os agentes não ultrapassam. A escrita é recusada antes de acontecer, não corrigida depois."
      >
        <Card className="flex flex-col gap-6">
          <div>
            <Medidor
              rotulo="Gasto do mês"
              de={1231}
              ate={2000}
              descricao="R$ 1.231,30 de R$ 2.000,00"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line pt-5">
            <div className="max-w-[52ch]">
              <p className="text-corpo font-medium text-ink">Teto mensal de R$ 2.000,00</p>
              <p className="mt-1 text-apoio text-muted">
                Nenhuma campanha sobe nem tem verba aumentada se o total do mês passar disso —
                inclusive as que o agente cria sozinho.
              </p>
            </div>
            <Botao>Mudar o teto</Botao>
          </div>
        </Card>
      </SecaoDePagina>

      <Card className="flex items-start gap-3 border-signal-200 bg-signal-50">
        <Icone de={Fee} tamanho="destaque" className="mt-0.5 shrink-0 text-signal-600" />
        <p className="max-w-[58ch] text-corpo text-ink">
          Este teto vale para a <strong className="font-medium">verba de anúncio</strong>, que você
          paga direto à Meta. O fee da Marketize é calculado sobre ela e aparece em{' '}
          <Link href="/negocio/cobrancas" className={elo}>
            Cobranças
          </Link>
          .
        </p>
      </Card>
    </div>
  );
}
