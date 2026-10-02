# Plano técnico — Fase 0 (Fundação)

*Deriva de `docs/ROADMAP.md` Fase 0 · Módulos: `platform-foundation`, `identity`*

## Objetivo da fase

Ao fim da Fase 0, os dois apps estão no ar em seus subdomínios, com autenticação separada por superfície, isolamento multi-tenant imposto pelo banco e verificado no CI, e auditoria funcionando.

**Esta é a fase mais importante do projeto.** Todo isolamento de dados e toda auditoria que o produto vai ter nasce aqui. Erro nas fases seguintes custa retrabalho; erro aqui custa vazamento.

## Componentes e ordem

```
1. Calendário (dia 1, paralelo)     → auditoria dos tokens Meta
2. Scaffold                          → monorepo, TS strict, lint, CI
3. Banco                             → Supabase, Drizzle, schema base
4. Isolamento                        → RLS, check-rls no CI, testes A vs B
5. Auth                              → port + adapter, dois fluxos separados
6. Apps                              → cliente e gestor, com guards
7. Deploy                            → OpenNext → Cloudflare, DNS
8. Observabilidade                   → alertas de IO e conexões
```

Passos 3 e 4 não se separam: **nenhuma tabela com `account_id` é criada sem política de RLS no mesmo commit.** Criar tabelas primeiro e "adicionar RLS depois" é como o isolamento erode.

## Riscos e mitigação

| Risco | Mitigação |
|---|---|
| ~~Token do Google Ads atrasa~~ | Risco extinto: o Google saiu do MVP (ADR-0011) |
| Tamanho do Worker estoura (3 MiB free / 10 MiB pago) | Medir bundle no CI desde o primeiro deploy |
| `check-rls` que não pega nada e passa falsa confiança | Teste que **provoca** a falha: cria tabela sem política e prova que o CI quebra |
| Conexão direta na 5432 vazando no código | Lint rule ou grep no CI proibindo a string de conexão direta |
| Adapter de auth vazando para os apps | Regra de dependência: apps não podem importar o SDK do Supabase |

## Checkpoints de verificação

- **Após passo 4:** demonstrar isolamento com duas contas reais e provocar a falha do `check-rls`
- **Após passo 6:** provar que credencial de cliente não autentica no gestor
- **Após passo 7:** os dois domínios respondendo com TLS, e análise de bundle limpa

## Definição de pronto da fase

Todos os critérios de aceite da Fase 0 no `docs/ROADMAP.md` marcados, com evidência — saída de teste, log de CI ou verificação manual registrada. Sem "parece certo".
