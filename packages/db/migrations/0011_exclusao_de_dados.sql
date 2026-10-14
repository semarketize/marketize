-- 0011 — O direito de exclusão passa a ser cumprível pelo produto
--
-- `/exclusao-de-dados` promete 15 dias e diz, corretamente, que o atendimento
-- é manual: **não existia exclusão automática**. Fazer à mão num banco com
-- RLS, contas ligadas e conversa versionada é exatamente onde se apaga o que
-- não devia, ou se esquece de apagar o que devia.
--
-- Falta um grant para a função existir, e é um só.

-- ---------------------------------------------------------------------------
-- `delete` em conversa_mensagens, e só para o sistema
-- ---------------------------------------------------------------------------
-- **A conversa é o único dado que sai inteiro na anonimização**, porque é
-- texto livre da pessoa — é onde o CPF que ninguém pediu, o endereço e o nome
-- de terceiros acabam parando. O resto vira marcador: nome, e-mail e documento
-- são substituídos, e cobrança, campanha e `audit_log` ficam, porque são
-- registro fiscal e de operação que a lei manda guardar.
--
-- O grant é de `sistema` e de mais ninguém. O operador **não** ganha `delete`
-- aqui: ele pede a exclusão por uma função que audita, e não tem como apagar
-- a conversa de alguém por uma consulta avulsa. O cliente também não — o
-- histórico é dele, mas apagá-lo sozinho tiraria do agente o contexto da
-- própria conversa no meio dela.
--
-- `audit_log` continua sem `delete` para ninguém (0001): ele guarda quem fez o
-- quê, não quem a pessoa é, e é a prova de que a exclusão aconteceu. Apagá-lo
-- seria apagar o cumprimento junto com o dado.
grant delete on public.conversa_mensagens to marketize_sistema;

create policy conversa_sistema_apaga on public.conversa_mensagens
  for delete to marketize_sistema
  using (true);
