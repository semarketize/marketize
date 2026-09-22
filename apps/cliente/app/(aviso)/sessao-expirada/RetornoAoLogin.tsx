'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Icone, aparenciaDeBotao } from '@marketize/ui';
import { Seguir } from '@marketize/ui/icones';
import { TelaDeAviso } from '../TelaDeAviso';

/**
 * O §10 exige preservar a rota pretendida e voltar a ela depois do login — e é
 * o `?de=` que carrega isso até aqui e de volta para `/entrar`.
 *
 * **Só caminho interno passa.** Um destino vindo da URL é entrada não
 * confiável: sem esta checagem, `/sessao-expirada?de=https://outro-site`
 * produziria um botão dentro da Marketize que leva para fora — o padrão
 * clássico de redirecionamento aberto, e a isca perfeita para phishing, já que
 * a pessoa acabou de ver uma tela legítima pedindo para ela entrar de novo.
 *
 * Duas barras no começo também são recusadas: `//outro-site` é protocolo
 * relativo, e o navegador o trata como endereço externo.
 */
function destinoSeguro(bruto: string | null): string | null {
  if (bruto === null) return null;
  if (!bruto.startsWith('/') || bruto.startsWith('//')) return null;
  return bruto;
}

export function RetornoAoLogin() {
  const destino = destinoSeguro(useSearchParams().get('de'));

  const entrar = destino === null ? '/entrar' : `/entrar?de=${encodeURIComponent(destino)}`;

  return (
    <TelaDeAviso
      titulo="Sua sessão expirou"
      explicacao="Por segurança, o acesso encerra depois de um tempo sem uso. Entre de novo para continuar."
      tranquilizador={
        destino === null
          ? 'Nada do que você estava fazendo foi perdido — o que já estava salvo continua salvo.'
          : 'Depois de entrar, você volta exatamente para a tela em que estava.'
      }
      acoes={
        <Link href={entrar} className={aparenciaDeBotao({ variante: 'primaria', tamanho: 'lg' })}>
          <Icone de={Seguir} tamanho="acao" />
          Entrar de novo
        </Link>
      }
    />
  );
}
