// @ts-check
import js from '@eslint/js';
import tseslint from 'typescript-eslint';

/**
 * Regras de fronteira, não de estilo. Estilo é do Prettier.
 * Cada bloco abaixo protege um invariante declarado em SPEC.md §8.
 */
export default tseslint.config(
  {
    ignores: [
      '**/node_modules/**',
      '**/.next/**',
      // Saída do build de produção, separada da do dev pelo `distDir`.
      '**/.next-build/**',
      '**/.open-next/**',
      '**/.turbo/**',
      '**/dist/**',
      '**/coverage/**',
      // Gerado pelo Next a cada build. Não é nosso código e é sobrescrito.
      '**/next-env.d.ts',
    ],
  },

  js.configs.recommended,
  ...tseslint.configs.recommended,

  {
    rules: {
      // SPEC.md §6: sem `any`.
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      eqeqeq: ['error', 'always'],

      // O Tailwind v3 aceitava `w-[--token]`; o v4 exige `w-(--token)` ou
      // `w-[var(--token)]`. A sintaxe antiga não gera erro nenhum — a classe
      // simplesmente não existe, e o estilo some em silêncio. Foi assim que a
      // sidebar ficou com 207px em vez dos 248px do token, e só um teste em
      // navegador pegou. Esta regra faz a falha ser de compilação.
      'no-restricted-syntax': [
        'error',
        {
          selector: 'Literal[value=/\\[--[a-z][a-z0-9-]*\\]/]',
          message:
            'Sintaxe do Tailwind v3: use w-(--token) ou w-[var(--token)]. Com colchetes puros a classe não é gerada e o estilo some sem erro.',
        },
        {
          selector: 'TemplateElement[value.raw=/\\[--[a-z][a-z0-9-]*\\]/]',
          message:
            'Sintaxe do Tailwind v3: use w-(--token) ou w-[var(--token)]. Com colchetes puros a classe não é gerada e o estilo some sem erro.',
        },
      ],
    },
  },

  {
    // Scripts de CI rodam em Node puro, fora de qualquer app.
    files: ['scripts/**/*.mjs'],
    languageOptions: {
      globals: { console: 'readonly', process: 'readonly' },
    },
  },

  {
    // ADR-0001, "Liberdade de migração": auth é acoplada ao código, não ao dado.
    // O port em packages/auth é o que torna a troca de fornecedor um adapter,
    // e não uma reescrita. Um app que importa o SDK direto anula isso.
    files: ['apps/**/*.{ts,tsx}', 'packages/core/**/*.ts', 'packages/ui/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@supabase/*'],
              message:
                'Nenhum app importa o SDK do Supabase diretamente. Use o port em @marketize/auth (ADR-0001).',
            },
          ],
        },
      ],
    },
  },

  {
    // packages/auth/src/adapters é o único lugar onde o fornecedor aparece.
    files: ['packages/auth/src/adapters/**/*.ts'],
    rules: { 'no-restricted-imports': 'off' },
  },

  {
    // O banco entra no app do cliente por uma porta só: `app/_dados/`.
    //
    // No App Router, o que separa código de servidor de código de navegador é
    // uma linha no topo do arquivo. Um módulo que fala com o banco e acaba
    // alcançado por um componente `'use client'` manda a string de conexão e
    // as consultas para o navegador da pessoa — não dá erro, funciona, e vaza.
    //
    // Esta é a segunda camada. A primeira é o `import 'server-only'` em cada
    // módulo de `_dados/`, que **quebra o build** no mesmo caso: ela não
    // depende de ninguém rodar o lint.
    files: ['apps/cliente/**/*.{ts,tsx}'],
    ignores: ['apps/cliente/app/_dados/**/*.ts', 'apps/cliente/app/estilo/**/*.tsx'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@supabase/*'],
              message:
                'Nenhum app importa o SDK do Supabase diretamente. Use o port em @marketize/auth (ADR-0001).',
            },
            {
              group: ['@marketize/db', '@marketize/db/*'],
              message:
                'O banco entra no app por `app/_dados/`, e só por lá. Aqueles módulos importam `server-only`, que quebra o build se forem alcançados pelo navegador.',
            },
            // Os fixtures entram pela mesma porta, e pelo motivo oposto ao do
            // banco: eles não vazam nada hoje, mas são a implementação que
            // `_dados/` vai trocar por consultas. Tela que importa fixture
            // direto é tela que a integração precisa reescrever — e eram 56.
            //
            // Tipos não entram na regra: eles moram em `@marketize/core/dominio`
            // e `import type` é apagado na compilação.
            {
              group: ['@marketize/fixtures', '@marketize/fixtures/*'],
              message:
                'Os dados entram no app por `app/_dados/`, e só por lá. Componente de cliente recebe por prop; os tipos ficam em @marketize/core/dominio.',
            },
          ],
        },
      ],
    },
  },

  {
    // Mesma porta no gestor, com a mesma razão e um detalhe a mais: o catálogo
    // de cursos **com rascunhos** entra por `_dados/cursos.ts`, e rascunho
    // alcançado por componente de cliente é dado administrativo no navegador
    // (ADR-0002). Aqui o `server-only` não é só disciplina de migração.
    //
    // O gestor não tem exceção de vitrine: `/estilo` mora no app do cliente.
    files: ['apps/gestor/**/*.{ts,tsx}'],
    ignores: ['apps/gestor/app/_dados/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@supabase/*'],
              message:
                'Nenhum app importa o SDK do Supabase diretamente. Use o port em @marketize/auth (ADR-0001).',
            },
            {
              group: ['@marketize/db', '@marketize/db/*'],
              message:
                'O banco entra no app por `app/_dados/`, e só por lá. Aqueles módulos importam `server-only`, que quebra o build se forem alcançados pelo navegador.',
            },
            {
              group: ['@marketize/fixtures', '@marketize/fixtures/*'],
              message:
                'Os dados entram no app por `app/_dados/`, e só por lá. Componente de cliente recebe por prop; os tipos ficam em @marketize/core/dominio.',
            },
          ],
        },
      ],
    },
  },

  {
    // **Nenhum fixture no gestor, nem por `_dados/`.**
    //
    // O bloco acima deixa `_dados/` de fora porque lá o fixture era a
    // implementação que as consultas iriam substituir. No painel isso
    // terminou: ele opera negócio de verdade, e dado de exemplo numa tela de
    // operação não é andaime — é mentira sobre a conta de alguém.
    //
    // Esta regra é a segunda camada. A primeira é não haver mais import
    // nenhum; esta impede o próximo de voltar sem querer, no dia em que uma
    // tela nova precisar de "algo para mostrar enquanto isso".
    files: ['apps/gestor/app/_dados/**/*.ts'],
    ignores: [
      // **Exceção com data de validade.** `/cursos` ainda lê o catálogo de
      // fixture porque não existe tabela de curso — é a Fase 10, e a tarefa F2
      // do plano de 16/10 tem como critério de aceite remover esta linha. Se
      // ela ainda estiver aqui depois da F2, alguém esqueceu.
      'apps/gestor/app/_dados/cursos.ts',
    ],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@marketize/fixtures', '@marketize/fixtures/*'],
              message:
                'O painel do gestor opera negócio real: nenhuma tela dele mostra dado de exemplo. Se falta a consulta, ela é o trabalho — não o fixture.',
            },
          ],
        },
      ],
    },
  },

  {
    /*
      **A página da feira não alcança o banco, e o lint é quem garante.**

      `apps/finc` serve `finc.semarketize.com`: página pública, externa ao
      aplicativo, cuja única função é receber cinco respostas. O isolamento
      dela foi prometido por desenho — "nenhum espertalhão alcança rota nossa
      por essa página" — e promessa de desenho que nada confere é promessa até
      alguém ter pressa.

      Então aqui a regra é mais dura que nos outros dois apps: `@marketize/db`
      é proibido em **todo** o app, inclusive em `_dados/`. Hoje isso é
      redundante, porque o `package.json` do app nem declara a dependência —
      e é justamente por isso que a regra vale: ela torna a adição do banco um
      ato deliberado, que passa por mexer nesta linha, em vez de um `import`
      que alguém escreve numa terça à noite.

      Quando o destino do lead virar tabela, esta exceção se abre de propósito
      e junto do papel estreito que ela exige (`marketize_captura`, sem acesso
      a conta, conversa, campanha ou cobrança). Não antes, e não sem a linha
      sendo editada aqui.
    */
    files: ['apps/finc/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@marketize/db', '@marketize/db/*'],
              message:
                'A página da FINC não fala com o banco. Quando o destino do lead virar tabela, abra esta exceção no eslint.config.mjs junto do papel estreito que ela exige — e não com um import.',
            },
            {
              group: ['@marketize/fixtures', '@marketize/fixtures/*'],
              message: 'A página da feira recebe gente de verdade: nada nela é dado de exemplo.',
            },
            {
              group: ['@supabase/*'],
              message:
                'Nenhum app importa o SDK do Supabase diretamente. Use o port em @marketize/auth (ADR-0001).',
            },
          ],
        },
      ],
    },
  },

  {
    // `/estilo` é a exceção, e é uma exceção de propósito.
    //
    // A vitrine existe para avaliar componente contra dado **representativo e
    // estável** — é o portão onde o padrão visual se aprova antes de virar
    // tela. Ligá-la a `_dados/` faria o que ela mostra mudar junto com o banco,
    // e um cartão que renderiza diferente a cada carregamento não serve para
    // comparar. Ela também não é tela do produto: `page.tsx` faz `notFound()`
    // em produção, então nada disso chega a bundle de cliente de verdade.
    files: ['apps/cliente/app/estilo/**/*.tsx'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@supabase/*'],
              message:
                'Nenhum app importa o SDK do Supabase diretamente. Use o port em @marketize/auth (ADR-0001).',
            },
            {
              group: ['@marketize/db', '@marketize/db/*'],
              message:
                'A vitrine mostra dado de amostra. Banco nela não tem sentido — e `server-only` quebraria o build, porque ela é componente de cliente.',
            },
          ],
        },
      ],
    },
  },
);
