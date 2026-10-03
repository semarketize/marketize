# `_dados` — o único lugar do app que fala com o banco

Todo módulo daqui começa com `import 'server-only'`. Não é documentação: é
**trava de compilação**. Se algum deles for alcançado por um componente de
cliente — um arquivo com `'use client'` no topo —, o build do Next falha
com erro nomeando o módulo.

A trava existe por uma razão específica. No App Router, o que separa código
de servidor de código de navegador é uma linha no topo do arquivo. No dia em
que alguém importar o banco a partir de um componente de cliente, a string de
conexão e as consultas vão junto para o navegador da pessoa. **Não dá erro.
Funciona. E vaza.**

Duas camadas, e a de cima é a que não depende de ninguém lembrar:

1. `server-only` → quebra o build. Não tem como ignorar.
2. Regra no `eslint.config.mjs` → `@marketize/db` só pode ser importado daqui.

A pasta com `_` não vira rota, mesma convenção de `_dev/`, `_pagina/` e
`_componentes/`.

Quem protege o dado de verdade continua sendo a RLS: mesmo que tudo isto
falhasse, uma consulta fora de `comContexto()` recebe *permission denied*.
Estas camadas existem para a credencial não vazar — não para substituir o
isolamento.

## As duas travas, provocadas

Um check que nunca falhou não está verificado — é a regra que o
`db:check-rls` já segue neste projeto. As duas foram provocadas em
02/10/2026:

| Trava | Isca | Resultado |
|---|---|---|
| Lint | `import { criarBanco } from '@marketize/db'` numa tela | Erro nomeando o módulo e a razão |
| `server-only` | Componente `'use client'` importando `_dados/cadastro`, **alcançável a partir de uma página** | Build falha, exit 1: *"You are importing a component that needs server-only"* |

A segunda isca precisou da ressalva em negrito. A primeira tentativa criou o
componente de cliente e **não** o ligou a página nenhuma: arquivo que ninguém
importa é removido na compilação, não entra em bundle nenhum, e a trava não
tinha o que pegar. O build passou — e passar ali estava certo.

Ou seja: a trava protege o que de fato embarca. Código morto não vaza porque
não chega a existir.
