import { redirect } from 'next/navigation';

/**
 * O link de cadastro que o agente manda no WhatsApp. **Não tem tela própria**
 * (12/10/2026): o cadastro é um só, em `/criar-conta`, e quem chega pelo link
 * cai lá com o convite — sem o passo do número, que o link já provou.
 */
export default async function Cadastro({ params }: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await params;
  redirect(`/criar-conta?convite=${encodeURIComponent(codigo)}`);
}
