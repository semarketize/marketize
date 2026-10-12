'use client';

import Link from 'next/link';
import { useEffect, useState, useTransition } from 'react';
import {
  Alerta,
  BotaoDoGoogle,
  Campo,
  CampoDeCodigo,
  GrupoDeOpcoes,
  Icone,
  Logotipo,
  Quiz,
  mascaraDeDocumento,
  mascaraDeTelefone,
  type PassoDoQuiz,
} from '@marketize/ui';
import { Confirmar } from '@marketize/ui/icones';
import { conversaCom } from '@marketize/core/conversa';
import { documentoValido, type TipoDeDocumento } from '@marketize/core/documento';
import {
  concluirCadastroPeloSite,
  concluirCadastroPorConvite,
  conferirCodigo,
  enviarCodigo,
} from './acoes';

/** Quanto esperar antes de deixar reenviar — o reenvio invalida o código anterior (ADR-0015 §3). */
const ESPERA_PARA_REENVIAR = 60;

/** Quem chegou pelo link do agente: o número já está provado pelo próprio WhatsApp. */
export type Convite = { codigo: string; nome: string; telefone: string };

/**
 * O cadastro — **uma tela só para as duas portas** (12/10/2026). Quem vem do
 * site prova o número com o código; quem vem do link do agente já provou, e
 * pula direto para o negócio.
 *
 *   site:    você → WhatsApp → código → ✓ confirmado → negócio
 *   convite: você → negócio
 *
 * O ✓ depois do código é de propósito: a parte difícil acabou, e o que falta
 * aparece como "falta pouco". A conta só nasce no fim, com o documento —
 * `users` nunca existe pela metade (ADR-0014) —, então a comemoração é do
 * WhatsApp confirmado, e não de uma conta que ainda não existe.
 *
 * Cada campo diz o que pôr e mostra um exemplo, e abre o teclado certo:
 * número para telefone, código e documento; e-mail para o e-mail.
 */
export function Assistente({
  googleLigado,
  numeroDoAgente,
  convite,
}: {
  googleLigado: boolean;
  numeroDoAgente: string | undefined;
  convite?: Convite | undefined;
}) {
  const [nome, setNome] = useState(convite?.nome ?? '');
  const [email, setEmail] = useState('');
  const [telefone, setTelefone] = useState('');
  const [codigo, setCodigo] = useState('');
  const [erroDoCodigo, setErroDoCodigo] = useState<string | undefined>();
  const [negocio, setNegocio] = useState('');
  const [tipo, setTipo] = useState<TipoDeDocumento | ''>('');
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

  if (concluido) return <Pronto numeroDoAgente={numeroDoAgente} nome={nome} />;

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
    setErroDoCodigo(undefined);
    setReenviarEm(ESPERA_PARA_REENVIAR);
    return true;
  };

  const digitosDoDocumento = documento.replace(/\D/g, '');
  const tamanhoDoDocumento = tipo === 'cnpj' ? 14 : 11;
  const documentoCompleto = tipo !== '' && digitosDoDocumento.length === tamanhoDoDocumento;
  const documentoConfere = documentoCompleto && documentoValido(documento, tipo);
  const emailConfere = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim());

  const passoVoce: PassoDoQuiz = {
    id: 'voce',
    titulo: convite === undefined ? 'Vamos criar sua conta' : `Oi${primeiro(nome)}! Falta pouco`,
    apoio:
      convite === undefined
        ? 'É grátis e leva um minuto. Você só paga quando decidir anunciar.'
        : `O seu WhatsApp ${mascaraDeTelefone(convite.telefone)} já está confirmado pelo link. São só dois passos rápidos.`,
    pronto: nome.trim().length > 1 && emailConfere,
    conteudo: (
      <div className="flex flex-col gap-5">
        {googleLigado && convite === undefined ? (
          <>
            <BotaoDoGoogle onClick={() => setErro(undefined)} />
            <p className="text-apoio text-muted">ou com seu nome e e-mail</p>
          </>
        ) : null}
        <Campo
          rotulo="Seu nome"
          apoio="É assim que o agente vai te chamar."
          placeholder="Ex.: Maria Silva"
          value={nome}
          onChange={(evento) => mudar(setNome)(evento.target.value)}
          autoComplete="name"
          autoCapitalize="words"
          enterKeyHint="next"
          required
          autoFocus
        />
        <Campo
          rotulo="Seu e-mail"
          apoio="Só para mandar os recibos. Nada de propaganda."
          placeholder="Ex.: maria@gmail.com"
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          value={email}
          onChange={(evento) => mudar(setEmail)(evento.target.value)}
          erro={
            email.trim().length > 4 && !emailConfere && email.includes('@')
              ? 'Confira o e-mail: falta algo depois do @, como "gmail.com".'
              : undefined
          }
          enterKeyHint="next"
          required
        />
        {convite === undefined ? (
          <p className="text-apoio text-muted">
            Já tem conta?{' '}
            <Link href="/entrar" className="font-medium text-signal-600 foco-visivel">
              Entrar
            </Link>
          </p>
        ) : null}
      </div>
    ),
  };

  const passosDoNumero: PassoDoQuiz[] =
    convite !== undefined
      ? []
      : [
          {
            id: 'whatsapp',
            titulo: 'Qual é o seu WhatsApp?',
            apoio:
              'É por ele que o agente vai falar com você. Vamos mandar um código de 6 números para confirmar que o número é seu.',
            pronto: telefone.replace(/\D/g, '').length >= 10,
            rotuloDoBotao: 'Enviar código',
            antesDeAvancar: mandarCodigo,
            conteudo: (
              <Campo
                rotulo="WhatsApp com DDD"
                apoio="Pode escrever do seu jeito — com ou sem parênteses e traço."
                placeholder="Ex.: (75) 99999-9999"
                value={telefone}
                onChange={(evento) => mudar(setTelefone)(mascaraDeTelefone(evento.target.value))}
                type="tel"
                inputMode="tel"
                autoComplete="tel-national"
                enterKeyHint="send"
                required
                autoFocus
              />
            ),
          },
          {
            id: 'codigo',
            titulo: 'Digite o código',
            apoio: `Mandamos 6 números para ${telefone} numa mensagem da Marketize no WhatsApp.`,
            pronto: codigo.length === 6,
            rotuloDoBotao: 'Confirmar',
            avancarAutomatico: true,
            antesDeAvancar: async () => {
              const resultado = await conferirCodigo(telefone, codigo);
              if (!resultado.ok) {
                setErroDoCodigo(resultado.mensagem);
                return false;
              }
              return true;
            },
            conteudo: (
              <CampoDeCodigo
                rotulo="Código de 6 números"
                valor={codigo}
                aoMudar={(valor) => {
                  setErroDoCodigo(undefined);
                  setCodigo(valor);
                }}
                erro={erroDoCodigo}
              />
            ),
            nota: (
              <p className="text-apoio text-muted">
                Não chegou?{' '}
                {reenviarEm > 0 ? (
                  <span className="tabular-nums">Dá para pedir outro em {reenviarEm}s</span>
                ) : (
                  <button
                    type="button"
                    className="font-medium text-signal-600 foco-visivel"
                    onClick={() => void mandarCodigo()}
                  >
                    Mandar outro código
                  </button>
                )}
                . O número está errado? Volte um passo.
              </p>
            ),
          },
          {
            id: 'confirmado',
            titulo: 'WhatsApp confirmado!',
            pronto: true,
            rotuloDoBotao: 'Falta pouco',
            conteudo: (
              <div className="flex flex-col items-start gap-5">
                <span className="animacao-selo flex size-16 items-center justify-center rounded-full bg-signal-600 text-paper">
                  <Icone de={Confirmar} tamanho="destaque" />
                </span>
                <p className="animacao-sobe max-w-[46ch] text-corpo text-ink">
                  A parte mais chata já foi. Agora falta só o seu negócio — leva uns 20 segundos.
                </p>
              </div>
            ),
          },
        ];

  const passoNegocio: PassoDoQuiz = {
    id: 'negocio',
    titulo: 'Por último, o seu negócio',
    apoio:
      'O documento serve só para emitir a cobrança da taxa, quando você decidir anunciar. Ninguém mais vê.',
    pronto: negocio.trim().length > 1 && documentoConfere,
    conteudo: (
      <div className="flex flex-col gap-6">
        <Campo
          rotulo="Nome do negócio"
          apoio="Como os seus clientes conhecem você."
          placeholder="Ex.: Padaria Souza"
          value={negocio}
          onChange={(evento) => mudar(setNegocio)(evento.target.value)}
          autoComplete="organization"
          autoCapitalize="words"
          enterKeyHint="next"
          required
          autoFocus
        />
        <GrupoDeOpcoes
          rotulo="A cobrança sai no nome de quem?"
          colunas={2}
          opcoes={[
            { valor: 'cpf', rotulo: 'Pessoa física', descricao: 'Com o seu CPF' },
            { valor: 'cnpj', rotulo: 'Empresa', descricao: 'Com o CNPJ do negócio' },
          ]}
          valor={tipo}
          aoEscolher={(valor) => {
            setErro(undefined);
            setDocumento('');
            setTipo(valor as TipoDeDocumento);
          }}
        />
        {tipo !== '' ? (
          <div key={tipo} className="animacao-sobe">
            <Campo
              rotulo={tipo === 'cpf' ? 'Seu CPF' : 'CNPJ do negócio'}
              apoio={tipo === 'cpf' ? 'Os 11 números do CPF.' : 'Os 14 números do CNPJ.'}
              placeholder={tipo === 'cpf' ? 'Ex.: 123.456.789-00' : 'Ex.: 12.345.678/0001-90'}
              value={documento}
              onChange={(evento) =>
                mudar(setDocumento)(
                  mascaraDeDocumento(
                    evento.target.value.replace(/\D/g, '').slice(0, tamanhoDoDocumento),
                  ),
                )
              }
              inputMode="numeric"
              autoComplete="off"
              erro={
                documentoCompleto && !documentoConfere
                  ? `Esse ${tipo === 'cpf' ? 'CPF' : 'CNPJ'} não confere. Confira os números.`
                  : undefined
              }
              required
              autoFocus
            />
          </div>
        ) : null}
      </div>
    ),
  };

  const passos = [passoVoce, ...passosDoNumero, passoNegocio];

  return (
    <Quiz
      passos={passos}
      marca={<Logotipo />}
      rotuloDoFim="Criar minha conta"
      enviando={enviando}
      rodape={erro !== undefined ? <Alerta tom="erro">{erro}</Alerta> : null}
      aoConcluir={() => {
        iniciarEnvio(async () => {
          const dados = new FormData();
          dados.set('nome', nome);
          dados.set('email', email);
          dados.set('negocio', negocio);
          dados.set('tipo', tipo);
          dados.set('documento', documento);
          const resultado =
            convite === undefined
              ? await concluirCadastroPeloSite(dados)
              : await concluirCadastroPorConvite(convite.codigo, dados);
          if (resultado.ok) setConcluido(true);
          else setErro(resultado.mensagem);
        });
      }}
    />
  );
}

function primeiro(nome: string): string {
  const parte = nome.trim().split(/\s+/)[0] ?? '';
  return parte === '' ? '' : `, ${parte}`;
}

/** Depois do cadastro, o caminho é a conversa — o produto é o agente (ADR-0013). */
function Pronto({ numeroDoAgente, nome }: { numeroDoAgente: string | undefined; nome: string }) {
  const primeiroNome = nome.trim().split(/\s+/)[0] ?? '';
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-8 bg-paper px-6 py-12">
      <Logotipo />
      <span className="animacao-selo flex size-20 items-center justify-center rounded-full bg-signal-600 text-paper">
        <Icone de={Confirmar} tamanho="destaque" />
      </span>
      <div className="animacao-sobe flex max-w-(--medida-largura-de-leitura) flex-col items-center gap-3 text-center">
        <h1 className="text-titulo-de-pagina font-semibold text-ink">
          {primeiroNome === '' ? 'Sua conta está pronta' : `Pronto, ${primeiroNome}!`}
        </h1>
        <p className="text-corpo text-muted">
          Sua conta está criada. Agora é com o agente: mande um oi no WhatsApp e conte o que o seu
          negócio vende.
        </p>
      </div>
      <div className="animacao-sobe flex w-full max-w-sm flex-col gap-3">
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
