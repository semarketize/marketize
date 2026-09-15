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
);
