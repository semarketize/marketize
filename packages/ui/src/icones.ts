/**
 * Conjunto curado de ícones — docs/design-system.md §1.9.
 *
 * O Lucide traz mais de seis mil glifos. Deixar isso aberto garante que, em
 * seis meses, "campanha" apareça como megafone numa tela, foguete em outra e
 * gráfico numa terceira — e o desenho deixa de ajudar a leitura, que é a
 * única razão de ele existir.
 *
 * Por isso o pacote não reexporta o Lucide: reexporta esta lista, nomeada
 * pelo **significado no domínio** e não pelo desenho. Trocar o glifo de
 * `Campanhas` um dia é uma linha aqui, e a troca chega em todas as telas de
 * uma vez. Um nome que descreve o desenho (`Megafone`) impediria isso.
 *
 * Acrescentar aqui é barato e esperado. O que não se deve fazer é importar
 * `lucide-react` direto numa tela.
 *
 * **Uma exceção deliberada: `Gerenciagram`.** O Lucide removeu o Instagram
 * junto com os demais glifos de marca — não existe mais no pacote. Pedido
 * explícito foi que o ícone fosse idêntico ao logo, não um "parecido" dentro
 * do conjunto curado, e por isso vem de `GlifoDoInstagram`, desenhado à mão
 * e não do Lucide. Ele ainda satisfaz o mesmo tipo `LucideIcon` — `Icone.tsx`
 * não sabe a diferença — mas a fonte diverge do resto desta lista de
 * propósito, e é o único caso onde isso acontece.
 */
export { GlifoDoInstagram as Gerenciagram } from './componentes/GlifoDoInstagram';

export {
  // Navegação do cliente — fluxo-e-navegacao.md §5.1 (revisão de 15/09/2026:
  // 4 itens, Projetos substitui Campanhas no menu). `Campanhas` e
  // `Solicitacoes` continuam exportados: as telas /campanhas e /solicitacoes
  // seguem existindo, só saíram do menu principal.
  House as Inicio,
  Library as Projetos,
  Megaphone as Campanhas,
  MessageSquareText as Solicitacoes,
  Briefcase as Negocio,
  GraduationCap as Aprender,

  // Marketize Tools — funcionalidades anunciadas no menu do cliente antes de
  // existirem (fluxo-e-navegacao.md §5.1). Nomeados pelo que a ferramenta faz,
  // não pela plataforma que ela opera — `Gerenciagram` é a exceção registrada
  // acima, e vem de outro arquivo, não desta lista.
  ImagePlus as GeradorDeImagens,
  SquarePlay as GeradorDeVideos,
  Radar as AnaliseDeConcorrentes,
  Target as GerenciadorDeAnuncios,

  // Rodapé do menu do cliente, ao lado do card de usuário.
  Bell as Notificacoes,

  // Navegação do gestor — §5.2
  Inbox as Fila,
  Building2 as Contas,
  Activity as AtividadeDeAgente,
  Users as Usuarios,
  SlidersHorizontal as Autonomia,
  ScrollText as Auditoria,

  // Navegação de dentro de uma conta — §5.3. Ela substitui a global, então
  // precisa dos próprios glifos: reaproveitar `Contas` para "Visão geral"
  // faria o item da conta parecer o item que leva para fora dela.
  LayoutDashboard as Visao,
  LogOut as SairDaConta,

  // Estados — §1.3. O ícone acompanha o ponto e o texto, nunca os substitui.
  CircleCheck as Aprovado,
  Clock as Pendente,
  CircleX as Rejeitado,
  Sparkles as Automatico,
  TriangleAlert as Atencao,
  Info as Informacao,

  // Mídia e arquivos — §1.10
  Image as Imagem,
  Video as Video,
  FileText as Arquivo,
  Upload as Enviar,
  Trash2 as Remover,

  // Ações
  Plus as Adicionar,
  Check as Confirmar,
  X as Fechar,
  Search as Buscar,
  ListFilter as Filtrar,
  Eye as Ver,
  EyeOff as Ocultar,
  Pause as Pausar,
  Play as Retomar,
  Power as Interromper,
  ExternalLink as LinkExterno,
  ChevronRight as Avancar,
  ChevronLeft as Voltar,
  ArrowRight as Seguir,

  // Métrica e dinheiro — §4, sempre com o número ao lado
  TrendingUp as Subindo,
  TrendingDown as Descendo,
  Wallet as Fee,
  ChartNoAxesColumn as Metricas,
  // O botão de copiar o código do PIX. Nomeado pela ação e não pelo desenho:
  // se um dia o glifo de duas folhas virar outro, troca aqui e chega em todo
  // lugar que copia alguma coisa.
  Copy as Copiar,

  // Conta e sessão
  User as Pessoa,
  Mail as Email,
  Lock as Senha,
  LogOut as Sair,
  Settings as Ajustes,
  ShieldCheck as Seguranca,
  Link2 as Conexao,
  Calendar as Prazo,

  // Conteúdo educacional e ordenação — entram com o portal de cursos.
  BookOpen as Cursos,
  ArrowUp as Subir,
  ArrowDown as Descer,
  SquarePen as Editar,

  // Leitura de relatório.
  Columns3 as Colunas,
  Lightbulb as Insight,

  // Suporte. Interrogação em círculo — o glifo que o público já lê como
  // "ajuda" em qualquer produto, e é essa a razão de não inventar outro.
  CircleHelp as Suporte,

  // A conversa do cliente com o agente, no painel. **Dois balões, e não um**:
  // `MessageSquareText` já é `Solicitacoes`, e dois itens de menu com o mesmo
  // glifo é um menu onde o olho erra o alvo. Dois balões também dizem o que a
  // tela é — uma troca, não um pedido.
  MessagesSquare as Conversa,

  // Marketing — o CRM dos leads de captação (20/10/2026).
  //
  // `Leads` e não `Contatos`: no domínio deste produto `contatos` já quer
  // dizer "número que falou com o agente" (ADR-0014), e um ícone chamado
  // assim no menu apontaria para a coisa errada.
  //
  // `Campanhas` seria o megafone — mas ele já é a campanha de anúncio do
  // cliente, e repetir o glifo faria "minha campanha de mídia" e "a feira de
  // onde o lead veio" parecerem a mesma coisa na barra lateral.
  ContactRound as Leads,
  Tag as Etiqueta,
  Download as Baixar,
} from 'lucide-react';

export type { LucideIcon } from 'lucide-react';
