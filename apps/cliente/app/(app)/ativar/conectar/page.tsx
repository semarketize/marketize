import Link from 'next/link';
import { CabecalhoDePagina, Card, Icone, VoltarPara, elo } from '@marketize/ui';
import { Confirmar } from '@marketize/ui/icones';
import { Conexao, type Resultado } from './Conexao';
import { conexaoDisponivel, lerConexao } from '../../../_dados/meta';

export const metadata = { title: 'Conectar a conta de anúncios · Marketize' };

/**
 * Pré-enquadramento antes do modal da Meta — fluxo-e-navegacao.md §7, segundo
 * ataque ao gargalo dos 40%.
 *
 * A tela existe por um motivo só: a janela da Meta pede permissões que
 * assustam, e quem chega nela sem contexto fecha. Então **antes** de abrir o
 * OAuth, esta página responde as três perguntas que passam pela cabeça —
 * de quem é a conta, o que a gente vê, o que a gente pode fazer.
 *
 * "A conta continua no nome do cliente" é a frase que o §7 manda dizer, e ela
 * aparece antes de qualquer botão.
 */
const GARANTIAS = [
  {
    titulo: 'A conta é sua, e continua sua',
    corpo:
      'Mesmo que ela seja criada aqui dentro, o dono é você. A Marketize entra como parceira, e você nos remove do acesso quando quiser — sem falar com ninguém.',
  },
  {
    titulo: 'A verba vai direto para a Meta',
    corpo:
      'O cartão cadastrado é o seu e o dinheiro do anúncio nunca passa pela gente. O que você paga à Marketize é só a taxa de gestão, separada.',
  },
  {
    titulo: 'A gente lê os resultados e propõe',
    corpo:
      'Os agentes leem o desempenho das campanhas para sugerir ajustes. Tudo que altera de verdade passa pela sua aprovação ou pela política que você definiu.',
  },
];

const RESULTADOS: readonly Resultado[] = [
  'sucesso',
  'escolher',
  'sem_permissao',
  'sem_conta',
  'sem_pagina',
  'recusado',
  'falhou',
  'indisponivel',
  'desconectado',
];

export default async function Conectar({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const parametros = await searchParams;
  const bruto = parametros['resultado'];
  const resultado = RESULTADOS.find((r) => r === bruto);
  const conexao = await lerConexao();
  const pausadas = Number(parametros['pausadas'] ?? '0');

  return (
    <div className="flex max-w-(--medida-largura-de-leitura) flex-col gap-10">
      <VoltarPara href="/ativar" Link={Link}>
        O que falta para colocar no ar
      </VoltarPara>

      <CabecalhoDePagina
        titulo="Conectar a conta de anúncios"
        descricao="A Meta vai abrir uma janela pedindo permissões. Antes disso, o que elas significam."
      />

      <Card className="flex flex-col gap-6">
        {GARANTIAS.map((garantia) => (
          <div key={garantia.titulo} className="flex items-start gap-3">
            <Icone de={Confirmar} tamanho="inline" className="mt-1 shrink-0 text-signal-600" />
            <div>
              <p className="text-corpo font-medium text-ink">{garantia.titulo}</p>
              <p className="mt-1 max-w-[58ch] text-corpo text-muted">{garantia.corpo}</p>
            </div>
          </div>
        ))}
      </Card>

      <Conexao
        resultado={resultado}
        disponivel={conexaoDisponivel()}
        revogada={conexao.estado === 'revogada'}
        campanhasPausadas={Number.isFinite(pausadas) ? pausadas : 0}
        conectada={
          conexao.estado !== 'ligada' ||
          conexao.resumo === undefined ||
          conexao.resumo.contaDeAnuncioNome === null
            ? undefined
            : {
                conta: conexao.resumo.contaDeAnuncioNome,
                pagina: conexao.resumo.paginaNome ?? '',
                instagram: conexao.resumo.instagramUsuario ?? '',
              }
        }
        contas={conexao.contas.map((c) => ({ id: c.id, nome: c.nome }))}
        paginas={conexao.paginas.map((p) => ({
          id: p.id,
          nome: p.nome,
          instagram: p.instagram?.usuario ?? '',
        }))}
      />

      <p className="text-apoio text-muted">
        Prefere resolver isso depois?{' '}
        <Link href="/ativar" className={elo}>
          Os outros requisitos não dependem deste
        </Link>
        .
      </p>
    </div>
  );
}
