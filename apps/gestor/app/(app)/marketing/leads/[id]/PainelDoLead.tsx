'use client';

import { useState, useTransition } from 'react';
import {
  AreaDeTexto,
  Botao,
  Campo,
  Card,
  GrupoDeOpcoes,
  Icone,
  Modal,
  SecaoDePagina,
  Selo,
  cn,
  useAvisos,
} from '@marketize/ui';
import { Adicionar, Confirmar, Fechar } from '@marketize/ui/icones';
import { anotar, aplicarEtiqueta, novaLista, removerEtiqueta } from '../acoes';

type Etiqueta = { id: string; nome: string; cor: string };
type TomDeSelo = 'neutro' | 'pendente' | 'aprovado' | 'rejeitado' | 'automatico';

const CORES: Array<{ valor: TomDeSelo; rotulo: string }> = [
  { valor: 'neutro', rotulo: 'Cinza' },
  { valor: 'pendente', rotulo: 'Esperando' },
  { valor: 'aprovado', rotulo: 'Bom' },
  { valor: 'rejeitado', rotulo: 'Ruim' },
  { valor: 'automatico', rotulo: 'Destaque' },
];

/**
 * Organizar e registrar — as duas coisas que o operador faz com um lead.
 *
 * **As listas são alternadores, não um formulário com salvar.** Pôr alguém
 * numa lista é uma decisão de um segundo tomada enquanto se fala ao telefone;
 * exigir "salvar" depois de marcar três caixas é onde a marcação se perde.
 * Cada toque grava e avisa.
 *
 * A nota é o contrário: é texto pensado, e tem botão — salvar a cada tecla
 * encheria a auditoria de uma linha por letra.
 */
export function PainelDoLead({
  leadId,
  etiquetasDoLead,
  todasAsEtiquetas,
  observacao,
}: {
  leadId: string;
  etiquetasDoLead: Etiqueta[];
  todasAsEtiquetas: Etiqueta[];
  observacao: string | null;
}) {
  const avisar = useAvisos();
  const [trabalhando, iniciar] = useTransition();
  const [nota, setNota] = useState(observacao ?? '');
  const [criando, setCriando] = useState(false);
  const [nomeNovo, setNomeNovo] = useState('');
  const [corNova, setCorNova] = useState<TomDeSelo>('neutro');

  const marcadas = new Set(etiquetasDoLead.map((e) => e.id));

  function alternar(etiqueta: Etiqueta) {
    const tinha = marcadas.has(etiqueta.id);
    iniciar(async () => {
      const resultado = tinha
        ? await removerEtiqueta(leadId, etiqueta.id)
        : await aplicarEtiqueta(leadId, etiqueta.id);

      avisar(
        resultado.ok
          ? {
              tom: 'sucesso',
              mensagem: tinha ? `Fora de "${etiqueta.nome}"` : `Em "${etiqueta.nome}"`,
            }
          : { tom: 'atencao', mensagem: 'Não deu para mexer na lista', detalhe: resultado.porque },
      );
    });
  }

  return (
    <>
      <SecaoDePagina
        titulo="Listas"
        descricao="Para separar quem ligar primeiro, quem já foi atendido, quem pediu para chamar depois."
      >
        <Card className="flex flex-col gap-4">
          <div className="flex flex-wrap gap-2">
            {todasAsEtiquetas.map((etiqueta) => {
              const dentro = marcadas.has(etiqueta.id);
              return (
                <button
                  key={etiqueta.id}
                  type="button"
                  onClick={() => alternar(etiqueta)}
                  disabled={trabalhando}
                  aria-pressed={dentro}
                  className={cn(
                    'alvo-de-toque inline-flex h-8 items-center gap-2 rounded-controle px-3 text-apoio',
                    'transition-colors duration-(--movimento-rapido) ease-out foco-visivel',
                    'disabled:opacity-60',
                    dentro
                      ? 'bg-signal-100 font-medium text-signal-800'
                      : 'border border-line-strong bg-paper text-ink hover:bg-mist',
                  )}
                >
                  {/*
                    O estado não é só cor: o ✓ entra quando está dentro. Cor
                    sozinha nunca carrega estado (§4), e numa fileira de chips
                    coloridos é onde isso mais se esquece.
                  */}
                  <Icone de={dentro ? Confirmar : Adicionar} tamanho="inline" />
                  {etiqueta.nome}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setCriando(true)}
              className="alvo-de-toque inline-flex h-8 items-center gap-2 rounded-controle border border-dashed border-line-strong px-3 text-apoio text-muted hover:bg-mist foco-visivel"
            >
              <Icone de={Adicionar} tamanho="inline" />
              Nova lista
            </button>
          </div>

          {etiquetasDoLead.length > 0 ? (
            <p className="flex flex-wrap items-center gap-2 text-apoio text-muted">
              Está em:
              {etiquetasDoLead.map((e) => (
                <Selo key={e.id} tom={tomDe(e.cor)}>
                  {e.nome}
                </Selo>
              ))}
            </p>
          ) : (
            <p className="text-apoio text-muted">Este lead não está em nenhuma lista.</p>
          )}
        </Card>
      </SecaoDePagina>

      <SecaoDePagina
        titulo="Anotação"
        descricao="O que foi combinado com essa pessoa. Fica para quem pegar o contato depois de você."
      >
        <Card className="flex flex-col items-start gap-4">
          <AreaDeTexto
            rotulo="O que aconteceu"
            apoio="A auditoria registra que você anotou, e nunca o que foi escrito aqui."
            rows={4}
            value={nota}
            onChange={(evento) => setNota(evento.target.value)}
            placeholder="Ligou terça, pediu para chamar depois das 18h."
          />
          <Botao
            variante="primaria"
            carregando={trabalhando}
            disabled={nota === (observacao ?? '')}
            onClick={() =>
              iniciar(async () => {
                const resultado = await anotar(leadId, nota);
                avisar(
                  resultado.ok
                    ? { tom: 'sucesso', mensagem: 'Anotação salva' }
                    : {
                        tom: 'atencao',
                        mensagem: 'Não deu para salvar',
                        detalhe: resultado.porque,
                      },
                );
              })
            }
          >
            Salvar anotação
          </Botao>
        </Card>
      </SecaoDePagina>

      <Modal
        aberto={criando}
        aoFechar={() => setCriando(false)}
        titulo="Nova lista"
        descricao="As listas valem para todos os leads, não só para este."
        fecharNoBackdrop={false}
        acoes={
          <>
            <Botao variante="fantasma" onClick={() => setCriando(false)}>
              <Icone de={Fechar} tamanho="acao" />
              Cancelar
            </Botao>
            <Botao
              variante="primaria"
              carregando={trabalhando}
              disabled={nomeNovo.trim().length < 2}
              onClick={() =>
                iniciar(async () => {
                  const resultado = await novaLista(nomeNovo, corNova);
                  if (resultado.ok) {
                    setCriando(false);
                    setNomeNovo('');
                    avisar({ tom: 'sucesso', mensagem: `Lista "${nomeNovo.trim()}" criada` });
                    return;
                  }
                  avisar({
                    tom: 'atencao',
                    mensagem: 'Não deu para criar',
                    detalhe: resultado.porque,
                  });
                })
              }
            >
              Criar lista
            </Botao>
          </>
        }
      >
        <div className="flex flex-col gap-5">
          <Campo
            rotulo="Nome da lista"
            placeholder="Ex.: ligar primeiro"
            value={nomeNovo}
            onChange={(evento) => setNomeNovo(evento.target.value)}
            required
            autoFocus
          />
          <GrupoDeOpcoes
            rotulo="Cor"
            colunas={2}
            opcoes={CORES.map((c) => ({ valor: c.valor, rotulo: c.rotulo }))}
            valor={corNova}
            aoEscolher={(valor) => setCorNova(valor as TomDeSelo)}
          />
        </div>
      </Modal>
    </>
  );
}

function tomDe(cor: string): TomDeSelo {
  const conhecidas: TomDeSelo[] = ['neutro', 'pendente', 'aprovado', 'rejeitado', 'automatico'];
  return conhecidas.find((c) => c === cor) ?? 'neutro';
}
