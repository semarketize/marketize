'use client';

import { useMemo, useState } from 'react';
import {
  BarraDeFiltros,
  Botao,
  Campo,
  CartaoDeMidia,
  EstadoVazio,
  GradeDeCartoes,
  Icone,
  Modal,
  Seletor,
  Selo,
  AreaDeTexto,
} from '@marketize/ui';
import { Adicionar } from '@marketize/ui/icones';
import type { Oferta, TipoDeOferta } from '@marketize/fixtures';

/**
 * O que o negócio vende — o conteúdo central de `/configuracoes/negocio`.
 *
 * **Por que grade com imagem e não tabela.** O §1.10 pede que um card mostre a
 * coisa antes de descrevê-la, e aqui a coisa é literalmente o produto. Uma
 * tabela de nome e preço serviria ao dono conferindo a lista, mas esta tela
 * não é de conferência: é onde ele reconhece o próprio cardápio e percebe o
 * que falta. Reconhecimento é visual.
 *
 * **Destaque é campo, não métrica.** "Carro-chefe" é o que o dono elege; o
 * mais vendido vem do Ads e não cabe aqui. Misturar os dois faria a tela
 * afirmar um fato de vendas que ela não tem como saber.
 */
const FILTROS = [
  { valor: 'todos', rotulo: 'Tudo' },
  { valor: 'produto', rotulo: 'Produtos' },
  { valor: 'servico', rotulo: 'Serviços' },
];

export function Ofertas({ iniciais }: { iniciais: Oferta[] }) {
  const [ofertas, setOfertas] = useState(iniciais);
  const [filtro, setFiltro] = useState('todos');
  const [criando, setCriando] = useState(false);

  const visiveis = useMemo(
    () => (filtro === 'todos' ? ofertas : ofertas.filter((o) => o.tipo === filtro)),
    [ofertas, filtro],
  );

  const adicionar = (nova: Omit<Oferta, 'id' | 'contaId'>) => {
    setOfertas((atuais) => [
      { ...nova, id: `o${String(atuais.length + 1)}`, contaId: 'padaria-souza' },
      ...atuais,
    ]);
    setCriando(false);
    // Volta o filtro para "Tudo" se a nova oferta cairia fora do recorte
    // atual: cadastrar um serviço com o filtro em "Produtos" e não ver nada
    // aparecer é indistinguível de o cadastro ter falhado.
    if (filtro !== 'todos' && filtro !== nova.tipo) setFiltro('todos');
  };

  return (
    <div className="flex flex-col gap-6">
      <BarraDeFiltros
        rotulo="Filtrar por tipo"
        opcoes={FILTROS}
        ativo={filtro}
        aoEscolher={setFiltro}
        acoes={
          <Botao variante="secundaria" onClick={() => setCriando(true)} aria-haspopup="dialog">
            <Icone de={Adicionar} tamanho="acao" />
            Adicionar
          </Botao>
        }
      />

      {visiveis.length === 0 ? (
        <EstadoVazio
          titulo={
            filtro === 'servico' ? 'Nenhum serviço cadastrado' : 'Nenhum produto cadastrado'
          }
          descricao="Os agentes escrevem os anúncios a partir do que está aqui. Sem nada cadastrado, eles só têm o segmento do negócio para trabalhar — e anúncio genérico custa mais por resultado."
          acao={
            <Botao variante="primaria" onClick={() => setCriando(true)}>
              <Icone de={Adicionar} tamanho="acao" />
              Adicionar {filtro === 'servico' ? 'um serviço' : 'um produto'}
            </Botao>
          }
          previa={
            <GradeDeCartoes>
              {[0, 1, 2].map((i) => (
                <CartaoDeMidia key={i} titulo="" carregando />
              ))}
            </GradeDeCartoes>
          }
        />
      ) : (
        <GradeDeCartoes>
          {visiveis.map((oferta) => (
            <CartaoDeMidia
              key={oferta.id}
              titulo={oferta.nome}
              descricao={oferta.descricao}
              // Sem imagem cadastrada, a `Miniatura` entra na superfície de
              // espera — que nunca recebe texto. É o caso mais comum no
              // cadastro real, então ele precisa ficar bom por padrão.
              {...(oferta.imagem !== ''
                ? { imagem: oferta.imagem, alt: `Foto de ${oferta.nome}` }
                : {})}
              proporcao="quadrado"
              selo={
                oferta.destaque ? (
                  <Selo tom="aprovado">Carro-chefe</Selo>
                ) : (
                  <Selo tom="neutro">{oferta.tipo === 'produto' ? 'Produto' : 'Serviço'}</Selo>
                )
              }
              rodape={
                <p className="text-apoio font-medium text-ink tabular-nums">{oferta.preco}</p>
              }
            />
          ))}
        </GradeDeCartoes>
      )}

      {criando ? (
        <ModalDeOferta aoFechar={() => setCriando(false)} aoSalvar={adicionar} />
      ) : null}
    </div>
  );
}

const TIPOS = [
  { valor: 'produto', rotulo: 'Produto — algo que você vende pronto' },
  { valor: 'servico', rotulo: 'Serviço — algo que você faz sob pedido' },
];

function ModalDeOferta({
  aoFechar,
  aoSalvar,
}: {
  aoFechar: () => void;
  aoSalvar: (nova: Omit<Oferta, 'id' | 'contaId'>) => void;
}) {
  const [nome, setNome] = useState('');
  const [tipo, setTipo] = useState<TipoDeOferta>('produto');
  const [descricao, setDescricao] = useState('');
  const [preco, setPreco] = useState('');

  return (
    <Modal
      aberto
      titulo="Adicionar ao cardápio"
      descricao="É daqui que sai o texto dos anúncios. Escreva como você explicaria para um cliente no balcão."
      aoFechar={aoFechar}
      fecharNoBackdrop={false}
      acoes={
        <>
          <Botao
            variante="primaria"
            onClick={() =>
              aoSalvar({
                nome: nome.trim(),
                tipo,
                descricao: descricao.trim(),
                preco: preco.trim() === '' ? 'Sob consulta' : preco.trim(),
                destaque: false,
                imagem: '',
              })
            }
            disabled={nome.trim() === '' || descricao.trim() === ''}
          >
            Adicionar
          </Botao>
          <Botao variante="fantasma" onClick={aoFechar}>
            Cancelar
          </Botao>
        </>
      }
    >
      <div className="flex flex-col gap-6">
        <Seletor
          rotulo="O que é"
          opcoes={TIPOS}
          value={tipo}
          onChange={(e) => setTipo(e.target.value as TipoDeOferta)}
          required
        />

        <Campo
          rotulo="Nome"
          placeholder="Pão de queijo"
          required
          value={nome}
          onChange={(e) => setNome(e.target.value)}
        />

        <AreaDeTexto
          rotulo="Como você descreveria"
          apoio="O que é, quando sai, o que tem de diferente. Detalhe concreto vale mais que adjetivo."
          placeholder="Assado de hora em hora, das 6h às 19h. Vendido por peso ou na caixa de 12."
          required
          rows={3}
          limite={400}
          escrito={descricao.length}
          value={descricao}
          onChange={(e) => setDescricao(e.target.value)}
        />

        <Campo
          rotulo="Preço"
          apoio="Pode deixar em branco se varia — fica como “Sob consulta”."
          placeholder="R$ 48,00 / kg"
          value={preco}
          onChange={(e) => setPreco(e.target.value)}
        />
      </div>
    </Modal>
  );
}
