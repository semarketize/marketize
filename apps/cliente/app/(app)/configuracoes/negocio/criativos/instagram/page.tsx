import Link from 'next/link';
import {
  Alerta,
  AreaCarregando,
  CabecalhoDePagina,
  CartaoDeMidia,
  Esqueleto,
  EstadoVazio,
  GradeDeCartoes,
  Icone,
  aparenciaDeBotao,
} from '@marketize/ui';
import { Gerenciagram, Voltar } from '@marketize/ui/icones';
import { postsDoInstagram } from '../../../../../_dados/criativos';
import { lerEstado, type PropsDePagina } from '../../../../../_dev/estado';

export const metadata = { title: 'Posts do Instagram · Marketize' };

/**
 * Os posts que o negócio já publicou, para virarem anúncio sem produzir arte
 * nova (ADR-0012 §3).
 *
 * **Rota própria, e é o ponto inteiro desta tela.** A escolha de publicação
 * existente já existe dentro do assistente de criar campanha — só que lá ela
 * mora num modal, que não tem endereço. O agente precisa conseguir mandar
 * "seus posts estão aqui: <link>" pelo WhatsApp e a pessoa cair direto na
 * grade. É o mesmo argumento que `SubNavegacao` usa para preferir link a aba,
 * e o que fez `/configuracoes/negocio/criativos` virar rota separada.
 *
 * Servidor, sem estado: aqui se olha e se decide. Quem escolhe de fato é o
 * assistente, que já sabe fazer isso — duplicar a seleção aqui criaria dois
 * lugares para a mesma decisão e dois jeitos de ela divergir.
 */
export default async function PostsDoInstagram({ searchParams }: PropsDePagina) {
  const estado = lerEstado(await searchParams);

  if (estado === 'carregando') return <PostsCarregando />;
  if (estado === 'erro') return <PostsComErro />;

  const posts = estado === 'vazio' ? [] : await postsDoInstagram();

  return (
    <div className="flex flex-col gap-8">
      <VoltarParaCriativos />

      <CabecalhoDePagina
        titulo="Posts do Instagram"
        descricao="O que você já publicou pode virar anúncio sem produzir nada novo — e o post leva junto as curtidas e os comentários que já tem."
      />

      {/*
        Os dois caminhos do ADR-0012 §3, ditos para quem usa. O segundo não é
        atalho de documentação: é o que acontece quando a pessoa já está com o
        link copiado na mão, e saber que vale colar na conversa evita a volta
        até aqui.
      */}
      <Alerta tom="informacao">
        <span>
          <strong className="font-medium">Dois jeitos de escolher.</strong> Você pode olhar aqui e
          dizer ao agente qual quer, ou simplesmente mandar o link do post na conversa do WhatsApp —
          ele reconhece qual é.
        </span>
      </Alerta>

      {posts.length === 0 ? (
        <EstadoVazio
          titulo="Nenhum post encontrado"
          descricao="O perfil conectado ainda não tem publicações. Enquanto isso, você pode enviar uma foto sua — ela funciona igual como anúncio."
          acao={
            <Link
              href="/configuracoes/negocio/criativos"
              className={aparenciaDeBotao({ variante: 'primaria' })}
            >
              Enviar uma foto
            </Link>
          }
          previa={
            <GradeDeCartoes>
              {[0, 1, 2].map((i) => (
                <CartaoDeMidia key={i} titulo="" proporcao="quadrado" carregando />
              ))}
            </GradeDeCartoes>
          }
        />
      ) : (
        <>
          <GradeDeCartoes>
            {posts.map((post) => (
              <CartaoDeMidia
                key={post.id}
                titulo={post.legenda}
                proporcao="quadrado"
                imagem={post.imagem}
                alt={post.legenda}
                /*
                  O engajamento fica visível por decisão, não por enfeite: o
                  ADR-0012 registra que o anúncio herda as curtidas **e os
                  comentários** do post — prova social de graça, e também
                  risco, porque comentário negativo antigo vai ao ar junto.
                  Quem escolhe precisa ver os dois números antes, porque
                  depois eles saem do nosso controle.
                */
                rodape={
                  <span className="text-apoio text-muted tabular-nums">
                    {post.curtidas} curtidas · {post.comentarios} comentários · {post.publicadoEm}
                  </span>
                }
              />
            ))}
          </GradeDeCartoes>

          <div className="flex flex-wrap items-center gap-4">
            <Link href="/anuncios" className={aparenciaDeBotao({ variante: 'primaria' })}>
              <Icone de={Gerenciagram} tamanho="acao" />
              Criar campanha com um destes
            </Link>
            <p className="text-apoio text-muted">
              O assistente mostra esta mesma lista no passo da arte, e é lá que a escolha acontece.
            </p>
          </div>
        </>
      )}
    </div>
  );
}

function VoltarParaCriativos() {
  return (
    <Link
      href="/configuracoes/negocio/criativos"
      className="inline-flex w-fit items-center gap-2 text-apoio text-muted transition-colors duration-(--movimento-rapido) ease-out hover:text-ink foco-visivel"
    >
      <Icone de={Voltar} tamanho="acao" />
      Criativos
    </Link>
  );
}

function PostsCarregando() {
  return (
    <AreaCarregando rotulo="Carregando seus posts do Instagram">
      <div className="flex flex-col gap-8">
        <Esqueleto className="h-4 w-24" />
        <Esqueleto className="h-8 w-56" />
        <GradeDeCartoes>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <CartaoDeMidia key={i} titulo="" proporcao="quadrado" carregando />
          ))}
        </GradeDeCartoes>
      </div>
    </AreaCarregando>
  );
}

function PostsComErro() {
  return (
    <div className="flex max-w-(--medida-largura-de-leitura) flex-col gap-6">
      <VoltarParaCriativos />
      <CabecalhoDePagina titulo="Posts do Instagram" />
      {/*
        O que a pessoa precisa saber primeiro é que o perfil dela está
        intacto: "não consegui buscar" soa como "perdi seus posts" para quem
        não distingue nossa leitura do conteúdo dela.
      */}
      <Alerta tom="atencao">
        Não consegui buscar seus posts agora. Nada foi alterado no seu Instagram — isto é uma falha
        na nossa leitura, não no seu perfil.
      </Alerta>
      <p className="text-corpo text-muted">
        Costuma ser conexão expirada. Você pode reconectar em Conta de anúncios, ou enviar uma foto
        sua em Criativos — ela funciona igual como anúncio.
      </p>
      <div className="flex flex-wrap items-center gap-4">
        <Link
          href="/configuracoes/conta-de-anuncios"
          className={aparenciaDeBotao({ variante: 'primaria' })}
        >
          Verificar a conexão
        </Link>
        <Link href="/configuracoes/negocio/criativos" className={aparenciaDeBotao()}>
          Enviar uma foto
        </Link>
      </div>
    </div>
  );
}
