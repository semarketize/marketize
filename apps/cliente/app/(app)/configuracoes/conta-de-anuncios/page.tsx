import Link from 'next/link';
import {
  CabecalhoDePagina,
  Card,
  Icone,
  Medidor,
  SecaoDePagina,
  Selo,
  TituloDeCard,
  VoltarPara,
  aparenciaDeBotao,
  elo,
} from '@marketize/ui';
import { Conexao, Fee } from '@marketize/ui/icones';
import { MudarOTeto, RevogarAcesso } from './Conexoes';
import { lerConexao } from '../../../_dados/meta';

export const metadata = { title: 'Conta de anúncios · Marketize' };

/**
 * `/configuracoes/conta-de-anuncios` — fluxo-e-navegacao.md §3.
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
/** Como o cartão da Meta se apresenta em cada um dos três estados da conexão. */
const SELO = {
  ligada: { tom: 'aprovado' as const, rotulo: 'Conectada' },
  revogada: { tom: 'rejeitado' as const, rotulo: 'Acesso removido' },
  nenhuma: { tom: 'neutro' as const, rotulo: 'Não conectada' },
};

export default async function ContaDeAnuncios() {
  const conexao = await lerConexao();
  const selo = SELO[conexao.estado];
  const desde =
    conexao.resumo === undefined
      ? undefined
      : conexao.resumo.conectadaEm.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
  return (
    <div className="flex max-w-(--medida-largura-de-leitura) flex-col gap-10">
      <VoltarPara href="/configuracoes/negocio" Link={Link}>
        Meu negócio
      </VoltarPara>

      <CabecalhoDePagina
        titulo="Conta de anúncios"
        descricao="Onde sua verba é cobrada e até onde os agentes podem ir sem perguntar."
      />

      <SecaoDePagina titulo="Conexões">
        <div className="grid gap-(--grade-gutter) amplo:grid-cols-2">
          <Card className="flex flex-col gap-3">
            <div className="flex items-center gap-3">
              <Icone
                de={Conexao}
                tamanho="destaque"
                className={conexao.estado === 'ligada' ? 'text-signal-600' : 'text-muted'}
              />
              <TituloDeCard>Meta</TituloDeCard>
              <div className="ml-auto">
                <Selo tom={selo.tom}>{selo.rotulo}</Selo>
              </div>
            </div>

            {conexao.estado === 'ligada' && conexao.resumo !== undefined ? (
              <p className="text-apoio text-muted">
                Conta <strong className="font-medium">{conexao.resumo.contaDeAnuncioNome}</strong>,
                no seu nome, com a Página{' '}
                <strong className="font-medium">{conexao.resumo.paginaNome}</strong>
                {desde === undefined ? '' : `. Conectada em ${desde}`}.
              </p>
            ) : null}

            {conexao.estado === 'revogada' ? (
              <p className="text-apoio text-muted">
                A Meta não reconhece mais a nossa autorização — ou você nos removeu da sua lista de
                aplicativos, ou ela venceu. Enquanto estiver assim, o agente não lê resultados nem
                sobe campanha. O que já está na sua conta de anúncios continua lá.
              </p>
            ) : null}

            {conexao.estado === 'nenhuma' ? (
              <p className="text-apoio text-muted">
                É a conta onde as campanhas sobem e onde a Meta cobra a sua verba. Ela continua no
                seu nome, e você nos remove do acesso quando quiser.
              </p>
            ) : null}

            <div className="mt-1 flex flex-wrap gap-3">
              {conexao.estado === 'ligada' ? (
                <RevogarAcesso conta={conexao.resumo?.contaDeAnuncioNome ?? 'da Meta'} />
              ) : (
                <Link href="/ativar/conectar" className={aparenciaDeBotao({ tamanho: 'sm' })}>
                  {conexao.estado === 'revogada' ? 'Conectar de novo' : 'Conectar a Meta'}
                </Link>
              )}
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
            {/*
              Era um botão para `/ativar/conectar`, que é a tela da **Meta**:
              clicar em "Conectar o Google" abria o OAuth do Facebook. O Google
              é a primeira plataforma pós-lançamento (ADR-0011), e até existir
              o texto diz isso em vez de oferecer um gesto que não existe.
            */}
            <p className="text-micro text-muted">Entra depois do lançamento.</p>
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
            <MudarOTeto atual="R$ 2.000,00" />
          </div>
        </Card>
      </SecaoDePagina>

      <Card className="flex items-start gap-3 border-signal-200 bg-signal-50">
        <Icone de={Fee} tamanho="destaque" className="mt-0.5 shrink-0 text-signal-600" />
        <p className="max-w-[58ch] text-corpo text-ink">
          Este teto vale para a <strong className="font-medium">verba de anúncio</strong>, que você
          paga direto à Meta. O fee da Marketize é calculado sobre ela e aparece em{' '}
          <Link href="/configuracoes/cobrancas" className={elo}>
            Cobranças
          </Link>
          .
        </p>
      </Card>
    </div>
  );
}
