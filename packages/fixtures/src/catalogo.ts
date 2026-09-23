import { imagemFicticia } from './imagem-ficticia';
import type { Curso, ProgressoDoAluno } from './tipos';

/**
 * O catálogo de cursos — e ele mora num módulo próprio por **segurança**, não
 * por organização.
 *
 * `CURSOS` inclui rascunhos: o texto inteiro de um curso que ainda não foi ao
 * ar. Em ESM um import é do módulo inteiro, e um barril como `index.ts` junta
 * tudo — então, enquanto isto vivia em `dados.ts`, qualquer componente
 * `'use client'` que importasse `CONTA_DEMO` pelo índice levava o rascunho
 * para o bundle do navegador. **Foi medido: o texto aparecia em
 * `chunks/app/(app)/layout.js`.** O ADR-0002 proíbe exatamente isso.
 *
 * Por isso este módulo **não é reexportado pelo `index.ts`**. Quem precisa do
 * catálogo importa de `@marketize/fixtures/cursos`, que é território de
 * componente de servidor e do app gestor.
 */

/* ─────────────────────────── Cursos e aulas ────────────────────────────── */

/**
 * O catálogo. Dois cursos escritos por inteiro e um em rascunho.
 *
 * O rascunho não é enfeite: sem ele, a tela do gestor nunca é vista no estado
 * que mais importa — o de um curso que existe e que o cliente **não** pode
 * ver. É o estado onde o vazamento de conteúdo aconteceria.
 */
export const CURSOS: Curso[] = [
  {
    id: 'c-fundamentos',
    slug: 'o-basico-do-dinheiro',
    titulo: 'O básico do dinheiro',
    descricao:
      'Antes de anunciar, entender para onde vai cada real. É o curso que evita a conversa mais cara do começo — a de descobrir no fim do mês que o dinheiro foi para outro lugar.',
    capa: imagemFicticia('O básico do dinheiro', 1280, 720),
    banner: imagemFicticia('O básico do dinheiro', 1500, 500),
    estado: 'publicado',
    publicadoEm: '2026-07-14',
    atualizadoEm: '2026-09-02',
    modulos: [
      {
        id: 'm-verba',
        titulo: 'Verba e taxa de gestão',
        resumo: 'Os dois pagamentos que todo mundo confunde no primeiro mês.',
        aulas: [
          {
            id: 'a-verba-e-taxa',
            slug: 'verba-e-taxa',
            titulo: 'O que é verba e o que é taxa de gestão',
            duracaoEmMinutos: 6,
            capa: imagemFicticia('Verba e taxa', 1280, 720),
            resumo:
              'A confusão mais cara do começo é achar que tudo que você paga vai para o anúncio. São dois pagamentos diferentes, para dois lugares diferentes.',
            pontos: [
              'A verba vai para a Meta ou o Google e vira alcance. Esse dinheiro nunca passa pela Marketize.',
              'A taxa de gestão é o que você paga para a Marketize operar. Ela é uma porcentagem da verba, e cai quanto maior ela for.',
              'Se num mês você não investir nada, não há taxa. Não existe assinatura.',
            ],
          },
          {
            id: 'a-quanto-investir',
            slug: 'quanto-investir-no-comeco',
            titulo: 'Quanto investir no começo',
            duracaoEmMinutos: 8,
            capa: imagemFicticia('Quanto investir', 1280, 720),
            resumo:
              'Não existe valor mínimo mágico. Existe um valor abaixo do qual a plataforma não consegue aprender quem responde ao seu anúncio — e aí você paga para não descobrir nada.',
            pontos: [
              'Pense no custo de trazer um cliente, não no total do mês. Se uma visita vale R$ 40 para você, R$ 400 no mês precisam trazer dez.',
              'Começar muito baixo é pior que esperar: a plataforma precisa de volume para achar seu público, e verba curta trava o aprendizado.',
              'Aumente devagar e só depois de ver o custo por resultado estabilizar. Dobrar a verba de uma vez reinicia o aprendizado.',
            ],
          },
          {
            id: 'a-quando-parar',
            slug: 'quando-pausar-uma-campanha',
            titulo: 'Quando pausar uma campanha',
            duracaoEmMinutos: 5,
            capa: imagemFicticia('Quando pausar', 1280, 720),
            resumo:
              'Pausar cedo demais é o erro mais comum, e pausar tarde demais é o mais caro. Os dois têm o mesmo sinal para observar.',
            pontos: [
              'Não julgue nos primeiros três dias. É o período em que a plataforma ainda está testando quem responde.',
              'O sinal de parar é o custo por resultado subindo por mais de uma semana com a mesma arte e o mesmo público.',
              'Férias, reforma e falta de estoque são motivos legítimos de pausa — e pausar não apaga nada do que já foi aprendido.',
            ],
          },
        ],
      },
      {
        id: 'm-resultados',
        titulo: 'Ler os resultados',
        resumo: 'O único número que responde se está valendo a pena.',
        aulas: [
          {
            id: 'a-custo-por-resultado',
            slug: 'custo-por-resultado',
            titulo: 'Ler o custo por resultado sem se enganar',
            duracaoEmMinutos: 9,
            capa: imagemFicticia('Custo por resultado', 1280, 720),
            resumo:
              'É o único número que responde se o anúncio está valendo a pena. Curtida, alcance e visualização não pagam conta — e é por isso que eles não abrem esta tela.',
            pontos: [
              'Custo por resultado é a verba gasta dividida pelo número de vezes que alguém fez o que você queria: mandar mensagem, ligar, ir até a loja.',
              'Compare com o seu ticket médio, não com o do vizinho. R$ 4 por conversa é caro para quem vende pão e barato para quem vende bolo de casamento.',
              'Os primeiros dias sempre saem mais caros. A plataforma está aprendendo quem responde, e julgar na primeira semana é julgar o aprendizado.',
            ],
          },
          {
            id: 'a-metricas-vaidade',
            slug: 'metricas-que-nao-pagam-conta',
            titulo: 'As métricas que não pagam conta',
            duracaoEmMinutos: 7,
            capa: imagemFicticia('Métricas de vaidade', 1280, 720),
            resumo:
              'Alcance alto com caixa vazio é o desfecho mais frustrante de um anúncio — e o mais fácil de produzir sem querer.',
            pontos: [
              'Alcance conta quantas pessoas viram. Não conta quantas se importaram, e muito menos quantas entraram na loja.',
              'Curtida em anúncio raramente vira venda. Ela vira sensação de que está funcionando, que é o que atrasa a correção.',
              'Se você só pode olhar um número por semana, olhe o custo por resultado. Ele já contém a resposta dos outros.',
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'c-criativos',
    slug: 'fotos-que-vendem',
    titulo: 'Fotos que vendem',
    descricao:
      'A arte do anúncio decide mais que o texto. E dá para resolver com o celular que você já tem — o que separa uma foto que vende de uma que passa batido é luz, fundo e distância.',
    capa: imagemFicticia('Fotos que vendem', 1280, 720),
    banner: imagemFicticia('Fotos que vendem', 1500, 500),
    estado: 'publicado',
    publicadoEm: '2026-08-28',
    atualizadoEm: '2026-09-15',
    modulos: [
      {
        id: 'm-fotografar',
        titulo: 'Fotografar com o celular',
        aulas: [
          {
            id: 'a-luz-e-fundo',
            slug: 'luz-e-fundo',
            titulo: 'Luz e fundo: o que decide a foto',
            duracaoEmMinutos: 11,
            capa: imagemFicticia('Luz e fundo', 1280, 720),
            resumo:
              'Não precisa de câmera nem de estúdio. Os dois ajustes que mudam mais a foto são de graça e ficam a três passos do balcão.',
            pontos: [
              'Luz da janela, de lado, sempre ganha do flash. Flash achata o produto e estoura o brilho de qualquer coisa envidraçada.',
              'Fundo limpo: uma bancada sem papel, sem caixa, sem mão aparecendo. O olho vai para o que está sobrando, não para o que você quer vender.',
              'Chegue mais perto do que parece certo. Foto de longe vira "uma padaria"; foto de perto vira "aquele pão de queijo".',
            ],
          },
          {
            id: 'a-quantas-fotos',
            slug: 'quantas-fotos-o-agente-precisa',
            titulo: 'Quantas fotos o agente precisa',
            duracaoEmMinutos: 4,
            capa: imagemFicticia('Quantas fotos', 1280, 720),
            resumo:
              'Mandar trinta fotos parecidas atrasa o trabalho. Mandar três boas e diferentes entre si resolve uma campanha inteira.',
            pontos: [
              'Três ângulos do mesmo produto valem mais que dez fotos do mesmo ângulo.',
              'Inclua uma foto do lugar, não só do produto: ela responde "onde fica" antes de a pessoa perguntar.',
              'Foto com gente costuma render mais que foto de produto sozinho — desde que a pessoa esteja usando ou comendo, não posando.',
            ],
          },
          {
            id: 'a-video-simples',
            slug: 'video-de-quinze-segundos',
            titulo: 'O vídeo de quinze segundos',
            duracaoEmMinutos: 8,
            capa: imagemFicticia('Vídeo curto', 1280, 720),
            resumo:
              'Vídeo curto feito no balcão costuma superar a foto mais bonita. O motivo é movimento, não produção.',
            pontos: [
              'Quinze segundos, gravado na vertical, sem edição. Mais longo que isso e a maioria não chega ao fim.',
              'Mostre a coisa acontecendo: o pão saindo do forno, a tesoura cortando, a caixa sendo montada.',
              'Grave com som ambiente e legenda depois. Metade das pessoas assiste sem som, e a outra metade gosta do barulho do lugar.',
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'c-whatsapp',
    slug: 'atender-no-whatsapp',
    titulo: 'Atender no WhatsApp',
    descricao:
      'O anúncio traz a conversa. O que acontece depois dela é o que vira venda — e é a parte que quase ninguém prepara.',
    capa: imagemFicticia('Atender no WhatsApp', 1280, 720),
    banner: imagemFicticia('Atender no WhatsApp', 1500, 500),
    estado: 'rascunho',
    atualizadoEm: '2026-09-20',
    modulos: [
      {
        id: 'm-primeira-resposta',
        titulo: 'A primeira resposta',
        aulas: [
          {
            id: 'a-tempo-de-resposta',
            slug: 'o-tempo-que-voce-tem',
            titulo: 'O tempo que você tem para responder',
            duracaoEmMinutos: 6,
            capa: imagemFicticia('Tempo de resposta', 1280, 720),
            resumo:
              'Quem manda mensagem por causa de um anúncio está decidindo naquele momento. A janela é mais curta do que parece.',
            pontos: [
              'Responder em até cinco minutos muda a taxa de conversão mais que qualquer ajuste no anúncio.',
              'Uma resposta automática segura a pessoa, mas só se disser quando alguém de verdade vai responder.',
              'Depois de uma hora, a maioria já resolveu em outro lugar — e o dinheiro daquele clique foi embora junto.',
            ],
          },
        ],
      },
    ],
  },
];

/**
 * O progresso da conta de demonstração.
 *
 * Deliberadamente **no meio** do primeiro curso: é o estado que alimenta o
 * herói "continue de onde parou" e a prateleira "Continuar". Com tudo zerado
 * ou tudo concluído, as duas sumiriam da tela e ninguém conseguiria revisá-las.
 */
export const PROGRESSO_DEMO: ProgressoDoAluno = {
  contaId: 'padaria-souza',
  aulasConcluidas: ['a-verba-e-taxa', 'a-quanto-investir'],
  ultimaAula: 'a-quando-parar',
};
