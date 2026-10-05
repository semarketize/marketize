# ADR-0017 — O agente ganha uma janela no portal, e ela é somente-leitura

**Status:** Aceito · **Data:** 05/10/2026
**Emenda:** `ADR-0013` (o painel deixa de ser só apoio que *aponta* para a conversa; ele passa a hospedar uma) · `ADR-0016` §6 (a `/` ganha um rodapé)

## Contexto

O ADR-0013 decidiu que o produto é o agente no WhatsApp e que o painel é apoio. O portal aplicou isso literalmente: quando uma tela precisa que algo aconteça, ela não faz — leva para a conversa. É o que o modal de subir campanha faz.

Duas coisas que esse desenho não cobre.

**Quem está no computador não tem a conversa ali.** É o mesmo argumento que criou o código de seis dígitos no ADR-0015: a pessoa abre o portal numa tela grande para olhar relatório, e o WhatsApp está no celular, do outro lado da mesa. Mandá-la para lá é mandá-la para outro aparelho.

**E há perguntas que só nascem olhando a tela.** "Por que esse custo subiu?", "o que eu faço com essa campanha parada?", "vale aumentar a verba?". Elas aparecem com o número na frente, e exigem exatamente o contexto que a tela está mostrando. Guardar a pergunta até abrir o WhatsApp é onde ela se perde.

A ajuda que existia também ficou sem porta. O `ProvedorDeAjuda` registra que houve um botão flutuante e que ele foi removido — *"em toda tela densa esse canto tem conteúdo… chegou a cobrir uma ação a ponto de deixá-la inclicável"* — e que a porta permanente passou a ser o rodapé da barra lateral. O ADR-0016 removeu a barra, e `AjudaNoRodape` ficou **órfã**: hoje só se pede ajuda pelos links espalhados nas telas.

## Decisão

### 1. O agente responde no portal, numa janela própria

Um botão fixo no canto abre um painel lateral onde a pessoa pergunta e o agente responde, com os dados da conta da sessão.

**É o mesmo agente, não um chatbot de ajuda.** Ele lê o que a conta tem — campanhas, métricas, plano, cobranças — e responde sobre aquilo. Um assistente genérico que explicasse a interface seria outro produto, e um que não visse os dados responderia o que qualquer FAQ responde.

### 2. Somente-leitura, e isto não é limitação temporária

O agente da janela **lê e recomenda; não executa**. Quando a conversa chega numa ação, ela termina no caminho que já existe: o modal de subir campanha, a tela de ativação, ou a conversa no WhatsApp.

Três razões, e a terceira é a que fecha:

O ADR-0004 já define o Gestor de Mídia como tool runner com **ferramentas somente-leitura**. Esta janela é a mesma coisa com outra porta.

O ADR-0010 põe toda ação com dinheiro atrás do motor de autonomia, e o invariante é que **texto livre nunca vira escrita direto** — o agente devolve o diff e o cliente confirma. Um chat que executa é exatamente texto livre virando escrita.

E o modo de falha é assimétrico. Um conselho errado custa uma decisão ruim que a pessoa ainda revisa; uma execução errada custa dinheiro que já saiu. Numa superfície nova, sem histórico de acerto, a segunda não se oferece.

### 3. A pergunta chega com a tela em que nasceu

O painel sabe de onde foi aberto, e o agente recebe isso. "Por que subiu?" lido de `/anuncios/c1` é uma pergunta sobre aquela campanha; lido da `/` é sobre a conta.

Sem isso, o primeiro turno de toda conversa é o agente perguntando o que a tela já sabia.

### 4. O botão não cobre conteúdo, e é por isso que ele é redondo e pequeno

O flutuante anterior era um retângulo com rótulo, e a largura dele foi o que cobriu ações. A forma nova é um alvo circular de 56px, no canto inferior direito, **acima do respiro que as telas já reservam** para a barra de aprovação.

Duas regras que vêm junto:

Ele **recolhe** quando há barra inferior na tela — `/plano/midia` é o caso —, porque ali o canto é da ação principal, e nenhuma ajuda vale cobrir "Aprovar o plano".

E ele **não aparece** nas telas de decisão com dinheiro no meio do fluxo (`/ativar/pagamento`): ali a pessoa está confirmando um valor, e um convite a conversar é distração no pior momento.

### 5. O rodapé é a porta da **equipe**, e as duas não se misturam

A `/` ganha rodapé com termos, privacidade e "falar com a equipe". A bolinha é o agente — resposta na hora, sobre os dados. O rodapé é gente — assíncrono, até 4 horas úteis, e é onde vai o que o agente não resolve.

Misturar faria a pessoa esperar horas por algo que o agente responde em segundos, ou escrever para uma máquina quando o que ela quer é um humano. São perguntas diferentes com prazos diferentes, e a interface diz qual é qual.

### 6. O que a janela vê é o que a sessão vê

Nenhum dado fora da conta aberta. O contexto é montado por `app/_dados/`, com `comContexto()`, exatamente como as telas — o agente não ganha caminho privilegiado, e um bug nele não vira vazamento entre contas.

## Consequências

### Positivas

- Quem está no computador deixa de precisar do celular para perguntar.
- A pergunta que nasce olhando um número é feita com aquele número na tela.
- A ajuda recupera uma porta permanente, que o ADR-0016 tinha tirado sem substituir.
- O agente ganha uma superfície onde o histórico fica visível — no WhatsApp ele se perde na conversa.

### Negativas e riscos

**Risco 1 — duas superfícies para o mesmo agente é duas vezes para manter.** Contido por elas compartilharem o motor: o que muda é a entrada e a apresentação, não a decisão.

**Risco 2 — o chat vai parecer que executa.** Alguém vai escrever "aumenta a verba para R$ 500" e esperar que aconteça. A resposta precisa ser o diff e o botão, nunca "pronto, aumentei" — e isso é texto de interface, que erra fácil. É o ponto a vigiar nos primeiros evals.

**Risco 3 — custo por pergunta.** Diferente do WhatsApp, onde a pessoa escreve com intenção, uma caixa aberta na tela convida a perguntar à toa. Precisa de limite por conta, e de medição antes de abrir para todos.

**Risco 4 — o botão volta a cobrir coisa.** Já aconteceu uma vez. O §4 fixa as duas regras que impedem; se aparecer uma terceira tela em que ele atrapalha, é o §4 que se revisita, não o caso isolado.

## Alternativas consideradas

| Alternativa | Por que não |
|---|---|
| A bolinha leva ao WhatsApp, com a pergunta pronta | É o que o modal de subir campanha faz, e resolve ação. Não resolve pergunta: manda quem está no computador para outro aparelho, justamente quando ele está olhando o número |
| Chat que também executa | O invariante é que texto livre nunca vira escrita direto (ADR-0010). E conselho errado custa uma decisão revisável; execução errada custa dinheiro que já saiu |
| Assistente genérico, sobre a interface | Responde o que um FAQ responde. O que diferencia é ver os dados da conta |
| Só o rodapé, sem bolinha | O rodapé é o fim da página: a pergunta nasce olhando um número no meio dela, e rolar até o fim é onde ela se perde |
| Reaproveitar o `ProvedorDeAjuda` para os dois | Um abre formulário para humano com prazo de 4h; o outro conversa com máquina em segundos. Mesma porta para prazos tão diferentes é promessa quebrada em metade dos casos |
