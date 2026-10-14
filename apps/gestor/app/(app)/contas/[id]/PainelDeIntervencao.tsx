'use client';

import { useState } from 'react';
import { Alerta, Campo, Card, Selo, SecaoDePagina, TituloDeCard } from '@marketize/ui';
import { AcaoComMotivo } from './AcaoComMotivo';
import {
  anonimizarAConta,
  cancelarPropostaPendente,
  confirmarPagamentoDaConta,
  estornarTaxaDaConta,
  lancarCreditoNaConta,
} from './acoes';

const emReais = (centavos: number) =>
  (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

/**
 * O que o operador faz dentro de uma conta, fora da campanha: a conexão com a
 * Meta, a proposta parada, o dinheiro e a exclusão.
 *
 * Tudo numa tela só porque é a mesma sessão de trabalho — quem abre uma conta
 * no painel abriu porque algo travou, e trocar de aba entre "o token venceu" e
 * "devolve a taxa" é o que faz alguém esquecer a segunda metade.
 */
export function PainelDeIntervencao({
  accountId,
  nomeDaConta,
  ehAdmin,
  conexao,
  propostaPendente,
  cobrancaAberta,
  ciclo,
}: {
  accountId: string;
  nomeDaConta: string;
  ehAdmin: boolean;
  conexao?:
    | {
        contaDeAnuncioNome: string | null;
        paginaNome: string | null;
        instagramUsuario: string | null;
        escopos: string[];
        diasAteVencer: number | null;
        vencido: boolean;
      }
    | undefined;
  propostaPendente?: { resumo: string } | undefined;
  cobrancaAberta?: { id: string; valorEmCentavos: number } | undefined;
  ciclo?: { acumuladoEmCentavos: number; saldoEmCentavos: number } | undefined;
}) {
  const [credito, setCredito] = useState('');
  const centavosDoCredito = Math.round(Number(credito.replace(',', '.')) * 100);
  const creditoValido = Number.isInteger(centavosDoCredito) && centavosDoCredito > 0;

  return (
    <div className="flex flex-col gap-10">
      <SecaoDePagina
        titulo="Acesso à Meta"
        descricao="O que esta conta conectou, e por quanto tempo o acesso ainda vale."
      >
        <Card className="flex flex-col gap-4">
          {conexao === undefined ? (
            <p className="text-corpo text-ink">
              {nomeDaConta} ainda não conectou o Facebook. Sem isso nenhuma campanha sobe.
            </p>
          ) : (
            <>
              <dl className="grid gap-3 sm:grid-cols-3">
                <Dado rotulo="Conta de anúncio" valor={conexao.contaDeAnuncioNome} />
                <Dado rotulo="Página" valor={conexao.paginaNome} />
                <Dado
                  rotulo="Instagram"
                  valor={conexao.instagramUsuario === null ? null : `@${conexao.instagramUsuario}`}
                />
              </dl>

              {/*
                **O vencimento é o ponto desta seção.** O token é de 60 dias,
                nada o renova sozinho, e quando vence a campanha para de
                veicular enquanto a tela do cliente continua dizendo
                "Conectada". Sem isto aqui, o primeiro sinal é ele reclamando
                que o anúncio sumiu.
              */}
              {conexao.vencido ? (
                <Alerta tom="atencao">
                  <strong>O acesso venceu.</strong> As campanhas desta conta provavelmente pararam
                  de veicular. Peça a {nomeDaConta} para conectar o Facebook de novo pelo portal.
                </Alerta>
              ) : conexao.diasAteVencer !== null && conexao.diasAteVencer <= 7 ? (
                <Alerta tom="atencao">
                  <strong>
                    O acesso vence em {conexao.diasAteVencer} dia
                    {conexao.diasAteVencer === 1 ? '' : 's'}.
                  </strong>{' '}
                  Nada renova sozinho: quando vencer, a campanha para. Avise antes.
                </Alerta>
              ) : (
                <p className="text-apoio text-muted">
                  {conexao.diasAteVencer === null
                    ? 'Este acesso não vence.'
                    : `Vence em ${String(conexao.diasAteVencer)} dias.`}
                </p>
              )}

              <p className="text-micro text-muted">
                Permissões: {conexao.escopos.length === 0 ? '—' : conexao.escopos.join(', ')}
              </p>
            </>
          )}
        </Card>
      </SecaoDePagina>

      {propostaPendente === undefined ? null : (
        <SecaoDePagina
          titulo="Proposta esperando resposta"
          descricao="O cliente ainda não respondeu SIM. Cancelar libera o caminho para uma proposta nova."
        >
          <Card className="flex flex-col gap-4">
            <p className="max-w-[68ch] whitespace-pre-wrap text-corpo text-ink">
              {propostaPendente.resumo}
            </p>
            <AcaoComMotivo
              rotulo="Cancelar a proposta"
              verbo="Cancelar"
              objeto={`a proposta pendente da ${nomeDaConta}`}
              consequencia="O SIM do cliente deixa de valer, e o agente pode montar outra."
              placeholder="O cliente mudou de ideia sobre a verba."
              variante="perigo"
              destrutiva
              executar={(motivo) => cancelarPropostaPendente({ accountId, motivo })}
            />
          </Card>
        </SecaoDePagina>
      )}

      <SecaoDePagina
        titulo="Dinheiro"
        descricao={
          ehAdmin
            ? 'Taxa, crédito e confirmação. Tudo fica na auditoria, com o seu nome.'
            : 'Só administrador mexe aqui. Peça a quem tiver o papel.'
        }
      >
        <div className="flex flex-col gap-6">
          {ciclo === undefined ? null : (
            <Card>
              <dl className="grid gap-3 sm:grid-cols-2">
                <Dado rotulo="Acumulado no ciclo" valor={emReais(ciclo.acumuladoEmCentavos)} />
                <Dado rotulo="Verba sem taxa disponível" valor={emReais(ciclo.saldoEmCentavos)} />
              </dl>
            </Card>
          )}

          <Card className="flex flex-col gap-4">
            <TituloDeCard>Lançar verba sem taxa</TituloDeCard>
            <AcaoComMotivo
              rotulo="Lançar crédito"
              verbo="Lançar"
              objeto={`crédito de ${creditoValido ? emReais(centavosDoCredito) : 'verba'} na ${nomeDaConta}`}
              consequencia="A verba entra no ciclo e é consumida antes de qualquer cobrança nova."
              placeholder="Erro nosso na cobrança de setembro."
              desabilitada={!ehAdmin || !creditoValido}
              executar={(motivo) =>
                lancarCreditoNaConta({ accountId, valorEmCentavos: centavosDoCredito, motivo })
              }
            >
              <Campo
                rotulo="Quanto, em reais"
                inputMode="decimal"
                value={credito}
                onChange={(evento) => {
                  setCredito(evento.target.value);
                }}
                placeholder="250,00"
              />
            </AcaoComMotivo>
          </Card>

          {cobrancaAberta === undefined ? null : (
            <Card className="flex flex-col gap-4">
              <TituloDeCard>
                Cobrança aberta de {emReais(cobrancaAberta.valorEmCentavos)}
              </TituloDeCard>
              {/*
                **Confirmar à mão fura a confirmação pelo webhook**, e por isso
                é a única ação do painel com aviso próprio. O invariante
                continua valendo onde importa — nenhum caminho vindo do
                cliente —, e o registro guarda que foi operador, não o Asaas.
              */}
              <Alerta tom="atencao">
                Confirmar aqui pula o webhook do Asaas. Use só quando o PIX caiu e a confirmação não
                chegou — a trilha vai registrar que foi você, e não o provedor.
              </Alerta>
              <AcaoComMotivo
                rotulo="Confirmar pagamento à mão"
                verbo="Confirmar"
                objeto={`o pagamento de ${emReais(cobrancaAberta.valorEmCentavos)} da ${nomeDaConta}`}
                consequencia="A cobrança passa a constar como paga, sem o Asaas ter confirmado."
                placeholder="O PIX caiu às 14h e o webhook não chegou. Comprovante no WhatsApp."
                variante="perigo"
                destrutiva
                desabilitada={!ehAdmin}
                executar={(motivo) =>
                  confirmarPagamentoDaConta({ accountId, cobrancaId: cobrancaAberta.id, motivo })
                }
              />
              <AcaoComMotivo
                rotulo="Estornar a taxa"
                verbo="Estornar"
                objeto={`a taxa da ${nomeDaConta}`}
                consequencia="O valor volta pelo PIX. Só vale para cobrança já paga."
                placeholder="A campanha foi recusada pela Meta e não chegou a veicular (RF-47)."
                variante="perigo"
                destrutiva
                desabilitada={!ehAdmin}
                executar={(motivo) =>
                  estornarTaxaDaConta({ accountId, cobrancaId: cobrancaAberta.id, motivo })
                }
              />
            </Card>
          )}
        </div>
      </SecaoDePagina>

      <SecaoDePagina
        titulo="Exclusão de dados"
        descricao="O direito do titular, pela LGPD. A página /exclusao-de-dados promete 15 dias."
      >
        <Card className="flex flex-col gap-4">
          <Alerta tom="atencao">
            <strong>Isto não tem volta.</strong> Nome, e-mail, documento e telefone viram
            marcadores, a conversa inteira é apagada e a conta é bloqueada. Cobrança, campanha e
            auditoria <em>ficam</em> — são registro fiscal e de operação, e a trilha é a prova de
            que a exclusão aconteceu.
          </Alerta>
          <AcaoComMotivo
            rotulo="Anonimizar a conta"
            verbo="Anonimizar"
            objeto={`a conta da ${nomeDaConta}`}
            consequencia="Os dados pessoais são removidos e a conta é bloqueada. Não dá para desfazer."
            placeholder="Pedido de exclusão recebido por /exclusao-de-dados em 14/10."
            variante="perigo"
            destrutiva
            desabilitada={!ehAdmin}
            executar={(motivo) => anonimizarAConta({ accountId, motivo })}
          />
        </Card>
      </SecaoDePagina>
    </div>
  );
}

function Dado({ rotulo, valor }: { rotulo: string; valor: string | null }) {
  return (
    <div>
      <dt className="text-micro text-muted">{rotulo}</dt>
      <dd className="text-corpo text-ink">{valor ?? '—'}</dd>
    </div>
  );
}

/** Reexportado para a tela de campanhas usar o mesmo selo de estado. */
export function SeloDoEstado({ estado }: { estado: string }) {
  const tom =
    estado === 'no_ar' ? 'aprovado' : estado === 'falhou' ? 'rejeitado' : ('pendente' as const);
  const rotulo =
    estado === 'no_ar'
      ? 'No ar'
      : estado === 'pausada'
        ? 'Pausada'
        : estado === 'falhou'
          ? 'Falhou'
          : 'Subindo';
  return <Selo tom={tom}>{rotulo}</Selo>;
}
