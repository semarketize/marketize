'use client';

import { useState } from 'react';
import { Card, Interruptor, TituloDeCard } from '@marketize/ui';
import type { Perfil } from '@marketize/core/dominio';

/**
 * Os avisos que a pessoa recebe.
 *
 * **Sem botão de salvar**, e isso é decisão, não esquecimento: interruptor é o
 * arquétipo do §8 para ajuste de efeito imediato — a pessoa vira a chave e a
 * coisa acontece. Botão de salvar ao lado de interruptor cria a dúvida "valeu
 * ou não valeu?", que é o que o arquétipo existe para não ter. Quando o
 * backend chegar, cada alternância vira uma chamada, com desfazer no toast.
 *
 * Por ora o efeito é local, como o resto do app enquanto roda sobre fixtures.
 */
export function Preferencias({ perfil }: { perfil: Perfil }) {
  const [avisosPorEmail, setAvisosPorEmail] = useState(perfil.avisosPorEmail);
  const [resumoSemanal, setResumoSemanal] = useState(perfil.resumoSemanal);

  return (
    <Card className="flex flex-col gap-6">
      {/* `h2` pelo mesmo motivo do card de Acesso: este card é seção de
          primeiro nível da página, não um bloco dentro de outra. */}
      <TituloDeCard como="h2">Avisos</TituloDeCard>

      <Interruptor
        rotulo="Avisar por e-mail"
        descricao="Quando algo precisa da sua aprovação, ou quando a equipe responde um pedido seu. Avisos de urgência continuam chegando mesmo com isto desligado."
        ligado={avisosPorEmail}
        aoAlternar={setAvisosPorEmail}
      />

      <Interruptor
        rotulo="Resumo semanal de desempenho"
        descricao="Toda segunda de manhã, um e-mail com o que as campanhas trouxeram na semana e o que os agentes fizeram."
        ligado={resumoSemanal}
        aoAlternar={setResumoSemanal}
      />
    </Card>
  );
}
