/**
 * O lead de uma página de captação — quem deixou o contato e ainda não é nada.
 *
 * **Três coisas que ele não é**, e a distinção é o ADR-0014 levado a sério:
 * não é `users`, porque um `users` existir já significa cadastro completo e
 * meio cadastro é exatamente o que a separação evita; não é `contatos`, porque
 * aquilo quer dizer "este número falou com o agente", e quem preencheu um
 * formulário na feira não falou com ninguém; e não é conta, porque não há
 * negócio nenhum sob gestão.
 *
 * **Por que a validação mora aqui e não na página.** O destino do lead ainda
 * não está decidido — hoje ele é um arquivo no servidor, amanhã é uma tabela.
 * Com as regras num módulo só, a página e o destino nunca discordam sobre o
 * que é um lead válido, e a reprodução do arquivo para o banco não precisa
 * re-decidir nada. É o mesmo motivo de `briefingDe` existir.
 *
 * O telefone chega **já em E.164**: normalizar o que a pessoa digitou é
 * trabalho de `telefoneDigitado`, em `@marketize/whatsapp`, e trazer aquele
 * pacote para dentro do `core` faria um ciclo de dependência.
 */

/**
 * O que a página oferece como segmento.
 *
 * Fechado, e curto de propósito: são os quatro tipos de negócio que o produto
 * nomeia (restaurante, clínica, loja, barbearia) mais a saída honesta. Um
 * campo de texto livre aqui daria uma coluna com "restaurante", "Restaurante",
 * "rest." e "comida" como quatro segmentos diferentes — e é por segmento que
 * se decide com quem falar primeiro.
 *
 * `outro` existe porque a lista está errada para alguém, sempre. Sem ela, essa
 * pessoa escolhe o item menos errado e suja o dado de quem escolheu certo.
 */
export const SEGMENTOS = {
  restaurante: 'Restaurante, bar ou lanchonete',
  clinica: 'Clínica ou consultório',
  loja: 'Loja ou comércio',
  beleza: 'Barbearia, salão ou estética',
  outro: 'Outro tipo de negócio',
} as const;

export type Segmento = keyof typeof SEGMENTOS;

export const SEGMENTOS_NA_ORDEM = Object.keys(SEGMENTOS) as Segmento[];

export function ehSegmento(valor: string): valor is Segmento {
  return valor in SEGMENTOS;
}

/**
 * O texto que a pessoa leu antes de enviar, e a versão dele.
 *
 * **A versão é o que torna o consentimento defensável.** Guardar só a data
 * responde "quando ela concordou"; guardar a versão responde "com o quê" —
 * que é a pergunta que importa quando o texto mudar. Mudar o texto abaixo
 * obriga a mudar a versão, e é por isso que os dois moram na mesma constante.
 */
export const CONSENTIMENTO = {
  versao: 'finc-v1',
  texto:
    'Ao enviar, você autoriza a Marketize a guardar esses dados e a falar com você pelo WhatsApp sobre os serviços dela. Pode pedir a exclusão quando quiser.',
} as const;

/** O que a página coleta, do jeito que sai dos campos. */
export type RespostasDaCaptura = {
  nome: string;
  /** Já em E.164, com `+` — normalizado na borda por `telefoneDigitado`. */
  telefone: string;
  negocio: string;
  /** Opcional. Aceita `@nome`, `nome` ou a URL do perfil. */
  instagram: string;
  segmento: string;
};

/** O lead pronto para ser guardado, em qualquer destino. */
export type LeadCapturado = {
  nome: string;
  telefone: string;
  negocio: string;
  instagram: string | null;
  segmento: Segmento;
  origem: string;
  consentimentoVersao: string;
  consentimentoEm: Date;
};

export type Recusa = { ok: false; campo: keyof RespostasDaCaptura; mensagem: string };
export type Aceito = { ok: true; lead: LeadCapturado };

/** Nome e negócio: o suficiente para não aceitar uma letra nem um parágrafo. */
const MINIMO_DE_TEXTO = 2;
const MAXIMO_DE_TEXTO = 120;

/** O que o Instagram aceita num nome de usuário: letras, números, ponto e `_`. */
const HANDLE = /^[A-Za-z0-9._]{1,30}$/;

/** O host do Instagram, nas duas grafias que aparecem em link copiado. */
const HOST_DO_INSTAGRAM = new Set(['instagram.com', 'www.instagram.com']);

/**
 * Um domínio no lugar do handle.
 *
 * `padaria.souza` é handle legítimo — ponto é caractere válido. `facebook.com`
 * não é, e foi exatamente o que passou na primeira versão desta função: o
 * link do Facebook, sem barra depois do domínio, virava o "handle"
 * `facebook.com`. Recusar quem termina em TLD conhecido custa, no pior caso,
 * um campo opcional vazio para um perfil que de fato se chame `algo.com` —
 * contra guardar o endereço de outra rede como se fosse o Instagram da pessoa.
 */
const TERMINA_EM_DOMINIO = /\.(com|com\.br|br|net|org|me|co|io)$/i;

/** E.164: `+` e de 10 a 15 dígitos. O `telefoneDigitado` já garante isto. */
const E164 = /^\+\d{10,15}$/;

/**
 * O handle do Instagram, a partir de qualquer coisa que a pessoa cole.
 *
 * Ela vai colar `@padariasouza`, `padariasouza`,
 * `instagram.com/padariasouza` e `https://www.instagram.com/padariasouza/?hl=pt`
 * — os quatro são o mesmo perfil, e guardá-los como escritos daria quatro
 * valores para o mesmo negócio. Guardamos o handle nu, que é o que a API da
 * Meta pede depois (ADR-0012).
 *
 * Devolve `null` quando não dá para extrair um handle, inclusive do vazio: o
 * campo é opcional, e recusar o envio por causa dele seria perder o lead por
 * um dado que a gente nem exige.
 */
export function normalizarInstagram(bruto: string): string | null {
  const valor = bruto.trim().replace(/^https?:\/\//i, '');
  if (valor === '') return null;

  // Com barra, é link: só vale se o host for o do Instagram. Sem esta
  // conferência, `facebook.com/padaria` entrava como handle `facebook.com`.
  const barra = valor.indexOf('/');
  if (barra !== -1) {
    const host = valor.slice(0, barra).toLowerCase();
    if (!HOST_DO_INSTAGRAM.has(host)) return null;
    const caminho = valor.slice(barra + 1).split(/[/?#]/)[0] ?? '';
    return aceitarHandle(caminho);
  }

  return aceitarHandle(valor);
}

function aceitarHandle(bruto: string): string | null {
  const handle = bruto.replace(/^@+/, '');
  if (!HANDLE.test(handle)) return null;
  if (TERMINA_EM_DOMINIO.test(handle)) return null;
  return handle;
}

/**
 * Valida e normaliza as respostas, ou diz **qual campo** está errado.
 *
 * Devolver o campo junto da mensagem não é luxo: a página precisa levar a
 * pessoa de volta ao passo errado, e uma mensagem solta num formulário de
 * cinco telas obriga quem errou a procurar onde.
 */
export function leadCapturado(
  respostas: RespostasDaCaptura,
  contexto: { origem: string; agora: Date },
): Aceito | Recusa {
  const nome = respostas.nome.trim().replace(/\s+/g, ' ');
  if (nome.length < MINIMO_DE_TEXTO || nome.length > MAXIMO_DE_TEXTO) {
    return { ok: false, campo: 'nome', mensagem: 'Escreva seu nome.' };
  }

  if (!E164.test(respostas.telefone)) {
    return { ok: false, campo: 'telefone', mensagem: 'Esse número não parece completo.' };
  }

  const negocio = respostas.negocio.trim().replace(/\s+/g, ' ');
  if (negocio.length < MINIMO_DE_TEXTO || negocio.length > MAXIMO_DE_TEXTO) {
    return { ok: false, campo: 'negocio', mensagem: 'Escreva o nome do seu negócio.' };
  }

  if (!ehSegmento(respostas.segmento)) {
    return { ok: false, campo: 'segmento', mensagem: 'Escolha o tipo do seu negócio.' };
  }

  return {
    ok: true,
    lead: {
      nome,
      telefone: respostas.telefone,
      negocio,
      instagram: normalizarInstagram(respostas.instagram),
      segmento: respostas.segmento,
      origem: contexto.origem,
      consentimentoVersao: CONSENTIMENTO.versao,
      consentimentoEm: contexto.agora,
    },
  };
}

/**
 * De qual campanha um pedido veio, a partir do `Host` — `finc` para
 * `finc.semarketize.com`.
 *
 * É isto que permite a próxima feira ser um registro de DNS novo apontando
 * para o mesmo app: nenhum deploy, nenhuma variável, nenhum código.
 *
 * **O `Host` vem do cliente, então ele é conferido e não obedecido.** Alguém
 * pode forjá-lo; o estrago possível é um lead rotulado com a campanha errada,
 * e não acesso a coisa nenhuma. Ainda assim o valor passa por um formato
 * fechado — o que não casa cai no padrão em vez de virar rótulo, e nada que
 * venha de fora chega inteiro a uma coluna.
 */
const FORMATO_DA_CAMPANHA = /^[a-z0-9-]{2,30}$/;

/** Subdomínios que existem e não são campanha. */
const NAO_E_CAMPANHA = new Set(['www', 'app', 'gestor']);

export function campanhaDoHost(host: string | null, padrao: string): string {
  if (host === null) return padrao;

  const rotulos = (host.split(':')[0] ?? '').toLowerCase().split('.');

  /*
    **Campanha exige subdomínio, logo três rótulos.** `semarketize.com` tem
    dois e devolvia a campanha "semarketize" — quem abrisse o domínio raiz
    gravaria lead numa campanha que não existe. O mesmo corte dispensa
    `localhost`, que tem um só.
  */
  if (rotulos.length < 3) return padrao;

  const primeiro = rotulos[0] ?? '';
  if (!FORMATO_DA_CAMPANHA.test(primeiro)) return padrao;
  if (NAO_E_CAMPANHA.has(primeiro)) return padrao;
  // Endereço IP tem quatro rótulos e nenhum subdomínio: `127.0.0.1` daria "127".
  if (/^\d+$/.test(primeiro)) return padrao;

  return primeiro;
}
