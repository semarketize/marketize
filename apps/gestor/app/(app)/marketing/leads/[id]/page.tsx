import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Alerta, CabecalhoDePagina, Card, Icone, SecaoDePagina, Selo, elo } from '@marketize/ui';
import { Conversa, Gerenciagram } from '@marketize/ui/icones';
import { conversaCom } from '@marketize/core/conversa';
import {
  etiquetas as listarEtiquetas,
  ROTULO_DO_ESTADO,
  TOM_DO_ESTADO,
  umLead,
} from '../../../../_dados/leads';
import { PainelDoLead } from './PainelDoLead';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const lead = await umLead((await params).id);
  return { title: lead === undefined ? 'Lead · Gestor' : `${lead.nome} · Leads · Gestor` };
}

/**
 * Um lead, e o que dá para fazer com ele.
 *
 * A ordem é a do trabalho: primeiro falar — o botão da conversa é o primeiro
 * controle da tela, porque é o que a pessoa veio fazer —, depois organizar
 * (listas) e por último registrar (a nota).
 *
 * **Os dados do lead são somente leitura.** O que está aqui foi a pessoa que
 * escreveu sobre o próprio negócio; um operador corrigindo em silêncio muda o
 * que a lista diz sem rastro de quem mudou. Se o número estiver errado, o
 * caminho é a pessoa preencher de novo — e o `enviado_vezes` vai contar.
 */
export default async function UmLead({ params }: { params: Promise<{ id: string }> }) {
  const lead = await umLead((await params).id);
  if (lead === undefined) notFound();

  const todas = await listarEtiquetas();

  return (
    <div className="flex flex-col gap-10">
      <CabecalhoDePagina
        titulo={lead.nome}
        descricao={`${lead.negocio} · ${lead.segmento} · entrou em ${lead.quando}`}
      />

      <div className="flex flex-wrap items-center gap-3">
        <Selo tom={TOM_DO_ESTADO[lead.estado]}>{ROTULO_DO_ESTADO[lead.estado]}</Selo>
        <Selo tom="neutro">Veio de {lead.origem}</Selo>
        {lead.enviadoVezes > 1 ? (
          <Selo tom="neutro">Preencheu {lead.enviadoVezes} vezes</Selo>
        ) : null}
        {lead.suspeito ? <Selo tom="rejeitado">Entrou numa enxurrada</Selo> : null}
      </div>

      {lead.estado === 'cliente' ? (
        <Alerta tom="informacao">
          Este lead já virou cliente — ele tem conta na plataforma. A gestão do negócio dele
          acontece em Contas, não aqui.
        </Alerta>
      ) : null}

      <SecaoDePagina
        titulo="Falar com essa pessoa"
        descricao="O produto é a conversa no WhatsApp. Daqui ela começa com a mensagem já escrita."
      >
        <Card className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <a
              href={conversaCom(lead.telefone, `Oi, ${primeiro(lead.nome)}! Aqui é da Marketize.`)}
              target="_blank"
              rel="noreferrer noopener"
              className="inline-flex items-center justify-center gap-2 rounded-controle bg-signal-600 px-5 py-2.5 text-corpo font-medium text-paper transition-colors duration-(--movimento-rapido) ease-out hover:bg-signal-700 active:bg-signal-800 foco-visivel"
            >
              <Icone de={Conversa} tamanho="acao" />
              Abrir conversa no WhatsApp
            </a>
            <span className="text-corpo text-muted tabular-nums">{lead.telefoneLegivel}</span>
          </div>

          {lead.instagram !== null ? (
            <a
              href={`https://instagram.com/${lead.instagram}`}
              target="_blank"
              rel="noreferrer noopener"
              className={`${elo} inline-flex w-fit items-center gap-2`}
            >
              <Icone de={Gerenciagram} tamanho="inline" />@{lead.instagram}
            </a>
          ) : (
            <p className="text-apoio text-muted">
              Não informou o Instagram. Sem ele o criativo não pode usar publicação existente
              (ADR-0012).
            </p>
          )}
        </Card>
      </SecaoDePagina>

      <PainelDoLead
        leadId={lead.id}
        etiquetasDoLead={lead.etiquetas}
        todasAsEtiquetas={todas}
        observacao={lead.observacao}
      />

      <div>
        <Link href="/marketing/leads" className={elo}>
          Voltar para a lista
        </Link>
      </div>
    </div>
  );
}

function primeiro(nome: string): string {
  return nome.trim().split(/\s+/)[0] ?? nome;
}

export const dynamic = 'force-dynamic';
