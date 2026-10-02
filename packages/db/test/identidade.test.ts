/**
 * ADR-0014 — quem falou é contato; quem se cadastrou é usuário.
 *
 * A separação existe para que `users` **nunca** exista pela metade, e é isso
 * que esta suíte prende. O teste que mais importa aqui não é o do caminho
 * feliz: é o que força a falha no meio do cadastro e confere que não sobrou
 * usuário sem conta nem conta sem dono.
 */
import { beforeAll, afterAll, beforeEach, describe, expect, it } from 'vitest';
import { criarBanco, criarConexao, type Banco, type Conexao } from '../src/client';
import {
  CadastroJaFeito,
  ContatoInexistente,
  concluirCadastro,
  contatoDoTelefone,
  marcarContatoAtivo,
  quemE,
  registrarContato,
} from '../src/identidade';
import { subirPostgresEfemero, type BancoEfemero } from './postgres-efemero';
import { aplicarMigrations } from './aplicar-migrations';
import { recusaDoBanco, VIOLACAO_DE_CHECK } from './recusa';

let efemero: BancoEfemero;
let conexao: Conexao;
let banco: Banco;

const CADASTRO = {
  nome: 'Marcos Souza',
  email: 'marcos@padariasouza.com.br',
  cpfCnpj: '12345678901',
  nomeDaEmpresa: 'Padaria Souza',
};

beforeAll(async () => {
  efemero = await subirPostgresEfemero();
  conexao = criarConexao(efemero.url);
  banco = criarBanco(conexao);
  await aplicarMigrations(conexao);
}, 180_000);

afterAll(async () => {
  await conexao?.end();
  await efemero?.encerrar();
});

beforeEach(async () => {
  await conexao`delete from links_magicos`;
  await conexao`delete from contatos`;
  await conexao`delete from usuarios_contas`;
  await conexao`delete from users`;
  await conexao`delete from accounts`;
});

describe('`users` nunca existe pela metade', () => {
  it('o banco recusa usuário sem nome', async () => {
    const erro = await recusaDoBanco(
      conexao`insert into users (papel, nome, email) values ('cliente', null, 'a@b.com')`,
    );
    expect(erro.code).toBe('23502'); // not null violation
  });

  it('o banco recusa usuário sem e-mail', async () => {
    const erro = await recusaDoBanco(
      conexao`insert into users (papel, nome, email) values ('cliente', 'Alguém', null)`,
    );
    expect(erro.code).toBe('23502');
  });

  it('o banco recusa cliente sem CPF — é o que o Asaas exige', async () => {
    const erro = await recusaDoBanco(
      conexao`insert into users (papel, nome, email) values ('cliente', 'Alguém', 'a@b.com')`,
    );

    expect(erro.code).toBe(VIOLACAO_DE_CHECK);
    expect(erro.constraint_name).toBe('cliente_tem_documento');
  });

  it('operador não precisa de CPF — ele não é cobrado', async () => {
    await expect(
      conexao`insert into users (papel, nome, email) values ('operador', 'Equipe', 'op@semarketize.com')`,
    ).resolves.toBeDefined();
  });
});

describe('o contato é o que basta para conversar', () => {
  it('nasce só com o telefone, e já resolve', async () => {
    const id = await registrarContato(banco, {
      telefone: '+5531999998888',
      nomeDoPerfil: 'Marcos Souza',
    });

    expect(await quemE(banco, '+5531999998888')).toEqual({
      situacao: 'contato',
      contatoId: id,
      nomeDoPerfil: 'Marcos Souza',
    });
  });

  it('número que nunca falou é desconhecido', async () => {
    expect(await quemE(banco, '+5531900000000')).toEqual({ situacao: 'desconhecido' });
  });

  it('a reentrega da Meta não cria dois contatos', async () => {
    const primeiro = await registrarContato(banco, { telefone: '+5531999998888' });
    const segundo = await registrarContato(banco, { telefone: '+5531999998888' });

    expect(segundo).toBe(primeiro);
  });

  it('reentrega sem `contacts` não apaga o nome que já tínhamos', async () => {
    await registrarContato(banco, { telefone: '+5531999998888', nomeDoPerfil: 'Marcos Souza' });
    await registrarContato(banco, { telefone: '+5531999998888' });

    const quem = await quemE(banco, '+5531999998888');
    expect(quem).toMatchObject({ nomeDoPerfil: 'Marcos Souza' });
  });

  it('o banco recusa telefone fora do E.164', async () => {
    const erro = await recusaDoBanco(
      conexao`insert into contatos (telefone) values ('31999998888')`,
    );

    expect(erro.code).toBe(VIOLACAO_DE_CHECK);
    expect(erro.constraint_name).toBe('telefone_em_e164');
  });

  it('falar de novo atualiza o último contato — é o que a régua de reativação lê', async () => {
    const id = await registrarContato(banco, { telefone: '+5531999998888' });
    await conexao`update contatos set ultimo_contato_em = now() - interval '10 days'`;

    await marcarContatoAtivo(banco, id);

    const linhas = await conexao<{ dias: number }[]>`
      select extract(day from now() - ultimo_contato_em)::int as dias from contatos
    `;
    expect(linhas[0]?.dias).toBe(0);
  });
});

describe('o cadastro liga contato a usuário, numa transação só', () => {
  it('cria usuário, negócio, vínculo e aponta o contato', async () => {
    const contatoId = await registrarContato(banco, { telefone: '+5531999998888' });

    const { userId, accountId } = await concluirCadastro(banco, { contatoId, ...CADASTRO });

    expect(await quemE(banco, '+5531999998888')).toEqual({
      situacao: 'cliente',
      contatoId,
      userId,
      nome: 'Marcos Souza',
      bloqueado: false,
      contas: [accountId],
    });

    const [conta] = await conexao<{ nome: string }[]>`select nome from accounts`;
    expect(conta?.nome).toBe('Padaria Souza');
  });

  it('o cadastro guarda o que o Asaas exige', async () => {
    const contatoId = await registrarContato(banco, { telefone: '+5531999998888' });
    await concluirCadastro(banco, { contatoId, ...CADASTRO });

    const [usuario] = await conexao<{ nome: string; email: string; cpf_cnpj: string }[]>`
      select nome, email, cpf_cnpj from users
    `;

    expect(usuario).toEqual({
      nome: 'Marcos Souza',
      email: 'marcos@padariasouza.com.br',
      cpf_cnpj: '12345678901',
    });
  });

  it('o segundo envio do mesmo formulário é recusado — senão vira dois negócios', async () => {
    const contatoId = await registrarContato(banco, { telefone: '+5531999998888' });
    await concluirCadastro(banco, { contatoId, ...CADASTRO });

    await expect(concluirCadastro(banco, { contatoId, ...CADASTRO })).rejects.toBeInstanceOf(
      CadastroJaFeito,
    );

    const linhas = await conexao<{ contagem: number }[]>`
      select count(*)::int as contagem from accounts
    `;
    expect(linhas[0]?.contagem).toBe(1);
  });

  it('contato que não existe é recusado', async () => {
    await expect(
      concluirCadastro(banco, {
        contatoId: '00000000-0000-4000-8000-000000000000',
        ...CADASTRO,
      }),
    ).rejects.toBeInstanceOf(ContatoInexistente);
  });

  /**
   * O teste que paga por esta suíte. Um usuário sem conta, ou uma conta sem
   * dono, é exatamente o estado que a separação existe para abolir — então ele
   * não pode voltar pela porta de uma falha no meio do caminho.
   */
  it('falha no meio não deixa nem usuário sem conta nem conta sem dono', async () => {
    const contatoId = await registrarContato(banco, { telefone: '+5531999998888' });

    // Um e-mail que já existe faz a inserção de `users` passar e a seguinte
    // falhar — a falha acontece depois de a transação já ter escrito.
    await conexao`
      insert into users (papel, nome, email, cpf_cnpj)
      values ('cliente', 'Outro', ${CADASTRO.email}, '99988877766')
    `;

    await expect(concluirCadastro(banco, { contatoId, ...CADASTRO })).rejects.toThrow();

    const contagens = await conexao<{ usuarios: number; contas: number; vinculos: number }[]>`
      select
        (select count(*)::int from users)           as usuarios,
        (select count(*)::int from accounts)        as contas,
        (select count(*)::int from usuarios_contas) as vinculos
    `;

    // Só o usuário que eu plantei antes. Nada da transação que falhou sobrou.
    expect(contagens[0]).toEqual({ usuarios: 1, contas: 0, vinculos: 0 });

    // E o contato continua sem cadastro, pronto para tentar de novo.
    expect(await quemE(banco, '+5531999998888')).toMatchObject({ situacao: 'contato' });
  });
});

describe('achar contato sem criar nada', () => {
  it('encontra quem já falou', async () => {
    const contatoId = await registrarContato(banco, { telefone: '+5531999998888' });

    expect(await contatoDoTelefone(banco, '+5531999998888')).toEqual({
      contatoId,
      cadastrado: false,
    });
  });

  it('número que nunca falou não vira contato só por ter sido digitado no site', async () => {
    // Senão qualquer pessoa encheria a nossa base com números alheios, e cada
    // um deles receberia mensagem nossa.
    expect(await contatoDoTelefone(banco, '+5531900000000')).toBeUndefined();

    const linhas = await conexao<{ contagem: number }[]>`
      select count(*)::int as contagem from contatos
    `;
    expect(linhas[0]?.contagem).toBe(0);
  });

  it('diz quem já é cadastrado', async () => {
    const contatoId = await registrarContato(banco, { telefone: '+5531999998888' });
    await concluirCadastro(banco, { contatoId, ...CADASTRO });

    expect(await contatoDoTelefone(banco, '+5531999998888')).toEqual({
      contatoId,
      cadastrado: true,
    });
  });
});
