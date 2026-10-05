import Link from 'next/link';
import { cn, elo } from '@marketize/ui';
import { EloDeAjuda } from '../_componentes/PedirAjuda';

/**
 * O fim da página, e a porta da **equipe** — ADR-0017 §5.
 *
 * A ajuda ficou sem porta permanente quando o ADR-0016 removeu a barra
 * lateral: `AjudaNoRodape` vivia no rodapé dela e ficou órfã, sem ninguém
 * notar. Hoje só se pede ajuda pelos links espalhados nas telas, e quem não
 * estiver numa tela que tem um não tem caminho.
 *
 * **Não se confunde com a bolinha do agente.** Aqui é gente, assíncrono, até 4
 * horas úteis; lá é máquina, na hora, sobre os dados. Misturar faria alguém
 * esperar horas por algo que o agente responde em segundos — ou escrever para
 * uma máquina quando o que queria era um humano.
 *
 * Fica só na `/`, não em toda tela: as internas são visitas pontuais vindas de
 * um link, e um rodapé em cada uma seria moldura por repetição — que é o que o
 * ADR-0016 tirou. Quem precisa dele volta ao início, que está a uma migalha.
 */
export function RodapeDoPortal({ className }: { className?: string }) {
  return (
    <footer className={cn('border-t border-line pt-8', className)}>
      <div className="flex flex-col gap-6 amplo:flex-row amplo:items-start amplo:justify-between">
        <div className="max-w-[46ch]">
          <p className="text-corpo font-medium text-ink">Precisa de alguém?</p>
          <p className="mt-1 text-apoio text-muted">
            A equipe lê e responde por escrito em até 4 horas úteis. Para o que o agente resolve na
            hora, use o botão de perguntar no canto da tela.
          </p>
          <p className="mt-3">
            <EloDeAjuda sobre="Início">Falar com a equipe</EloDeAjuda>
          </p>
        </div>

        {/*
          As duas legais em lista, não soltas numa linha com separador: elas
          são do mesmo tipo e vão continuar crescendo — contrato, política de
          uso de dados. Lista aceita o terceiro item; uma linha com `·` começa
          a quebrar.
        */}
        <nav aria-label="Documentos">
          <ul className="flex flex-col gap-2">
            <li>
              <Link href="/termos" className={cn(elo, 'text-apoio')}>
                Termos de uso
              </Link>
            </li>
            <li>
              <Link href="/privacidade" className={cn(elo, 'text-apoio')}>
                Política de privacidade
              </Link>
            </li>
          </ul>
        </nav>
      </div>
    </footer>
  );
}
