import { AreaCarregando, Esqueleto } from '@marketize/ui';

export default function Carregando() {
  return (
    <AreaCarregando rotulo="Carregando os cursos">
      <div className="flex flex-col gap-10">
        <div className="flex flex-col gap-3">
          <Esqueleto className="h-8 w-40" />
          <Esqueleto className="h-4 w-96 max-w-full" />
        </div>
        <Esqueleto className="h-10 w-72 rounded-controle" />
        <div className="flex flex-col gap-2">
          {[0, 1, 2].map((i) => (
            <Esqueleto key={i} className="h-16 w-full rounded-container" />
          ))}
        </div>
      </div>
    </AreaCarregando>
  );
}
