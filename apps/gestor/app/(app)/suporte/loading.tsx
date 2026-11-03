import { AreaCarregando, Esqueleto } from '@marketize/ui';

/** A forma da aba enquanto ela carrega: o cabeçalho, a lista e a conversa no lugar delas. */
export default function Carregando() {
  return (
    <AreaCarregando rotulo="Carregando as conversas">
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-3">
          <Esqueleto className="h-8 w-28" />
          <Esqueleto className="h-4 w-96 max-w-full" />
        </div>

        <div className="grid overflow-hidden rounded-container border border-line amplo:h-[calc(100dvh-11rem)] amplo:min-h-[34rem] amplo:grid-cols-[minmax(17rem,22rem)_minmax(0,1fr)]">
          <div className="flex flex-col gap-4 p-4 amplo:border-r amplo:border-line">
            <Esqueleto className="h-11 w-full" />
            <Esqueleto className="h-8 w-full" />
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="flex items-center gap-3">
                <Esqueleto className="size-9 shrink-0 rounded-full" />
                <div className="flex flex-1 flex-col gap-2">
                  <Esqueleto className="h-4 w-3/5" />
                  <Esqueleto className="h-3 w-4/5" />
                </div>
              </div>
            ))}
          </div>
          <div className="hidden flex-col gap-4 p-6 amplo:flex">
            <Esqueleto className="h-10 w-1/2" />
            <Esqueleto className="h-16 w-2/5" />
            <Esqueleto className="ml-auto h-16 w-1/2" />
            <Esqueleto className="h-16 w-1/3" />
          </div>
        </div>
      </div>
    </AreaCarregando>
  );
}
