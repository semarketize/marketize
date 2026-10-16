import Link from 'next/link';
import {
  Alerta,
  AreaCarregando,
  CabecalhoDePagina,
  Esqueleto,
  NadaPendente,
  Selo,
  Tabela,
  elo,
  type ColunaDeTabela,
} from '@marketize/ui';
import {
  atoresDaTrilha,
  auditoria,
  ehPeriodo,
  PERIODO_PADRAO,
  ROTULO_DO_PERIODO,
  type PeriodoDaTrilha,
} from '../../_dados/auditoria';
import { type EntradaDeAuditoria } from '@marketize/core/dominio';
import { lerEstado, type PropsDePagina } from '../../_dev/estado';
import { FiltrosDaTrilha } from './FiltrosDaTrilha';

export const metadata = { title: 'Auditoria · Gestor' };

/**
 * Densidade compacta, e é a única tela que a usa.
 *
 * Auditoria se lê varrendo muitas linhas atrás de uma; as outras telas se leem
 * uma linha por vez. A altura compacta vale exatamente o alvo de toque mínimo
 * (§1.11), então nada fica abaixo do piso.
 */
const COLUNAS: Array<ColunaDeTabela<EntradaDeAuditoria>> = [
  {
    chave: 'quando',
    rotulo: 'Quando',
    celula: (e) => <span className="tabular-nums">{e.quando}</span>,
  },
  {
    chave: 'operador',
    rotulo: 'Quem',
    celula: (e) => (
      <span className="inline-flex items-center gap-2">
        {e.operador}
        {/*
          O papel só aparece quando **não** é a equipe operando. "Operador" em
          toda linha é rótulo que o olho aprende a pular, e aí o dia em que uma
          linha é de cliente ela passa junto. Cliente e admin mudam a leitura:
          um é o dono do negócio agindo na própria conta, o outro é quem pode
          mexer em dinheiro.
        */}
        {e.papel === 'cliente' ? <Selo tom="pendente">Cliente</Selo> : null}
        {e.papel === 'admin' ? <Selo tom="automatico">Admin</Selo> : null}
      </span>
    ),
  },
  { chave: 'acao', rotulo: 'Ação', celula: (e) => e.acao },
  { chave: 'alvo', rotulo: 'Alvo', secundaria: true, celula: (e) => e.alvo },
];

export default async function Auditoria({ searchParams }: PropsDePagina) {
  const params = await searchParams;
  const estado = lerEstado(params);

  if (estado === 'carregando') return <AuditoriaCarregando />;
  if (estado === 'erro') return <AuditoriaComErro />;

  const periodo = periodoDe(params);
  const ator = umValor(params['ator']);

  const [AUDITORIA, ATORES] = await Promise.all([
    auditoria({ periodo, ator }),
    atoresDaTrilha(periodo),
  ]);

  // Filtro apontado para quem não aparece mais no período: a tela diria
  // "nenhum registro" sem dizer por quê. O nome vem da lista de autores, que
  // já foi buscada.
  const nomeDoAtor = ATORES.find((a) => a.id === ator)?.nome;

  return (
    <div className="flex flex-col gap-10">
      <CabecalhoDePagina
        titulo="Auditoria"
        descricao="Todo acesso de operador a dado de cliente, sem exceção. O registro é gravado no banco, não na aplicação."
      />

      <FiltrosDaTrilha periodo={periodo} ator={ator} atores={ATORES} />

      <Tabela
        rotulo="Registro de auditoria"
        colunas={COLUNAS}
        itens={estado === 'vazio' ? [] : AUDITORIA}
        chaveDe={(e) => e.id}
        densidade="compacta"
        vazio={
          ator !== undefined ? (
            <NadaPendente
              titulo={`Nada de ${nomeDoAtor ?? 'quem você escolheu'} neste período`}
              descricao="O recorte não achou nada. Abra o período ou volte para todos os autores."
              saida={
                <Link href={`/auditoria?periodo=${periodo}`} className={elo}>
                  Ver todos os autores
                </Link>
              }
            />
          ) : (
            <NadaPendente
              titulo="Nenhum registro no período"
              descricao="Assim que um operador abrir a conta de um cliente, a entrada aparece aqui — com quem, o quê e quando."
              {...(periodo === 'tudo'
                ? {}
                : {
                    saida: (
                      <Link href="/auditoria?periodo=tudo" className={elo}>
                        Ver o histórico inteiro
                      </Link>
                    ),
                  })}
            />
          )
        }
      />

      {/*
        **A tela diz que ela mesma está na trilha.** Abrir a auditoria é o
        acesso mais amplo que existe no painel — uma tela só que nomeia toda
        conta que a equipe tocou — e por isso ela também grava. Dizer isso aqui
        evita a descoberta desconfortável de achar o próprio nome na lista sem
        entender de onde veio.
      */}
      <p className="max-w-[68ch] text-apoio text-muted">
        Esta leitura também entra na trilha, com o seu nome, o recorte que você escolheu (
        {ROTULO_DO_PERIODO[periodo].toLowerCase()}) e quantas linhas vieram. A trilha nunca é
        filtrada por quem está olhando.
      </p>
    </div>
  );
}

function periodoDe(params: Record<string, string | string[] | undefined>): PeriodoDaTrilha {
  const valor = umValor(params['periodo']);
  return ehPeriodo(valor) ? valor : PERIODO_PADRAO;
}

/** O App Router entrega `string | string[]`; `?ator=a&ator=b` vira o primeiro. */
function umValor(bruto: string | string[] | undefined): string | undefined {
  return Array.isArray(bruto) ? bruto[0] : bruto;
}

function AuditoriaCarregando() {
  return (
    <AreaCarregando rotulo="Carregando a auditoria">
      <div className="flex flex-col gap-8">
        <Esqueleto className="h-8 w-40" />
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <Esqueleto key={i} className="h-(--densidade-compacta) w-full rounded-campo" />
        ))}
      </div>
    </AreaCarregando>
  );
}

function AuditoriaComErro() {
  return (
    <div className="flex max-w-(--medida-largura-de-leitura) flex-col gap-6">
      <CabecalhoDePagina titulo="Auditoria" />
      {/*
        Aqui o erro tem peso diferente: auditoria indisponível é um problema de
        conformidade, não de conveniência. O texto diz que o registro continua
        sendo gravado — é a informação que a pessoa precisa.
      */}
      <Alerta tom="erro">
        Não consegui carregar o registro. A gravação continua acontecendo no banco — o que falhou é
        a leitura, e nada foi perdido.
      </Alerta>
      <Link href="/" className={elo}>
        Voltar para a fila
      </Link>
    </div>
  );
}
