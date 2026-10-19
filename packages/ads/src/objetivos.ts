/**
 * O que cada objetivo da conversa vira na Meta.
 *
 * Num módulo só porque dois lados precisam dele: `campanha.ts`, que cria, e
 * `nomenclatura.ts`, que nomeia. Juntos num arquivo eles se importariam em
 * círculo.
 *
 * **Os parâmetros são validados no primeiro teste contra a conta real
 * (T0.2).** A Meta muda esses nomes entre versões, e o que está aqui segue a
 * documentação de 2025–2026; o erro da Meta, quando vier, chega legível em
 * `ErroDaMeta.message`.
 */
export type Objetivo = 'mensagens' | 'alcance' | 'visitas_ao_perfil';

/** Um lugar só, para o teste real ajustar um mapa e não a lógica. */
export const OBJETIVOS: Record<
  Objetivo,
  { campanha: string; otimizacao: string; destino?: string; chamada?: object }
> = {
  mensagens: {
    campanha: 'OUTCOME_ENGAGEMENT',
    otimizacao: 'CONVERSATIONS',
    destino: 'WHATSAPP',
    chamada: { type: 'WHATSAPP_MESSAGE', value: { app_destination: 'WHATSAPP' } },
  },
  alcance: { campanha: 'OUTCOME_AWARENESS', otimizacao: 'REACH' },
  visitas_ao_perfil: {
    campanha: 'OUTCOME_TRAFFIC',
    otimizacao: 'VISIT_INSTAGRAM_PROFILE',
    destino: 'INSTAGRAM_PROFILE',
  },
};
