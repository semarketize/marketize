'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { alternarEscritaGlobal } from './acoes';
import { useState, type ReactNode } from 'react';
import { AreaDeTexto, KillSwitch, Moldura, useAvisos, type GrupoDeMenu } from '@marketize/ui';
import {
  AtividadeDeAgente,
  Campanhas,
  Conversa,
  Auditoria,
  Autonomia,
  Cursos,
  Contas,
  Fila,
  Negocio,
  Solicitacoes,
  Usuarios,
  Visao,
  Pessoa,
  Leads,
} from '@marketize/ui/icones';

/**
 * fluxo-e-navegacao.md §5.2 — seis itens em dois grupos.
 *
 * A ordem é argumentada:
 *
 *   Supervisão abre porque é onde a exceção aparece, e exceção é o único item
 *   com promessa de tempo atrelada (mediana < 4h úteis). Primazia para o que
 *   tem prazo. O item chamava "Fila" até o ADR-0010 reduzir a fila a exceção:
 *   com o pedido comum executando sem operador, o trabalho de quem abre esta
 *   tela deixou de ser esvaziar uma lista e passou a ser conferir se está
 *   tudo normal.
 *
 *   Auditoria fecha porque é o item que se procura deliberadamente e quase
 *   sempre sob pressão — sob estresse a última posição é a mais rápida de
 *   varrer.
 *
 *   Autonomia fica enterrada no meio de propósito: é a configuração mais
 *   perigosa e a menos frequente, e a posição de menor recall significa
 *   menos toque acidental.
 *
 * Dois grupos, não seis itens soltos, porque a fronteira Operação /
 * Administração é real: o operador vive no primeiro, o administrador entra
 * no segundo.
 *
 * Só a Supervisão leva contador. É o único item onde algo espera por alguém, e
 * contador em item sem trabalho acumulado treina o olho a ignorá-los. O número
 * conta **exceções**, não atividade: a atividade é para ver, não para atender.
 */
function gruposGlobais(abertas: number): GrupoDeMenu[] {
  return [
    {
      titulo: 'Operação',
      itens: [
        { rotulo: 'Supervisão', href: '/', icone: Fila, contador: abertas },
        // **Logo depois da Supervisão**, porque é para onde ela manda: quase
        // toda exceção é uma conversa a abrir. Sem contador — quem pediu gente
        // já está contado na Supervisão, e dois números para a mesma espera
        // ensinariam a ignorar os dois.
        { rotulo: 'Suporte', href: '/suporte', icone: Conversa },
        { rotulo: 'Contas', href: '/contas', icone: Contas },
        { rotulo: 'Atividade dos agentes', href: '/atividade', icone: AtividadeDeAgente },
      ],
    },
    {
      /*
        **Marketing é grupo próprio, e não um item dentro de Operação.**

        Operação é o trabalho sobre quem já é cliente: conta, campanha, fila.
        Marketing é sobre quem ainda não é. Misturar os dois faria "Contas" e
        "Leads" parecerem a mesma lista com nomes diferentes — e confundir um
        lead com uma conta de cliente é exatamente o erro a desenhar contra
        (ADR-0002, o mesmo argumento que faz a identidade da conta ocupar uma
        coluna inteira em /contas).

        Vem **depois** de Operação porque o que tem prazo atrelado continua em
        cima: lead não atendido hoje continua lá amanhã; exceção aberta, não.
      */
      titulo: 'Marketing',
      itens: [{ rotulo: 'Leads', href: '/marketing/leads', icone: Leads }],
    },
    {
      titulo: 'Administração',
      itens: [
        { rotulo: 'Usuários', href: '/usuarios', icone: Usuarios },
        // Cursos entra na posição 2 — frequente, mas não urgente. As duas
        // âncoras do grupo não se mexem: Usuários abre, Auditoria fecha porque
        // é procurada sob pressão, e Autonomia continua enterrada no meio por
        // ser a configuração mais perigosa e menos frequente.
        { rotulo: 'Cursos', href: '/cursos', icone: Cursos },
        { rotulo: 'Autonomia', href: '/autonomia', icone: Autonomia },
        { rotulo: 'Auditoria', href: '/auditoria', icone: Auditoria },
      ],
    },
    {
      // De quem está logado, e não da operação: fica fora de Administração para
      // um operador sem papel de admin também achar onde trocar a própria senha.
      titulo: 'Sua conta',
      itens: [{ rotulo: 'Perfil e senha', href: '/perfil', icone: Pessoa }],
    },
  ];
}

/**
 * A navegação de dentro de uma conta — fluxo-e-navegacao.md §5.3.
 *
 * **Substitui a global, não soma.** O documento é explícito sobre o porquê:
 * duas listas simultâneas é exatamente onde o operador clica no item global
 * achando que é o da conta — e "Autonomia" global desliga o agente em todo
 * mundo, enquanto "Autonomia" da conta desliga em uma. O erro custa caro e é
 * invisível no instante em que acontece.
 *
 * O título do grupo é o nome da conta, e isso faz o trabalho que um slot de
 * cabeçalho na `Moldura` faria: a sidebar inteira passa a dizer de quem são
 * os dados, sem prop nova no design system.
 *
 * **Sete itens e não seis.** O §5.3 lista seis — sem "Atividade dos agentes" —
 * mas o inventário do §3 registra `/contas/{id}/atividade` como rota própria,
 * mapeada a RF-18 e RF-43. São perguntas diferentes: atividade é o que o
 * **agente** fez, auditoria é o que a **equipe** fez. Seguimos o inventário; a
 * lista do §5.3 é que está desatualizada.
 */
function gruposDaConta(id: string, nome: string): GrupoDeMenu[] {
  const raiz = `/contas/${id}`;

  return [
    {
      titulo: nome,
      itens: [
        { rotulo: 'Visão geral', href: raiz, icone: Visao },
        // **Logo depois da visão geral, e antes de campanhas.** É a tela de
        // suporte: quem abre uma conta no painel quase sempre abriu porque
        // alguém travou, e o que essa pessoa escreveu é a primeira coisa a
        // ler.
        { rotulo: 'Conversa', href: `${raiz}/conversa`, icone: Conversa },
        { rotulo: 'Campanhas', href: `${raiz}/campanhas`, icone: Campanhas },
        { rotulo: 'Solicitações', href: `${raiz}/solicitacoes`, icone: Solicitacoes },
        { rotulo: 'Contexto', href: `${raiz}/contexto`, icone: Negocio },
        { rotulo: 'Atividade dos agentes', href: `${raiz}/atividade`, icone: AtividadeDeAgente },
        { rotulo: 'Autonomia', href: `${raiz}/autonomia`, icone: Autonomia },
        { rotulo: 'Auditoria', href: `${raiz}/auditoria`, icone: Auditoria },
      ],
    },
  ];
}

/**
 * O id da conta aberta, ou `undefined` fora do contexto de conta.
 *
 * `/contas` sozinho **não** conta: ali ainda se está escolhendo, e trocar a
 * navegação na lista tiraria da pessoa o caminho de volta antes de ela ter
 * entrado em lugar nenhum.
 */
function contaAberta(caminho: string): string | undefined {
  const partes = caminho.split('/').filter(Boolean);
  return partes[0] === 'contas' && partes[1] !== undefined ? partes[1] : undefined;
}

export function Menu({
  children,
  abertas,
  nomesDasContas,
  interrompido,
}: {
  children: ReactNode;
  /** Quantas exceções esperam decisão — o contador da Supervisão. */
  abertas: number;
  /**
   * `id → nome` de toda a carteira, e **só** o nome.
   *
   * A sidebar deriva a conta aberta do caminho, que é client-side — por isso
   * ela precisa do mapa inteiro, e não da conta já resolvida. Mas só o nome
   * desce: mandar segmento, cidade e verba de cada cliente para o navegador
   * por causa de um título de sidebar é pagar o payload de uma tela que não
   * foi aberta.
   */
  nomesDasContas: Record<string, string>;
  /**
   * O estado real do interruptor, lido do banco pelo layout.
   *
   * Era `useState(false)`: o painel dizia "Ativa" em toda recarga,
   * independentemente do que estivesse valendo, e o botão não escrevia em
   * lugar nenhum. Num controle de emergência, mostrar o estado errado é pior
   * que não mostrar estado nenhum.
   */
  interrompido: boolean;
}) {
  const caminho = usePathname();
  const [motivo, setMotivo] = useState('');
  const [trabalhando, setTrabalhando] = useState(false);
  const avisar = useAvisos();

  const id = contaAberta(caminho);
  const nome = id === undefined ? undefined : nomesDasContas[id];

  // Conta inexistente cai no 404 da rota; até lá, a navegação global continua
  // valendo. Trocar para a de conta antes de saber que ela existe deixaria a
  // sidebar nomeando um cliente que não existe.
  const grupos =
    id === undefined || nome === undefined ? gruposGlobais(abertas) : gruposDaConta(id, nome);

  async function alternar(proximo: boolean) {
    if (trabalhando) return;
    setTrabalhando(true);
    try {
      const resultado = await alternarEscritaGlobal({ pausada: proximo, motivo });
      if (resultado.tipo === 'alternado') {
        setMotivo('');
        avisar({
          tom: proximo ? 'atencao' : 'sucesso',
          mensagem: proximo ? 'Escrita interrompida' : 'Escrita retomada',
          detalhe: proximo
            ? 'Nenhum agente altera campanha até alguém retomar.'
            : 'Os agentes voltam a agir dentro da política.',
        });
        return;
      }
      avisar({
        tom: 'atencao',
        mensagem: 'Não deu para mexer no interruptor',
        ...(resultado.tipo === 'recusada' ? { detalhe: resultado.porque } : {}),
      });
    } finally {
      setTrabalhando(false);
    }
  }

  return (
    <Moldura
      superficie="gestor"
      grupos={grupos}
      caminhoAtual={caminho}
      Link={({ href, className, onClick, 'aria-current': paginaAtual, children: filhos }) => (
        // `exactOptionalPropertyTypes` recusa `onClick={undefined}`: o spread
        // condicional omite a prop em vez de passá-la vazia.
        <Link
          href={href}
          className={className}
          {...(paginaAtual ? { 'aria-current': paginaAtual } : {})}
          {...(onClick ? { onClick } : {})}
        >
          {filhos}
        </Link>
      )}
      rodape={
        // O KillSwitch não é item de navegação: é parte da moldura, com o
        // estado sempre legível (design-system.md §7).
        <KillSwitch
          interrompido={interrompido}
          // O alvo acompanha o contexto: dentro de uma conta o kill switch
          // ainda é global, e dizer "em todas as contas" é o que impede o
          // operador de achar que está parando só aquela.
          alvo="em todas as contas"
          onAlternar={(proximo) => void alternar(proximo)}
        >
          {/*
            **O motivo é pedido no instante da decisão**, e não depois: é o que
            o próximo operador lê antes de religar, e ninguém reconstrói três
            dias depois o que viu na tela. Vai dentro da confirmação porque é
            ali que a pessoa já parou para pensar.
          */}
          <AreaDeTexto
            rotulo="O que você viu"
            apoio="Fica na auditoria, e é o que a próxima pessoa lê antes de religar."
            required
            rows={2}
            value={motivo}
            onChange={(evento) => {
              setMotivo(evento.target.value);
            }}
            placeholder="O agente subiu campanha errada em duas contas seguidas."
          />
        </KillSwitch>
      }
    >
      {children}
    </Moldura>
  );
}
