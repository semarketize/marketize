import Link from 'next/link';
import { Alerta, CabecalhoDePagina, VoltarPara, elo } from '@marketize/ui';
import { Questionario } from './Questionario';

export const metadata = { title: 'Suas respostas · Marketize' };

/**
 * Arquétipo "formulário em passos" (fluxo-e-navegacao.md §8), Fase 2.
 *
 * **Esta tela deixou de ser a porta de entrada.** Quem chega pela primeira vez
 * responde em `/bem-vindo`, uma pergunta por tela, sem moldura em volta —
 * porque ali não há nada para navegar e todo caminho oferecido é uma chance de
 * abandonar. Aqui o contexto é o oposto: a pessoa já tem conta, já tem plano, e
 * veio **corrigir** uma resposta específica.
 *
 * Isso muda o desenho em uma coisa que importa: o acordeão em três blocos, que
 * seria fricção para quem responde do zero, é exatamente o certo para quem
 * quer abrir um bloco, mudar uma linha e sair. É o destino que "Revisar as
 * respostas", em Meu negócio, sempre prometeu.
 *
 * O título acompanha: "Conte sobre o seu negócio" é convite de primeira vez.
 */
export default function Comecar() {
  return (
    <div className="flex flex-col gap-10">
      <VoltarPara href="/" Link={Link}>
        Início
      </VoltarPara>

      <CabecalhoDePagina
        titulo="Suas respostas"
        descricao="O que os agentes leem antes de montar qualquer coisa. Mudou algo no negócio? Corrija aqui e peça um plano novo."
      />

      {/*
        O aviso existe porque a consequência não é óbvia: mexer aqui não
        reescreve o plano sozinho. Sem essa linha, quem corrige o endereço
        espera ver a estratégia mudar e conclui que a edição não salvou.
      */}
      <Alerta tom="informacao">
        Corrigir uma resposta não refaz o plano automaticamente. Depois de salvar,{' '}
        <Link href="/plano/estrategico" className={elo}>
          peça um plano novo
        </Link>{' '}
        para os agentes lerem o que mudou.
      </Alerta>

      <Questionario />
    </div>
  );
}
