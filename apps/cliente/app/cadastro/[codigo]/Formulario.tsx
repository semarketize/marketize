'use client';

import { useState, useTransition } from 'react';
import { Alerta, Campo, Logotipo, Quiz, type PassoDoQuiz } from '@marketize/ui';
import { enviarCadastro, type EstadoDoEnvio } from './acoes';

/**
 * O cadastro (RF-58), uma pergunta por tela.
 *
 * **Quiz e não formulário**, pelo mesmo motivo que o briefing virou quiz: o
 * público responde no celular, e cinco campos empilhados numa tela com teclado
 * aberto viram uma parede. Uma pergunta de cada vez cabe na janela, mostra
 * progresso e não deixa ninguém se perder no meio.
 *
 * O telefone não é um passo. Ele já veio pelo WhatsApp — foi dele que o link
 * saiu —, e perguntar o que já se sabe é o jeito mais rápido de parecer que
 * não se sabe nada.
 */
export function Formulario({
  codigo,
  nomeSugerido,
  telefone,
}: {
  codigo: string;
  nomeSugerido: string;
  telefone: string;
}) {
  const [nome, setNome] = useState(nomeSugerido);
  const [email, setEmail] = useState('');
  const [empresa, setEmpresa] = useState('');
  const [documento, setDocumento] = useState('');
  const [estado, setEstado] = useState<EstadoDoEnvio>({ estado: 'parado' });
  const [enviando, iniciarEnvio] = useTransition();

  const passos: PassoDoQuiz[] = [
    {
      id: 'nome',
      titulo: 'Como você se chama?',
      apoio: 'É o nome que vai no recibo. Pode ser diferente do nome do negócio.',
      pronto: nome.trim().length > 1,
      conteudo: (
        <Campo
          rotulo="Seu nome"
          value={nome}
          onChange={(evento) => setNome(evento.target.value)}
          autoComplete="name"
          rotuloOculto
          required
          autoFocus
        />
      ),
      // O número aparece sem ser campo: a pessoa precisa saber qual conversa
      // está sendo cadastrada, e perguntar o que já se sabe é o jeito mais
      // rápido de parecer que não se sabe nada.
      nota:
        telefone === '' ? undefined : (
          <p className="text-apoio text-muted">
            Cadastrando o número <span className="tabular-nums text-ink">{telefone}</span> — foi
            dele que veio este link.
          </p>
        ),
    },
    {
      id: 'empresa',
      titulo: 'E o seu negócio?',
      apoio: 'Como seus clientes conhecem você. É o nome que vai aparecer nos anúncios.',
      pronto: empresa.trim().length > 1,
      conteudo: (
        <Campo
          rotulo="Nome do negócio"
          value={empresa}
          onChange={(evento) => setEmpresa(evento.target.value)}
          autoComplete="organization"
          rotuloOculto
          required
        />
      ),
    },
    {
      id: 'email',
      titulo: 'Para onde mando o recibo?',
      apoio: 'Só uso para isso. Quem conversa com você continua sendo o WhatsApp.',
      pronto: /.+@.+\..+/.test(email.trim()),
      conteudo: (
        <Campo
          rotulo="E-mail"
          type="email"
          value={email}
          onChange={(evento) => setEmail(evento.target.value)}
          autoComplete="email"
          inputMode="email"
          rotuloOculto
          required
        />
      ),
    },
    {
      id: 'documento',
      titulo: 'Seu CPF ou o CNPJ do negócio',
      apoio: 'Preciso dele para emitir a cobrança no seu nome quando você decidir investir.',
      pronto: [11, 14].includes(documento.replace(/\D/g, '').length),
      conteudo: (
        <Campo
          rotulo="CPF ou CNPJ"
          value={documento}
          onChange={(evento) => setDocumento(evento.target.value)}
          inputMode="numeric"
          autoComplete="off"
          rotuloOculto
          required
        />
      ),
      nota: (
        <p className="text-apoio text-muted">
          Se o negócio tem CNPJ, use ele. Se não tem, o seu CPF serve — a maioria começa assim.
        </p>
      ),
    },
  ];

  return (
    <Quiz
      passos={passos}
      marca={<Logotipo />}
      rotuloDoFim="Concluir cadastro"
      enviando={enviando}
      rodape={estado.estado === 'erro' ? <Alerta tom="erro">{estado.mensagem}</Alerta> : undefined}
      aoConcluir={() => {
        iniciarEnvio(async () => {
          const dados = new FormData();
          dados.set('codigo', codigo);
          dados.set('nome', nome);
          dados.set('email', email);
          dados.set('empresa', empresa);
          dados.set('documento', documento);
          setEstado(await enviarCadastro({ estado: 'parado' }, dados));
        });
      }}
    />
  );
}
