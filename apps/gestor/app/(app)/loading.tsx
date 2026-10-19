import { AreaCarregando, Esqueleto } from '@marketize/ui';

export default function Carregando() {
  return (
    <AreaCarregando rotulo="Carregando a fila">
      <div className="flex flex-col gap-10">
        <div className="flex flex-col gap-3">
          <Esqueleto className="h-8 w-24" />
          <Esqueleto className="h-4 w-96 max-w-full" />
        </div>

        <div className="grade-de-cartoes">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex flex-col gap-2">
              <Esqueleto className="h-4 w-36" />
              <Esqueleto className="h-8 w-24" />
            </div>
          ))}
        </div>

        {[0, 1].map((i) => (
          <Esqueleto key={i} className="h-40 w-full rounded-container" />
        ))}
      </div>
    </AreaCarregando>
  );
}
