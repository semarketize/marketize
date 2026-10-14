import { describe, expect, it, vi } from 'vitest';
import type { Banco } from '@marketize/db';
import { criarAtendimento } from '../src/servidor';

// As portas testadas aqui recusam antes de tocar no banco — é isso que se prova.
const semBanco = {} as Banco;
const pedir = (caminho: string, init?: RequestInit) =>
  new Request(`https://worker.semarketize.com${caminho}`, init);

describe('as portas do worker', () => {
  it('sem configuração, a porta responde 503 e o processo continua de pé', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const atender = criarAtendimento(semBanco, {});

    expect((await atender(pedir('/saude'))).status).toBe(200);
    expect((await atender(pedir('/whatsapp'))).status).toBe(503);
    expect((await atender(pedir('/asaas', { method: 'POST' }))).status).toBe(503);
    expect((await atender(pedir('/tarefas/lembretes', { method: 'POST' }))).status).toBe(503);
  });

  it('a tarefa de lembretes recusa quem não traz o token dela', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const atender = criarAtendimento(semBanco, {
      WHATSAPP_APP_SECRET: 's',
      WHATSAPP_VERIFY_TOKEN: 'v',
      WHATSAPP_PHONE_NUMBER_ID: '1',
      WHATSAPP_TOKEN: 't',
      URL_DO_PORTAL: 'https://app.semarketize.com',
      TAREFAS_TOKEN: 'certo',
    });

    const sem = await atender(pedir('/tarefas/lembretes', { method: 'POST' }));
    const errado = await atender(
      pedir('/tarefas/lembretes', { method: 'POST', headers: { authorization: 'Bearer errado' } }),
    );

    expect(sem.status).toBe(401);
    expect(errado.status).toBe(401);
  });

  it('toda resposta sai com nosniff e HSTS, sem perder corpo nem tipo', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const atender = criarAtendimento(semBanco, {});

    // As três respondem por caminhos diferentes — porta viva, porta desligada
    // e rota inexistente. O envelope vale para as três, não só para a feliz.
    for (const caminho of ['/saude', '/whatsapp', '/admin']) {
      const resposta = await atender(pedir(caminho));
      expect(resposta.headers.get('x-content-type-options')).toBe('nosniff');
      expect(resposta.headers.get('strict-transport-security')).toBe('max-age=31536000');
    }

    // O envelope reembala a resposta; o corpo e o tipo que a porta definiu
    // continuam de pé.
    const saude = await atender(pedir('/saude'));
    expect(saude.status).toBe(200);
    expect(await saude.text()).toBe('ok');
    expect(saude.headers.get('content-type')).toContain('text/plain');
  });

  it('rota desconhecida não revela nada', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const resposta = await criarAtendimento(semBanco, {})(pedir('/admin'));
    expect(resposta.status).toBe(404);
  });
});
