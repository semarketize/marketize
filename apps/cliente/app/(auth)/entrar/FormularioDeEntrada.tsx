'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { Alerta, Botao, Campo, CampoDeSenha, Icone, elo } from '@marketize/ui';
import { Seguir } from '@marketize/ui/icones';
import { MarcaGoogle } from './MarcaGoogle';

// T0.11 e T0.12 ainda não existem: não há port de auth nem provedor
// configurado. O formulário está completo e validado; falta o outro lado.
// Erro honesto é melhor que sucesso falso — a pessoa que testa precisa saber
// que não entrou de verdade, e vale igual para o caminho do Google.
const AINDA_NAO_LIGADO =
  'A autenticação ainda não está ligada. Falta o port de auth (T0.11) e o provedor.';

export function FormularioDeEntrada() {
  const [enviando, setEnviando] = useState(false);
  const [entrandoComGoogle, setEntrandoComGoogle] = useState(false);
  const [erro, setErro] = useState<string | undefined>(undefined);

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setEnviando(true);
    setErro(undefined);

    await new Promise((resolve) => setTimeout(resolve, 400));
    setErro(AINDA_NAO_LIGADO);
    setEnviando(false);
  }

  async function entrarComGoogle() {
    setEntrandoComGoogle(true);
    setErro(undefined);

    await new Promise((resolve) => setTimeout(resolve, 400));
    setErro(AINDA_NAO_LIGADO);
    setEntrandoComGoogle(false);
  }

  // Um caminho de cada vez. Sem isto, clicar no Google enquanto a senha está
  // em voo dispararia duas tentativas de sessão concorrentes.
  const ocupado = enviando || entrandoComGoogle;

  return (
    <div className="flex flex-col gap-6">
      <form onSubmit={enviar} className="flex flex-col gap-4" noValidate={false}>
        <Campo
          rotulo="E-mail"
          name="email"
          type="email"
          autoComplete="email"
          required
          placeholder="voce@seunegocio.com.br"
        />

        <div className="flex flex-col gap-2">
          <CampoDeSenha name="senha" autoComplete="current-password" required />

          {/*
            Logo abaixo do campo, e à esquerda como todo o resto. A convenção
            de jogá-lo para a direita é comum e não vale a exceção: quem
            procura este link já errou a senha e está varrendo a coluna de
            cima a baixo pela margem esquerda, que é onde cada rótulo começa.
            Na margem oposta ele fica fora dessa varredura.
          */}
          <p className="text-apoio">
            <Link href="/esqueci-senha" className={elo}>
              Esqueci a senha
            </Link>
          </p>
        </div>

        {/*
          O erro mora entre os campos e o botão, que é onde o olho volta
          depois de um envio que não deu certo. No fim do bloco ele ficaria
          abaixo do Google, longe do que falhou.
        */}
        {erro !== undefined ? <Alerta tom="erro">{erro}</Alerta> : null}

        <Botao
          type="submit"
          variante="primaria"
          tamanho="lg"
          carregando={enviando}
          disabled={ocupado}
          className="w-full"
        >
          Entrar
          {/* Sem rótulo no ícone: a seta repete em forma o que "Entrar" diz. */}
          <Icone de={Seguir} tamanho="acao" />
        </Botao>
      </form>

      {/*
        `aria-hidden` na régua inteira. Ela separa duas opções que já se
        nomeiam sozinhas — "Entrar" e "Continuar com Google" —, e um "ou"
        solto anunciado entre dois botões é ruído, não estrutura.
      */}
      <div aria-hidden className="flex items-center gap-4">
        <span className="h-px flex-1 bg-line" />
        <span className="text-apoio text-muted">ou</span>
        <span className="h-px flex-1 bg-line" />
      </div>

      {/*
        Secundária, e depois da senha. O §2 admite **uma** ação primária por
        tela, e ela é entrar com a credencial que o produto de fato emite —
        RF-01. O Google é atalho, e atalho não compete em peso com o caminho
        principal.
      */}
      <Botao
        type="button"
        variante="secundaria"
        tamanho="lg"
        onClick={entrarComGoogle}
        carregando={entrandoComGoogle}
        disabled={ocupado}
        className="w-full"
      >
        <MarcaGoogle />
        Continuar com Google
      </Botao>
    </div>
  );
}
