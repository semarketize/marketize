import {
  Alerta,
  CabecalhoDePagina,
  Card,
  NadaPendente,
  SecaoDePagina,
  Selo,
  TituloDeCard,
} from '@marketize/ui';
import { MARCA, OFERTAS } from '@marketize/fixtures';
import { carregarConta } from '../dados';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { conta } = await carregarConta(params);
  return { title: `Contexto · ${conta.nome} · Gestor` };
}

/**
 * O que os agentes leem antes de escrever qualquer coisa — fluxo-e-navegacao
 * §3.
 *
 * **Somente leitura nesta versão, e isso é decisão, não falta de tempo.** O
 * contexto é o que o cliente respondeu sobre o próprio negócio; um operador
 * editando isso silenciosamente muda o que a máquina vai dizer em nome dele.
 * O inventário prevê edição auditada (`ContextEditor`) — e "auditada" é a
 * parte que exige backend: autor, valor anterior, valor novo e motivo em
 * `audit_log`. Oferecer o campo antes disso seria oferecer uma edição que não
 * deixa rastro, que é o oposto do invariante.
 */
export default async function ContextoDaConta({ params }: { params: Promise<{ id: string }> }) {
  const { conta } = await carregarConta(params);

  const marca = MARCA.contaId === conta.id ? MARCA : undefined;
  const ofertas = OFERTAS.filter((o) => o.contaId === conta.id);

  const semContexto = marca === undefined && ofertas.length === 0;

  return (
    <div className="flex flex-col gap-10">
      <CabecalhoDePagina
        titulo="Contexto"
        descricao="Exatamente o que os agentes leram para montar a estratégia e escrever os anúncios."
      />

      <Alerta tom="informacao">
        Somente leitura. Corrigir o contexto é pedido do cliente ou solicitação com autor e motivo —
        edição de operador sem rastro contradiz o registro em auditoria.
      </Alerta>

      {semContexto ? (
        <NadaPendente
          titulo="O contexto ainda não foi preenchido"
          descricao="Sem ele os agentes não têm o que ler, e nenhum plano pode ser gerado. A visão geral mostra em que ponto do onboarding a conta parou."
        />
      ) : (
        <>
          <SecaoDePagina titulo="O negócio" descricao="O que o cliente respondeu no onboarding.">
            <Card className="flex flex-col gap-3">
              <Linha rotulo="Nome" valor={conta.nome} />
              <Linha rotulo="Segmento" valor={conta.segmento} />
              <Linha rotulo="Cidade" valor={conta.cidade} />
              <Linha rotulo="Verba declarada no ciclo" valor={conta.verbaMensal} />
              {/* Instagram e WhatsApp são opcionais no modelo: quem não
                  informou não vira uma linha com travessão, some. Campo vazio
                  num contexto de agente parece dado faltando quando é dado
                  que nunca existiu. */}
              {marca?.instagram !== undefined ? (
                <Linha rotulo="Instagram" valor={marca.instagram} />
              ) : null}
              {marca?.whatsapp !== undefined ? (
                <Linha rotulo="WhatsApp" valor={marca.whatsapp} />
              ) : null}
            </Card>
          </SecaoDePagina>

          {marca !== undefined ? (
            <SecaoDePagina
              titulo="Como o agente deve falar"
              descricao="Os dois textos que mais influenciam o que sai escrito no anúncio."
            >
              <div className="flex flex-col gap-4">
                <Card className="flex flex-col gap-2">
                  <TituloDeCard como="h3">Tom de voz</TituloDeCard>
                  <p className="max-w-[68ch] text-corpo text-ink">{marca.tomDeVoz}</p>
                </Card>

                <Card className="flex flex-col gap-2">
                  <TituloDeCard como="h3">Público</TituloDeCard>
                  <p className="max-w-[68ch] text-corpo text-ink">{marca.publico}</p>
                </Card>
              </div>
            </SecaoDePagina>
          ) : null}

          {ofertas.length > 0 ? (
            <SecaoDePagina
              titulo="O que o cliente vende"
              descricao="É daqui que sai o produto de cada campanha."
            >
              <div className="flex flex-col gap-3">
                {ofertas.map((oferta) => (
                  <Card key={oferta.id} className="flex flex-wrap items-baseline gap-x-4 gap-y-2">
                    <TituloDeCard como="h3">{oferta.nome}</TituloDeCard>
                    <Selo tom="neutro">{oferta.tipo === 'produto' ? 'Produto' : 'Serviço'}</Selo>
                    <span className="ml-auto text-corpo text-ink tabular-nums">{oferta.preco}</span>
                    <p className="w-full max-w-[68ch] text-apoio text-muted">{oferta.descricao}</p>
                  </Card>
                ))}
              </div>
            </SecaoDePagina>
          ) : null}
        </>
      )}
    </div>
  );
}

/** Par rótulo/valor numa `<dl>` — é descrição, não tabela de duas colunas. */
function Linha({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line pb-3 last:border-b-0 last:pb-0">
      <span className="text-apoio text-muted">{rotulo}</span>
      <span className="text-corpo text-ink">{valor}</span>
    </div>
  );
}
