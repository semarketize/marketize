import {
  AnaliseDeConcorrentes,
  GeradorDeImagens,
  GeradorDeVideos,
  GerenciadorDeAnuncios,
  Gerenciagram,
  type LucideIcon,
} from '@marketize/ui/icones';
import type { ProporcaoDeMidia } from '@marketize/ui';

/**
 * As ferramentas da categoria "Marketize Tools" — fluxo-e-navegacao.md §5.1.
 *
 * Fonte única: o menu monta os itens a partir daqui e a rota `[ferramenta]`
 * resolve o slug aqui. Enquanto eram duas listas, bastava alguém renomear uma
 * ferramenta num lado para o menu apontar para uma página que não existe.
 *
 * Nenhuma existe ainda, e todas são clicáveis: quem clica chega numa tela que
 * explica o que vem e oferece o caminho que **já** funciona — pedir para a
 * equipe fazer. É a diferença entre anunciar e prometer no vazio.
 */
export type Ferramenta = {
  slug: string;
  nome: string;
  /** O que ela vai fazer, em uma frase, na segunda pessoa. */
  promessa: string;
  /** O que dá para fazer hoje, enquanto ela não chega. */
  enquantoIsso: string;
  icone: LucideIcon;
  /**
   * A forma do que vai aparecer na tela, para a prévia esmaecida do
   * `EstadoVazio` (ADR-0008 §3). Varia por ferramenta porque o resultado de
   * cada uma tem formato diferente — e é justamente isso que diferencia prévia
   * de ilustração.
   */
  previa: ProporcaoDeMidia;
};

export const FERRAMENTAS: Ferramenta[] = [
  {
    slug: 'imagens',
    nome: 'Gerador de imagens',
    promessa:
      'Criar imagens de anúncio a partir de uma foto do seu produto, sem precisar de designer.',
    enquantoIsso:
      'Envie suas fotos em Meu negócio e peça um criativo novo: a equipe monta e você aprova antes de ir para o ar.',
    icone: GeradorDeImagens,
    previa: 'quadrado',
  },
  {
    slug: 'videos',
    nome: 'Gerador de vídeos',
    promessa: 'Montar vídeos curtos para anúncio a partir das suas fotos e de um roteiro pronto.',
    enquantoIsso: 'Peça um vídeo à equipe descrevendo o que você quer mostrar.',
    icone: GeradorDeVideos,
    previa: 'paisagem',
  },
  {
    slug: 'concorrentes',
    nome: 'Análise de concorrentes',
    promessa: 'Ver quais anúncios os negócios parecidos com o seu estão rodando na sua região.',
    enquantoIsso:
      'Peça uma análise: a equipe olha os concorrentes da sua praça e te devolve o que encontrou.',
    icone: AnaliseDeConcorrentes,
    previa: 'retrato',
  },
  {
    slug: 'gerenciagram',
    nome: 'Gerenciagram',
    promessa: 'Publicar e agendar os posts do seu Instagram sem sair daqui.',
    enquantoIsso: 'Peça um calendário de posts e a equipe prepara junto com as campanhas.',
    icone: Gerenciagram,
    previa: 'retrato',
  },
  {
    slug: 'anuncios',
    nome: 'Gerenciador de anúncios',
    promessa: 'Ajustar verba, público e horário das suas campanhas direto na tela, sem pedir.',
    enquantoIsso: 'Peça o ajuste e a equipe aplica — toda mudança aparece em Projetos.',
    icone: GerenciadorDeAnuncios,
    previa: 'paisagem',
  },
];

export function acharFerramenta(slug: string): Ferramenta | undefined {
  return FERRAMENTAS.find((ferramenta) => ferramenta.slug === slug);
}
