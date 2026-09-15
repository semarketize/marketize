'use client';

import { useState } from 'react';
import { cn } from '../cn';
import { Campo, type PropsDeCampo } from './Campo';
import { Icone } from './Icone';
import { Ocultar, Ver } from '../icones';

/**
 * `type` e `acessorio` saem: os dois são o que este componente *é*. Quem os
 * passasse de fora desligaria o olho ou revelaria a senha por engano.
 *
 * `rotulo` vira opcional porque o padrão cobre o caso normal. Continua
 * aceito para o formulário de troca de senha, onde há dois campos e "Senha"
 * nos dois não diz qual é qual.
 */
export type PropsDeCampoDeSenha = Omit<PropsDeCampo, 'type' | 'acessorio' | 'rotulo'> & {
  rotulo?: string;
};

/**
 * Campo de senha com o botão de revelar — docs/design-system.md §1.5 e §4.
 *
 * O motivo não é conforto. A senha é o único campo do produto em que a pessoa
 * digita sem ver o que digitou, e o público aqui é dono de restaurante no
 * celular, com o polegar — onde a troca de caractere é mais provável e a
 * correção às cegas é mais cara. Sem o olho, o erro de digitação só aparece
 * como "senha incorreta", que é indistinguível de ter esquecido a senha. A
 * pessoa vai para a recuperação de conta por um typo.
 *
 * Começa oculto, sempre. Revelar é escolha de quem digita, não padrão da
 * tela: a senha aparece em pé numa cozinha, num balcão, numa tela partilhada.
 *
 * O estado não é mantido entre montagens de propósito. Um campo que lembra
 * que a senha estava visível a revela sozinho na próxima vez — e aí a pessoa
 * já não escolheu nada.
 */
export function CampoDeSenha({ rotulo = 'Senha', ...resto }: PropsDeCampoDeSenha) {
  const [visivel, setVisivel] = useState(false);

  return (
    <Campo
      {...resto}
      rotulo={rotulo}
      type={visivel ? 'text' : 'password'}
      acessorio={
        <button
          type="button"
          onClick={() => setVisivel((antes) => !antes)}
          /*
            O nome do botão diz a **ação**, não o estado — "Mostrar senha"
            quando está oculta, "Ocultar senha" quando está visível. É o que
            um botão faz.

            Sem `aria-pressed` junto. Os dois somados fazem o leitor de tela
            anunciar "Ocultar senha, pressionado", que descreve duas coisas
            contraditórias sobre a mesma tecla. Rótulo que troca é o padrão do
            GOV.UK e é o que não confunde.
          */
          aria-label={visivel ? 'Ocultar senha' : 'Mostrar senha'}
          className={cn(
            'alvo-de-toque grid size-9 place-items-center rounded-controle',
            'text-muted transition-colors duration-(--movimento-rapido) ease-out',
            'hover:bg-mist hover:text-ink',
            'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal-600',
          )}
        >
          {/*
            Sem `rotulo` no ícone: o `aria-label` do botão já nomeia o
            controle, e um ícone rotulado dentro dele anunciaria a mesma
            coisa duas vezes (§1.9).
          */}
          <Icone de={visivel ? Ocultar : Ver} tamanho="acao" />
        </button>
      }
    />
  );
}
