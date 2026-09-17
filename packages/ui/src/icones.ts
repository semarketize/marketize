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
 */
export {
  // Navegação do cliente — fluxo-e-navegacao.md §5.1 (revisão de 15/09/2026:
  // 4 itens, Projetos substitui Campanhas no menu). `Campanhas` e
  // `Solicitacoes` continuam exportados: as telas /campanhas e /solicitacoes
  // seguem existindo, só saíram do menu principal.
  House as Inicio,
  FolderKanban as Projetos,
  Megaphone as Campanhas,
  MessageSquareText as Solicitacoes,
  Store as Negocio,
  GraduationCap as Aprender,

  // Marketize Tools — funcionalidades anunciadas no menu do cliente antes de
  // existirem (fluxo-e-navegacao.md §5.1). Nomeados pelo que a ferramenta faz,
  // não pela plataforma que ela opera: `Instagram` foi removido do Lucide junto
  // com os demais ícones de marca, e depender de glifo de marca já era contra a
  // regra deste arquivo.
  ImagePlus as GeradorDeImagens,
  Clapperboard as GeradorDeVideos,
  Radar as AnaliseDeConcorrentes,
  AtSign as Gerenciagram,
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

  // Conta e sessão
  User as Pessoa,
  Mail as Email,
  Lock as Senha,
  LogOut as Sair,
  Settings as Ajustes,
  ShieldCheck as Seguranca,
  Link2 as Conexao,
  Calendar as Prazo,
} from 'lucide-react';

export type { LucideIcon } from 'lucide-react';
