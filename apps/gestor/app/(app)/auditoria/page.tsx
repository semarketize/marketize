import Link from 'next/link';
import {
  Alerta,
  AreaCarregando,
  CabecalhoDePagina,
  Esqueleto,
  NadaPendente,
  Tabela,
  elo,
  type ColunaDeTabela,
} from '@marketize/ui';
import { auditoria } from '../../_dados/auditoria';
import { type EntradaDeAuditoria } from '@marketize/core/dominio';
import { lerEstado, type PropsDePagina } from '../../_dev/estado';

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
  { chave: 'operador', rotulo: 'Operador', celula: (e) => e.operador },
  { chave: 'acao', rotulo: 'Ação', celula: (e) => e.acao },
  { chave: 'alvo', rotulo: 'Alvo', secundaria: true, celula: (e) => e.alvo },
];

export default async function Auditoria({ searchParams }: PropsDePagina) {
  const estado = lerEstado(await searchParams);

  if (estado === 'carregando') return <AuditoriaCarregando />;
  if (estado === 'erro') return <AuditoriaComErro />;

  const AUDITORIA = await auditoria();

  return (
    <div className="flex flex-col gap-10">
      <CabecalhoDePagina
        titulo="Auditoria"
        descricao="Todo acesso de operador a dado de cliente, sem exceção. O registro é gravado no banco, não na aplicação."
      />

      <Tabela
        rotulo="Registro de auditoria"
        colunas={COLUNAS}
        itens={estado === 'vazio' ? [] : AUDITORIA}
        chaveDe={(e) => e.id}
        densidade="compacta"
        vazio={
          <NadaPendente
            titulo="Nenhum registro ainda"
            descricao="Assim que um operador abrir a conta de um cliente, a entrada aparece aqui — com quem, o quê e quando."
          />
        }
      />
    </div>
  );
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
