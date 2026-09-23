/**
 * O que cada agente escreve enquanto o plano nasce.
 *
 * Mora fora do componente porque é conteúdo de tela, não mecânica de
 * streaming: `GeracaoDoPlano` sabe retomar de onde parou e não deve saber nada
 * sobre padaria. Enquanto não há backend, é fixture — e sai daqui no dia em
 * que o texto vier do modelo.
 *
 * `parcial` é sempre um prefixo literal de `completo`. Se os dois divergirem,
 * "continuar de onde parou" passaria a reescrever o começo, que é exatamente o
 * que o §10 proíbe.
 */

const ESTRATEGICO_PARCIAL = `Sua padaria vive de dois movimentos: o café da manhã, entre 6h e 9h, e a encomenda de bolo, que concentra em datas comemorativas. São públicos diferentes e exigem anúncios diferentes — tratar os dois como "clientes da padaria" é o erro que faz o custo por resultado subir sem ninguém entender por quê.

Para o café da manhã, o que funciona é alcance de bairro com raio curto e horário limitado`;

export const ESTRATEGICO = {
  parcial: ESTRATEGICO_PARCIAL,
  completo: `${ESTRATEGICO_PARCIAL} — das 6h às 9h, não o dia inteiro. Fora dessa janela o anúncio aparece para quem não está decidindo onde tomar café, e cada impressão dessas é verba gasta sem chance de virar visita.

Para a encomenda de bolo, o movimento é outro: o público busca com antecedência e compara. Aqui vale anúncio que aparece na pesquisa, com prazo e faixa de preço visíveis, porque quem encomenda quer saber se cabe no orçamento antes de conversar.

O que não vamos fazer: campanha de alcance genérico para "moradores de Belo Horizonte". A cidade tem 2,5 milhões de pessoas e a sua padaria atende quem está a dez minutos a pé. Alcance amplo gastaria a verba do mês em uma semana sem trazer uma visita a mais.`,
};

const MIDIA_PARCIAL = `Dos R$ 2.000,00 do mês, R$ 1.200,00 vão para o café da manhã e R$ 800,00 para a encomenda de bolo. A divisão não é meio a meio porque os dois não custam o mesmo: alcance de bairro é barato e converte em visita; encomenda disputa espaço na pesquisa com confeitaria`;

export const MIDIA = {
  parcial: MIDIA_PARCIAL,
  completo: `${MIDIA_PARCIAL} de toda a cidade, e cada clique sai mais caro.

O café da manhã roda de segunda a sexta, das 5h30 às 9h30. Meia hora antes do movimento começar, para o anúncio já estar entregue quando a pessoa decide onde parar.

A encomenda de bolo roda o dia inteiro, mas concentra 60% da verba nas duas semanas antes de cada data comemorativa. Nas outras semanas ela fica no mínimo, só para não perder o aprendizado da plataforma.

A taxa de gestão sobre esta verba é de 20%, e ele aparece com a memória de cálculo completa antes de você aprovar qualquer coisa.`,
};
