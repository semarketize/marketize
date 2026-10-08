import { CabecalhoDePagina, Card, TituloDeCard } from '@marketize/ui';
import { FormularioDeSenha } from './FormularioDeSenha';

export const metadata = { title: 'Perfil e senha · Gestor' };

export default function PaginaDePerfil() {
  return (
    <>
      <CabecalhoDePagina
        titulo="Perfil e senha"
        descricao="A sua conta no painel. A troca vale para o próximo login, e a sessão de agora continua aberta."
      />
      <Card className="flex max-w-xl flex-col gap-5">
        <TituloDeCard>Trocar a senha</TituloDeCard>
        <FormularioDeSenha />
      </Card>
    </>
  );
}
