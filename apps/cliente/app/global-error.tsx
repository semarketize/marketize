'use client';

import { useEffect } from 'react';

/**
 * A última rede — o erro que derrubou o próprio layout raiz.
 *
 * **Substitui o `<html>` inteiro**, e é por isso que ela repete tags que
 * nenhum outro arquivo deste projeto repete: quando ela entra, o layout raiz
 * já não existe. Pela mesma razão não pode importar o design system —
 * `Botao`, `Alerta` e companhia dependem dos tokens que vêm no CSS que o
 * layout raiz carrega, e importá-los aqui produziria uma tela sem estilo
 * nenhum ou um segundo erro em cima do primeiro.
 *
 * Daí os estilos em linha, com os valores literais dos tokens em vez das
 * variáveis: `#2727FA` é `signal-600`, `#0A0A0A` é `ink`, `#F6F7F9` é `mist`.
 * É a única duplicação de token aceita no repositório, e ela existe porque a
 * alternativa é a pessoa ver a tela branca de erro do Next.
 *
 * Em produção ela quase nunca aparece. Quando aparece, é o pior momento
 * possível — então ela precisa funcionar sem depender de nada.
 */
export default function ErroGlobal({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="pt-BR">
      <body
        style={{
          margin: 0,
          minHeight: '100dvh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '2rem 1.5rem',
          backgroundColor: '#F6F7F9',
          color: '#0A0A0A',
          fontFamily:
            'Geist, ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
        }}
      >
        <main style={{ maxWidth: '34rem' }}>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 600, margin: 0, lineHeight: 1.2 }}>
            A Marketize não conseguiu carregar
          </h1>

          {/*
            "Erro é direção" (§4): o que houve, o que continua garantido, e o
            que fazer agora. Numa tela que trata de dinheiro de anúncio, a
            segunda frase é a que mais importa.
          */}
          <p style={{ marginTop: '0.75rem', fontSize: '1rem', lineHeight: 1.6, color: '#6B7280' }}>
            Alguma coisa quebrou antes de a página existir. Suas campanhas não foram afetadas — o
            que está no ar continua rodando, e nenhuma cobrança acontece por causa disto.
          </p>

          <div
            style={{
              marginTop: '2rem',
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: '1rem',
            }}
          >
            <button
              type="button"
              onClick={reset}
              style={{
                minHeight: '2.75rem',
                padding: '0 1.5rem',
                border: 0,
                borderRadius: '0.5rem',
                backgroundColor: '#2727FA',
                color: '#FFFFFF',
                fontSize: '1rem',
                fontWeight: 500,
                fontFamily: 'inherit',
                cursor: 'pointer',
              }}
            >
              Tentar de novo
            </button>

            <a
              href="/"
              style={{ color: '#2727FA', fontSize: '0.9375rem', textUnderlineOffset: '3px' }}
            >
              Ir para o início
            </a>
          </div>

          {error.digest !== undefined ? (
            <p style={{ marginTop: '2rem', fontSize: '0.9375rem', color: '#6B7280' }}>
              Código para informar à equipe:{' '}
              <span
                style={{ fontWeight: 500, color: '#0A0A0A', fontVariantNumeric: 'tabular-nums' }}
              >
                {error.digest}
              </span>
            </p>
          ) : null}
        </main>
      </body>
    </html>
  );
}
