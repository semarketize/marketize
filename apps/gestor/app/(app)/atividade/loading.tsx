import { AreaCarregando, Esqueleto } from '@marketize/ui';

export default function Carregando() {
  return (
    <AreaCarregando rotulo="Carregando atividade dos agentes">
      <div className="flex max-w-(--medida-largura-de-leitura) flex-col gap-8">
        <Esqueleto className="h-8 w-72 max-w-full" />
        {[0, 1, 2].map((i) => (
          <Esqueleto key={i} className="h-40 w-full rounded-container" />
        ))}
      </div>
    </AreaCarregando>
  );
}
