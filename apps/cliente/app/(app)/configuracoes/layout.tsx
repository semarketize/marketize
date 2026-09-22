import type { ReactNode } from 'react';
import { SubNavegacao } from './SubNavegacao';

/**
 * A casca de Configurações — o padrão de segundo nível do §5.3.
 *
 * **Por que esta tela existe.** O card de usuário do rodapé levava a
 * `/configuracoes/negocio`, e isso estava errado por um motivo simples: clicar no próprio
 * nome e cair numa tela sobre o *estabelecimento* é encontrar outra coisa. As
 * duas foram separadas — aqui mora a pessoa (dados, senha, avisos) e o que ela
 * administra da relação com a Marketize (pedidos, conexões, dinheiro); em
 * `/configuracoes/negocio` mora o negócio (produtos, serviços, site, logo).
 *
 * A barra lateral desta tela **não** substitui a global, ao contrário do que o
 * §5.3 fixa para o nível de conta do gestor. Lá a troca é obrigatória porque o
 * operador muda de contexto inteiro — passa a ver dados de outra empresa, e o
 * ADR-0007 §5 exige que isso fique evidente. Aqui não há troca de contexto:
 * continua sendo a mesma conta, e sumir com o menu principal só tiraria o
 * caminho de volta.
 */
export default function LayoutDeConfiguracoes({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col gap-8 amplo:flex-row amplo:gap-12">
      <SubNavegacao />

      {/* `min-w-0` porque o filho de um flex row não encolhe abaixo do próprio
          conteúdo por padrão: sem isto, uma tabela larga dentro de uma seção
          empurraria a barra lateral para fora da tela. */}
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
