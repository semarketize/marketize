'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * Um número que conta até o valor, em vez de aparecer pronto.
 *
 * **O §1.8 proíbe animação de entrada, e esta é uma exceção declarada.** A
 * regra existe contra fade-up por seção e movimento em scroll — decoração que
 * atrasa a leitura sem dizer nada. Aqui o movimento **é** a informação: um
 * número que conta diz "isto foi calculado agora, a partir de dados", e um que
 * aparece pronto parece escrito na página.
 *
 * A diferença prática aparece quando o valor **muda**: trocar o período de 7
 * para 30 dias com os números trocando de uma vez não deixa claro o que mudou,
 * e a contagem mostra a direção — subiu ou desceu — antes de a pessoa ler o
 * valor novo. Isso é resposta a ação, que é exatamente o que o §1.8 permite.
 *
 * **Curto de propósito:** 420ms. O §1.8 fixa 120–200ms para transição de
 * estado; contagem precisa de mais para ser legível, e passar de meio segundo
 * vira espera. Doherty (§3) é o limite que importa: acima de 400ms a pessoa
 * percebe que esperou, e aqui ela está esperando **a informação**, não a
 * animação terminar — o valor final já está no DOM desde o primeiro quadro,
 * para leitor de tela e para quem não vê movimento.
 *
 * `prefers-reduced-motion: reduce` desliga: o valor aparece pronto.
 */
export type FormatoDeNumero = 'dinheiro' | 'inteiro' | 'porcentagem';

/**
 * O formato vai como **string**, não como função.
 *
 * Função não atravessa a fronteira servidor→cliente: o React recusa, e o erro
 * aparece em runtime numa tela de servidor que passou a prop inocentemente.
 * Já aconteceu uma vez nesta base, com `linkDaConversa` no modal de subir
 * campanha. Um enum fecha a porta por tipo, e a tabela de formatos cabe aqui.
 */
const FORMATO: Record<FormatoDeNumero, (v: number) => string> = {
  dinheiro: (v) =>
    v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2 }),
  inteiro: (v) => Math.round(v).toLocaleString('pt-BR'),
  porcentagem: (v) => `${v.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`,
};

export function NumeroAnimado({
  valor,
  formato,
  duracaoEmMs = 420,
  className,
}: {
  /** O alvo, como número. */
  valor: number;
  formato: FormatoDeNumero;
  duracaoEmMs?: number;
  className?: string;
}) {
  const formatar = FORMATO[formato];
  const [mostrado, setMostrado] = useState(valor);
  const anterior = useRef(valor);
  const quadro = useRef<number>(0);

  useEffect(() => {
    const de = anterior.current;
    anterior.current = valor;

    if (de === valor) return;

    // Quem pediu menos movimento recebe o valor, não a animação dele.
    const semMovimento =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (semMovimento) {
      setMostrado(valor);
      return;
    }

    const inicio = performance.now();

    const passo = (agora: number) => {
      const t = Math.min(1, (agora - inicio) / duracaoEmMs);
      // `ease-out` cúbico, o mesmo perfil das transições do §1.8: rápido no
      // começo e desacelerando, que é o que faz a contagem parecer chegar em
      // vez de ser cortada.
      const suave = 1 - Math.pow(1 - t, 3);

      setMostrado(de + (valor - de) * suave);

      if (t < 1) quadro.current = requestAnimationFrame(passo);
      else setMostrado(valor);
    };

    quadro.current = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(quadro.current);
  }, [valor, duracaoEmMs]);

  /*
    `aria-label` com o valor final, e o texto animado escondido de leitor de
    tela. Sem isso, cada quadro da contagem vira um anúncio — o leitor leria
    "trezentos e doze, trezentos e quarenta, trezentos e setenta e três" numa
    enxurrada, e a pessoa ouviria a animação em vez do número.
  */
  return (
    <span className={className} aria-label={formatar(valor)}>
      <span aria-hidden="true">{formatar(mostrado)}</span>
    </span>
  );
}
