'use client';

import Link from 'next/link';
import { useEffect, useState, useTransition } from 'react';
import {
  Alerta,
  BotaoDoGoogle,
  Campo,
  Logotipo,
  Quiz,
  mascaraDeDocumento,
  mascaraDeTelefone,
  type PassoDoQuiz,
} from '@marketize/ui';
import { conversaCom } from '@marketize/core/conversa';
import { concluirCadastroPeloSite, conferirCodigo, enviarCodigo } from './acoes';

/** Quanto esperar antes de deixar reenviar — o reenvio invalida o código anterior (ADR-0015 §3). */
const ESPERA_PARA_REENVIAR = 60;

/**
 * Os passos do cadastro pelo site.
 *
 * 1. Nome e e-mail, ou o Google.
 * 2. O nome, só se o Google não trouxe.
 * 3. O WhatsApp, e o código que chega nele — **a conta só nasce depois do código**:
 *    o número verificado é a identidade (ADR-0014).
 * 4. O negócio e o CPF ou CNPJ — o mesmo que o cadastro pelo link do agente
 *    pede (ADR-0014 §3), porque é o que a cobrança da taxa exige.
 *
 * O Google aparece só com `googleLigado`: enquanto o login com o Google não
 * existe, um botão que responde "ainda não" é pior que nenhum botão.
 */
export function Assistente({
  googleLigado,
  numeroDoAgente,
}: {
  googleLigado: boolean;
  numeroDoAgente: string | undefined;
}) {
  const [doGoogle, setDoGoogle] = useState<{ email: string; nome: string } | undefined>();
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [telefone, setTelefone] = useState('');
  const [codigo, setCodigo] = useState('');
  const [negocio, setNegocio] = useState('');
  const [documento, setDocumento] = useState('');
  const [erro, setErro] = useState<string | undefined>();
  const [reenviarEm, setReenviarEm] = useState(0);
  const [concluido, setConcluido] = useState(false);
  const [enviando, iniciarEnvio] = useTransition();

  useEffect(() => {
    if (reenviarEm <= 0) return;
    const id = window.setTimeout(() => setReenviarEm(reenviarEm - 1), 1000);
    return () => window.clearTimeout(id);
  }, [reenviarEm]);

  if (concluido)
    return <Pronto numeroDoAgente={numeroDoAgente} nome={nome || doGoogle?.nome || ''} />;

  const mudar = (definir: (valor: string) => void) => (valor: string) => {
    setErro(undefined);
    definir(valor);
  };

  const mandarCodigo = async () => {
    const resultado = await enviarCodigo(telefone);
    if (!resultado.ok) {
      setErro(resultado.mensagem);
      return false;
    }
    setCodigo('');
    setReenviarEm(ESPERA_PARA_REENVIAR);
    return true;
  };

  const passos: PassoDoQuiz[] = [
    {
      id: 'identidade',
      titulo: 'Crie sua conta na Marketize',
      apoio: 'É de graça. Você só paga quando decidir anunciar.',
      pronto: doGoogle !== undefined || (nome.trim().length > 1 && /.+@.+\..+/.test(email.trim())),
      conteudo: (
        <div className="flex flex-col gap-5">
          {googleLigado ? (
            <BotaoDoGoogle
              onClick={() => {
                setErro(undefined);
                // O retorno do Google preenche `doGoogle` quando a rota
                // `/google/retorno` existir (tasks/todo.md).
                setDoGoogle(undefined);
              }}
            />
          ) : null}
          {doGoogle !== undefined ? (
            <p className="text-corpo text-ink">
              Conectado como <span className="font-medium">{doGoogle.email}</span>.{' '}
              <button
                type="button"
                className="font-medium text-signal-600 foco-visivel"
                onClick={() => setDoGoogle(undefined)}
              >
                Usar outro jeito
              </button>
            </p>
          ) : (
            <>
              {googleLigado ? (
                <p className="text-apoio text-muted">ou com seu nome e e-mail</p>
              ) : null}
              <Campo
                rotulo="Seu nome"
                value={nome}
                onChange={(evento) => mudar(setNome)(evento.target.value)}
                autoComplete="name"
                required
              />
              <Campo
                rotulo="E-mail"
                type="email"
                value={email}
                onChange={(evento) => mudar(setEmail)(evento.target.value)}
                autoComplete="email"
                inputMode="email"
                required
              />
            </>
          )}
          <p className="text-apoio text-muted">
            Já tem conta?{' '}
            <Link href="/entrar" className="font-medium text-signal-600 foco-visivel">
              Entrar
            </Link>
          </p>
        </div>
      ),
    },
    ...(doGoogle !== undefined && doGoogle.nome === ''
      ? [
          {
            id: 'nome',
            titulo: 'Como você se chama?',
            apoio: 'O Google não informou o seu nome. É assim que o agente vai te chamar.',
            pronto: nome.trim().length > 1,
            conteudo: (
              <Campo
                rotulo="Seu nome"
                value={nome}
                onChange={(evento) => mudar(setNome)(evento.target.value)}
                autoComplete="name"
                rotuloOculto
                required
                autoFocus
              />
            ),
          },
        ]
      : []),
    {
      id: 'telefone',
      titulo: 'Qual é o seu WhatsApp?',
      apoio:
        'É por ele que o agente fala com você. Vamos mandar um código para confirmar que o número é seu.',
      pronto: telefone.replace(/\D/g, '').length >= 10,
      rotuloDoBotao: 'Enviar código',
      antesDeAvancar: mandarCodigo,
      conteudo: (
        <Campo
          rotulo="WhatsApp com DDD"
          value={telefone}
          onChange={(evento) => mudar(setTelefone)(mascaraDeTelefone(evento.target.value))}
          inputMode="tel"
          autoComplete="tel-national"
          rotuloOculto
          required
          autoFocus
        />
      ),
    },
    {
      id: 'codigo',
      titulo: 'Digite o código',
      apoio: `Mandamos 6 números para ${telefone} pelo WhatsApp da Marketize.`,
      pronto: codigo.length === 6,
      rotuloDoBotao: 'Confirmar',
      antesDeAvancar: async () => {
        const resultado = await conferirCodigo(telefone, codigo);
        if (!resultado.ok) setErro(resultado.mensagem);
        return resultado.ok;
      },
      conteudo: (
        <Campo
          rotulo="Código de 6 números"
          value={codigo}
          // Aceita colar "123 456" ou "123-456": fica só com os números.
          onChange={(evento) =>
            mudar(setCodigo)(evento.target.value.replace(/\D/g, '').slice(0, 6))
          }
          inputMode="numeric"
          autoComplete="one-time-code"
          className="tabular-nums tracking-widest"
          rotuloOculto
          required
          autoFocus
        />
      ),
      nota: (
        <p className="text-apoio text-muted">
          Não chegou?{' '}
          {reenviarEm > 0 ? (
            <span className="tabular-nums">Reenviar em {reenviarEm}s</span>
          ) : (
            <button
              type="button"
              className="font-medium text-signal-600 foco-visivel"
              onClick={() => void mandarCodigo()}
            >
              Reenviar código
            </button>
          )}
          . O número está errado? Volte um passo.
        </p>
      ),
    },
    {
      id: 'negocio',
      titulo: 'E o seu negócio?',
      apoio:
        'O CPF (ou o CNPJ, se tiver) é o que a cobrança da taxa exige. Você só paga quando decidir anunciar.',
      pronto: negocio.trim().length > 1 && [11, 14].includes(documento.replace(/\D/g, '').length),
      conteudo: (
        <div className="flex flex-col gap-5">
          <Campo
            rotulo="Nome do negócio"
            value={negocio}
            onChange={(evento) => mudar(setNegocio)(evento.target.value)}
            autoComplete="organization"
            required
            autoFocus
          />
          <Campo
            rotulo="CPF ou CNPJ"
            value={documento}
            onChange={(evento) => mudar(setDocumento)(mascaraDeDocumento(evento.target.value))}
            inputMode="numeric"
            autoComplete="off"
            required
          />
        </div>
      ),
    },
  ];

  return (
    <Quiz
      passos={passos}
      marca={<Logotipo />}
      rotuloDoFim="Concluir"
      enviando={enviando}
      rodape={erro !== undefined ? <Alerta tom="erro">{erro}</Alerta> : null}
      aoConcluir={() => {
        iniciarEnvio(async () => {
          const dados = new FormData();
          dados.set('nome', nome || doGoogle?.nome || '');
          dados.set('email', doGoogle?.email ?? email);
          dados.set('telefone', telefone);
          dados.set('negocio', negocio);
          dados.set('documento', documento);
          const resultado = await concluirCadastroPeloSite(dados);
          if (resultado.ok) setConcluido(true);
          else setErro(resultado.mensagem);
        });
      }}
    />
  );
}

/** Depois do cadastro, o caminho é a conversa — o produto é o agente (ADR-0013). */
function Pronto({ numeroDoAgente, nome }: { numeroDoAgente: string | undefined; nome: string }) {
  const primeiro = nome.trim().split(/\s+/)[0] ?? '';
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-8 bg-paper px-6 py-12">
      <Logotipo />
      <div className="flex max-w-(--medida-largura-de-leitura) flex-col items-center gap-3 text-center">
        <h1 className="text-titulo-de-pagina font-semibold text-ink">
          {primeiro === '' ? 'Sua conta está pronta' : `Pronto, ${primeiro}!`}
        </h1>
        <p className="text-corpo text-muted">
          Agora é com o agente: mande um oi no WhatsApp e conte o que o seu negócio vende.
        </p>
      </div>
      <div className="flex w-full max-w-sm flex-col gap-3">
        {numeroDoAgente !== undefined ? (
          <a
            href={conversaCom(numeroDoAgente, 'Oi! Acabei de criar minha conta.')}
            className="inline-flex items-center justify-center rounded-controle bg-signal-600 px-6 py-3 text-corpo font-medium text-paper transition-colors duration-(--movimento-rapido) ease-out hover:bg-signal-700 active:bg-signal-800 foco-visivel"
          >
            Abrir conversa com o agente
          </a>
        ) : null}
        <Link
          href="/"
          className="inline-flex items-center justify-center rounded-controle border border-line-strong px-6 py-3 text-corpo font-medium text-ink foco-visivel"
        >
          Ir para o painel
        </Link>
      </div>
    </main>
  );
}
