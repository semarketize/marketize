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
import { PRAZO_DE_RESPOSTA, TIPOS_DE_PEDIDO } from '../tipos-de-pedido';

/**
 * O formulário de solicitação em página inteira — RF-10 e §5.
 *
 * A taxonomia vive em `../tipos-de-pedido`, compartilhada com o botão de ajuda
 * que flutua sobre todas as telas: são dois caminhos para o mesmo pedido, e
 * duas listas divergiriam no primeiro ajuste de texto.
 */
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
          opcoes={[...TIPOS_DE_PEDIDO]}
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

        <p className="text-apoio text-muted">{PRAZO_DE_RESPOSTA}</p>
      </div>
    </div>
  );
}
