import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Toda tela do app cliente precisa de um caminho de volta.
 *
 * **Por que isto passou a ser um teste, e não uma convenção.** Até o ADR-0016
 * o app tinha barra lateral: a volta vinha de graça em toda tela, e esquecer a
 * migalha custava um clique a mais, não a saída. Sem moldura, `VoltarPara`
 * é a **única** navegação da interface — uma tela sem ela é um beco, e quem
 * chegou por um link do agente só sai pelo botão do navegador.
 *
 * Isso não falha de forma visível: a tela renderiza, os testes de componente
 * passam, e o defeito só aparece para quem está preso nela. É a mesma classe
 * de `links-internos.test.ts` — string dentro de JSX que nada no TypeScript
 * liga à árvore de rotas.
 *
 * **Como ele já pegou algo.** Na verificação da própria mudança, três telas
 * ficaram sem volta por caminhos que o olho não percorre: o estado de erro de
 * `/anuncios`, o de `/configuracoes`, e `/ativar/pagamento`. Os dois primeiros
 * são funções separadas no mesmo arquivo; o terceiro nunca teve migalha
 * porque era alcançado pelo menu.
 */
const RAIZ = resolve(process.cwd(), '../..');
const APP = resolve(RAIZ, 'apps/cliente/app');

/**
 * As telas do grupo `(app)`: as que vivem atrás da sessão e perderam a
 * moldura.
 *
 * O grupo `(auth)` fica de fora — entrar e cadastrar-se têm moldura própria e
 * não há "para onde voltar" antes de existir sessão. O `(legal)` e o `(onboarding)`
 * também têm as suas, e `estilo` é a vitrine.
 */
function telasDoApp(): string[] {
  return arquivosDe(resolve(APP, '(app)')).filter((a) => a.endsWith('page.tsx'));
}

describe('caminho de volta, agora que não há moldura', () => {
  /**
   * A `/` é a única isenta: ela **é** o início, e uma migalha "← Início"
   * apontando para a própria tela seria um link que não leva a lugar nenhum.
   */
  it('toda tela do grupo (app) tem VoltarPara, menos a raiz', () => {
    const semVolta: string[] = [];

    for (const arquivo of telasDoApp()) {
      const rel = relative(RAIZ, arquivo);
      if (rel.endsWith('(app)/page.tsx')) continue;

      const fonte = readFileSync(arquivo, 'utf8');
      if (!fonte.includes('<VoltarPara')) semVolta.push(rel);
    }

    expect(semVolta, 'tela sem caminho de volta — sem moldura, ela é um beco').toEqual([]);
  });

  /**
   * A volta precisa existir em **todos** os desfechos da tela, não só no que
   * tem dados.
   *
   * Erro e vazio são exatamente onde a pessoa mais precisa sair: ela não
   * conseguiu o que veio buscar. Uma tela com quatro estados e uma migalha só
   * no estado cheio é a que mais parece pronta e menos funciona.
   *
   * Carregando fica de fora: é transitório, some sozinho, e ninguém decide
   * sair de uma tela que está prestes a aparecer.
   */
  it('os estados de erro e vazio também trazem a volta', () => {
    const faltando: string[] = [];

    for (const arquivo of telasDoApp()) {
      const rel = relative(RAIZ, arquivo);
      if (rel.endsWith('(app)/page.tsx')) continue;

      const fonte = readFileSync(arquivo, 'utf8');

      // Os estados são funções nomeadas no mesmo arquivo: `ComErro`, `Vazio`,
      // `Vazia`. A contagem de `VoltarPara` tem de acompanhar quantos
      // desfechos a tela desenha.
      const desfechos = [...fonte.matchAll(/^function (\w*(?:ComErro|Vazi[ao]))\(/gm)].map(
        ([, nome]) => nome,
      );
      if (desfechos.length === 0) continue;

      const voltas = fonte.match(/<VoltarPara/g)?.length ?? 0;
      // Um para o estado cheio, mais um por desfecho desenhado.
      const esperado = desfechos.length + 1;

      if (voltas < esperado) {
        faltando.push(`${rel}: ${String(voltas)} VoltarPara para ${String(esperado)} desfechos`);
      }
    }

    expect(faltando, 'estado de erro ou vazio sem saída').toEqual([]);
  });

  /**
   * A migalha pertence a um **desfecho de tela**, não a um componente de
   * conteúdo.
   *
   * **Isto já aconteceu, e o teste anterior não pegou.** As dezesseis migalhas
   * foram inseridas por script, e ele acertou três funções erradas: `Dado()`,
   * que desenha cada linha do cartão "Acesso", e `LinhaDeSolicitacao()`, que
   * desenha cada cartão da lista de pedidos. O resultado era um "← Início"
   * repetido dentro de cada linha e de cada cartão.
   *
   * O teste de contagem ficou satisfeito — havia `VoltarPara` de sobra. Ele
   * media **quantas**, e o defeito era **onde**. Só apareceu numa captura de
   * tela.
   */
  it('a migalha está num desfecho de tela, não dentro de um cartão', () => {
    const forasDeLugar: string[] = [];

    for (const arquivo of telasDoApp()) {
      const fonte = readFileSync(arquivo, 'utf8');
      if (!fonte.includes('<VoltarPara')) continue;

      for (const [inteiro, nome] of fonte.matchAll(
        /(?:export default )?(?:async )?function (\w+)\([^)]*\)[^{]*\{/g,
      )) {
        const inicio = (fonte.indexOf(inteiro) as number) + inteiro.length;
        const proxima = /(?:export default )?(?:async )?function \w+\(/g;
        proxima.lastIndex = inicio;
        const seguinte = proxima.exec(fonte);
        const corpo = fonte.slice(inicio, seguinte?.index ?? fonte.length);

        if (!corpo.includes('<VoltarPara')) continue;

        // Um desfecho é o componente padrão da rota, um estado nomeado, ou um
        // invólucro cujo nome diz que ele **é** a volta.
        const ehDesfecho =
          inteiro.includes('export default') ||
          /(ComErro|Vazi[ao]|Carregando|Confirmacao|^VoltarPara)/.test(nome);

        if (!ehDesfecho) {
          forasDeLugar.push(`${relative(RAIZ, arquivo)}: function ${nome}()`);
        }
      }
    }

    expect(forasDeLugar, 'migalha dentro de componente de conteúdo').toEqual([]);
  });

  /**
   * A moldura não pode voltar por acidente.
   *
   * `Moldura` continua existindo em `packages/ui` e continua servindo o app
   * gestor, onde o uso é diário. Importá-la no cliente é reabrir o ADR-0016,
   * e isso é decisão — não é algo que se faz ao resolver uma falta de
   * navegação numa tela.
   */
  it('nenhuma tela do cliente importa a Moldura', () => {
    const culpados: string[] = [];

    for (const arquivo of arquivosDe(APP)) {
      const rel = relative(RAIZ, arquivo);
      // A vitrine mostra o componente de propósito: é o catálogo do design
      // system, e `/estilo` dá `notFound()` em produção.
      if (rel.includes('app/estilo/')) continue;
      // `(auth)` tem a própria moldura de autenticação, que é outro componente
      // com o mesmo nome e nenhuma navegação dentro.
      if (rel.includes('app/(auth)/')) continue;

      // O **import**, não a palavra: o layout cita `Moldura` num comentário
      // explicando o que ela dava antes de sair, e um teste que falha com a
      // própria justificativa escrita ao lado dele é um teste que ninguém
      // mantém.
      const fonte = readFileSync(arquivo, 'utf8');
      const importaMoldura = /import\s*\{[^}]*\bMoldura\b[^}]*\}\s*from\s*'@marketize\/ui'/s.test(
        fonte,
      );
      if (importaMoldura) culpados.push(rel);
    }

    expect(culpados, 'Moldura de volta no app do cliente — ver ADR-0016').toEqual([]);
  });
});

/** Todos os `.tsx` abaixo de uma pasta, ignorando o build do Next. */
function arquivosDe(pasta: string): string[] {
  const achados: string[] = [];

  for (const nome of readdirSync(pasta)) {
    if (nome === '.next' || nome === 'node_modules') continue;

    const caminho = join(pasta, nome);
    if (statSync(caminho).isDirectory()) achados.push(...arquivosDe(caminho));
    else if (nome.endsWith('.tsx')) achados.push(caminho);
  }

  return achados;
}
