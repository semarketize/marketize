import Link from 'next/link';
import {
  Alerta,
  CabecalhoDePagina,
  Card,
  Icone,
  Medidor,
  MemoriaDeCalculo,
  Miniatura,
  Requisito,
  SecaoDePagina,
  VoltarPara,
  aparenciaDeBotao,
  elo,
} from '@marketize/ui';
import { Conexao, Fee, Solicitacoes } from '@marketize/ui/icones';
import { criativosAprovados } from '../../_dados/criativos';
import { memoriaDaTaxa } from '../../_dados/cobrancas';
import { BotaoDeAjuda } from '../_componentes/PedirAjuda';

export const metadata = { title: 'Colocar no ar · Marketize' };

/**
 * O gargalo dos 40% — fluxo-e-navegacao.md §7 e ADR-0007 §4.
 *
 * **Três requisitos paralelos, não um wizard.** Nenhum depende do outro e
 * nenhum aparece desabilitado por causa de outro: quem travar na conexão da
 * conta — que é o passo difícil — pode adiantar criativo e pagamento enquanto
 * resolve. Paralelizar criativo e conexão é o quinto ataque listado no §7.
 *
 * O medidor no topo conta requisitos cumpridos, não etapas de fluxo: com três
 * coisas paralelas, "2 de 3" é informação; "passo 2" seria mentira.
 *
 * **Os três requisitos continuam paralelos, e agora está decidido.** O risco
 * registrado era a Q6 fechar em "valor aportado na conta de anúncio", o que
 * traria um quarto requisito fora do nosso controle. O ADR-0009 fixou a base
 * na verba **declarada**, que não depende de conexão nenhuma: a pessoa diz
 * quanto quer investir e paga, e a conexão segue o próprio caminho.
 */
export default async function Ativar() {
  const [CRIATIVOS_APROVADOS, FEE] = await Promise.all([criativosAprovados(), memoriaDaTaxa()]);
  const cumpridos = 1;

  return (
    <div className="flex max-w-(--medida-largura-de-leitura) flex-col gap-10">
      <VoltarPara href="/" Link={Link}>
        Início
      </VoltarPara>

      <CabecalhoDePagina
        titulo="Colocar no ar"
        descricao="Três coisas independentes. Faça na ordem que for mais fácil para você — nenhuma espera a outra."
      />

      <div className="max-w-(--medida-largura-de-cartao)">
        <Medidor
          rotulo="Pronto para subir"
          de={cumpridos}
          ate={3}
          descricao={`${cumpridos} de 3 requisitos`}
        />
      </div>

      {/*
        A `SecaoDePagina` entra pelo h2 que faltava: `Requisito` desenha `h3`,
        e três h3 direto sob o h1 dizem a quem navega por cabeçalhos que existe
        um nível intermediário que nunca existiu. De brinde, o grupo ganha nome
        — antes a lista começava sem dizer do que era.
      */}
      <SecaoDePagina titulo="O que falta">
        <ol className="flex flex-col">
          <Requisito
            numero={1}
            titulo="Criativos aprovados"
            descricao="Pelo menos uma foto ou vídeo seu, aprovado por você, para os anúncios usarem."
            estado="cumprido"
            acao={
              <Link href="/configuracoes/negocio/criativos" className={elo}>
                Ver os criativos
              </Link>
            }
            detalhe={
              /*
              Fita compacta, não `GradeDeCartoes`.

              A grade dimensiona por `minmax(260px, …)`, que é o tamanho certo
              quando o criativo **é** o conteúdo da tela. Aqui ele é prova de
              que o requisito está cumprido — três miniaturas de 300px empurram
              a página inteira e escondem os outros dois requisitos, que é o
              oposto do que um painel de itens paralelos precisa fazer.
            */
              <div className="flex flex-wrap items-center gap-3">
                {CRIATIVOS_APROVADOS.slice(0, 4).map((criativo) => (
                  <div key={criativo.id} className="w-16">
                    <Miniatura src={criativo.imagem} alt={criativo.nome} proporcao="quadrado" />
                  </div>
                ))}
                <span className="text-apoio text-muted">
                  {CRIATIVOS_APROVADOS.length} criativos aprovados
                </span>
              </div>
            }
          />

          <Requisito
            numero={2}
            titulo="Conta de anúncios conectada"
            descricao="A conexão com a Meta. A conta fica sempre no seu nome — mesmo criada aqui dentro, você é o dono e pode nos tirar do acesso quando quiser."
            estado="pendente"
            acao={
              <Link href="/ativar/conectar" className={aparenciaDeBotao({ variante: 'primaria' })}>
                <Icone de={Conexao} tamanho="acao" />
                Conectar
              </Link>
            }
            detalhe={
              <Alerta tom="informacao">
                É o passo onde mais gente trava. Se der errado duas vezes, a gente assume e resolve
                junto com você — não precisa insistir sozinho.
              </Alerta>
            }
          />

          <Requisito
            numero={3}
            titulo="Taxa de gestão paga"
            descricao="R$ 360,00, calculados sobre a verba de R$ 1.200,00 que você aprovou. Cobrado uma vez, antes de as campanhas subirem."
            estado="pendente"
            acao={
              <Link href="/ativar/pagamento" className={aparenciaDeBotao()}>
                <Icone de={Fee} tamanho="acao" />
                Pagar a taxa de gestão
              </Link>
            }
            detalhe={
              <Card className="bg-mist">
                <MemoriaDeCalculo linhas={FEE.linhas} total={FEE.total} />
              </Card>
            }
          />
        </ol>
      </SecaoDePagina>

      {/*
        O escape humano do §7, quarto ataque. Ele fica visível desde o começo e
        não só depois de falhar: saber que existe alguém do outro lado é o que
        faz a pessoa tentar a primeira vez.
      */}
      <Card className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <Icone de={Solicitacoes} tamanho="destaque" className="mt-0.5 text-muted" />
          <div className="max-w-[52ch]">
            <p className="text-corpo font-medium text-ink">Travou em alguma coisa?</p>
            <p className="mt-1 text-apoio text-muted">
              Abra uma solicitação descrevendo o que aconteceu. Alguém da equipe assume o passo e
              volta para você por escrito.
            </p>
          </div>
        </div>

        <BotaoDeAjuda variante="secundaria" sobre="Ativação travada" tipo="outro">
          Pedir ajuda
        </BotaoDeAjuda>
      </Card>
    </div>
  );
}
