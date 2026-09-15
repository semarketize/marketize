'use client';

import { useState } from 'react';
import {
  Alerta,
  AreaDeTexto,
  Botao,
  Card,
  EnvioDeArquivo,
  Seletor,
  type ArquivoEscolhido,
} from '@marketize/ui';

/**
 * O formulário de solicitação — RF-10 e docs/design-system.md §5.
 *
 * O tipo é um seletor com rótulos em linguagem de cliente, não de sistema:
 * "Trocar a foto do anúncio", não "alterar_criativo". O §5 é explícito — a
 * pessoa não precisa saber o nome técnico de nada, e obrigá-la a escolher
 * entre termos que ela não usa é onde o pedido não é aberto.
 *
 * "Outra coisa" fecha a lista de propósito. Uma taxonomia sem escape empurra
 * a pessoa a escolher errado, e um pedido classificado errado custa mais para
 * a operação do que um pedido sem classificação.
 */
const TIPOS = [
  { valor: '', rotulo: 'Escolha o que mais se parece' },
  { valor: 'criativo', rotulo: 'Trocar a foto ou o vídeo do anúncio' },
  { valor: 'verba', rotulo: 'Mudar quanto estou investindo' },
  { valor: 'pausar', rotulo: 'Pausar ou retomar uma campanha' },
  { valor: 'publico', rotulo: 'Mudar quem vê o anúncio' },
  { valor: 'conexao', rotulo: 'Problema com a conta de anúncios' },
  { valor: 'outro', rotulo: 'Outra coisa' },
];

export function Formulario() {
  const [tipo, setTipo] = useState('');
  const [descricao, setDescricao] = useState('');
  const [anexos, setAnexos] = useState<ArquivoEscolhido[]>([]);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const enviar = () => {
    setEnviando(true);
    setErro(null);
    window.setTimeout(() => {
      setEnviando(false);
      setErro('O envio ainda não está ligado. Falta o módulo de solicitações, que é a Fase 2.');
    }, 500);
  };

  return (
    <div className="flex max-w-(--medida-largura-de-leitura) flex-col gap-6">
      {erro !== null ? <Alerta tom="erro">{erro}</Alerta> : null}

      <Card className="flex flex-col gap-6">
        <Seletor
          rotulo="Do que se trata"
          apoio="Serve para a gente encaminhar mais rápido. Se nada encaixar, escolha “Outra coisa”."
          opcoes={TIPOS}
          value={tipo}
          onChange={(e) => setTipo(e.target.value)}
          required
        />

        <AreaDeTexto
          rotulo="O que você precisa"
          apoio="Escreva do seu jeito, como falaria com alguém do balcão. Quanto mais concreto, menos ida e volta."
          placeholder="As fotos da vitrine estão velhas, tirei umas novas ontem de manhã. Dá para usar essas no lugar?"
          required
          limite={1000}
          escrito={descricao.length}
          value={descricao}
          onChange={(e) => setDescricao(e.target.value)}
        />

        <EnvioDeArquivo
          rotulo="Anexos"
          apoio="Foto, vídeo ou print do que você está vendo. Ajuda quando é mais fácil mostrar que explicar."
          arquivos={anexos}
          aoEscolher={(arquivos) =>
            setAnexos((atuais) => [
              ...atuais,
              ...arquivos.map((arquivo, indice): ArquivoEscolhido => {
                const base = { id: `${arquivo.name}-${String(atuais.length + indice)}`, arquivo };
                return arquivo.type.startsWith('image/')
                  ? { ...base, previa: URL.createObjectURL(arquivo) }
                  : base;
              }),
            ])
          }
          aoRemover={(id) => setAnexos((atuais) => atuais.filter((a) => a.id !== id))}
        />
      </Card>

      <div className="flex flex-wrap items-center gap-4">
        {/*
          "Enviar solicitação", não "Enviar" — o §5 lista esse par exato como
          exemplo: o botão diz o que acontece, não o gesto que a pessoa faz.
        */}
        <Botao
          variante="primaria"
          tamanho="lg"
          carregando={enviando}
          onClick={enviar}
          disabled={tipo === '' || descricao.trim() === ''}
        >
          Enviar solicitação
        </Botao>

        <p className="text-apoio text-muted">Resposta em menos de 4 horas úteis.</p>
      </div>
    </div>
  );
}
