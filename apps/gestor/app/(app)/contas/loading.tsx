import { AreaCarregando, Esqueleto } from '@marketize/ui';

export default function Carregando() {
  return (
    <AreaCarregando rotulo="Carregando contas">
      <div className="flex flex-col gap-10">
        <Esqueleto className="h-8 w-40" />
        <div className="grade-de-cartoes">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="flex flex-col gap-2">
              <Esqueleto className="h-4 w-28" />
              <Esqueleto className="h-8 w-24" />
            </div>
          ))}
        </div>
        {/* A forma do resultado: linhas de tabela na altura confortável. */}
        {[0, 1, 2, 3, 4].map((i) => (
          <Esqueleto key={i} className="h-(--densidade-confortavel) w-full rounded-campo" />
        ))}
      </div>
    </AreaCarregando>
  );
}
