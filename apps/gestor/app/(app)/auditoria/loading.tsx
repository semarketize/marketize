import { AreaCarregando, Esqueleto } from '@marketize/ui';

export default function Carregando() {
  return (
    <AreaCarregando rotulo="Carregando a auditoria">
      <div className="flex flex-col gap-8">
        <Esqueleto className="h-8 w-40" />
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <Esqueleto key={i} className="h-(--densidade-compacta) w-full rounded-campo" />
        ))}
      </div>
    </AreaCarregando>
  );
}
