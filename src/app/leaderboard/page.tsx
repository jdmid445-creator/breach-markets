import { CATEGORIES, board as getBoard, gameBoard, isGameSlug, type Game, type SortBy } from "@/lib/pm";
import { usd } from "@/lib/format";
import { SPORTS } from "@/lib/sports";
import { TraderTable, FlowTable } from "@/components/desk/Boards";
import { PageHeader, Empty } from "@/components/desk/ui";
import { Tabs, Segmented, Chips } from "@/components/desk/Tabs";
import { Podium } from "@/components/fx/Podium";

export const dynamic = "force-dynamic";
export const metadata = { title: "Leaderboards — Breach" };

const WINDOWS = [
  { id: "hour", label: "1H", long: "the last hour" },
  { id: "day", label: "24H", long: "the last 24 hours" },
  { id: "week", label: "7D", long: "the last 7 days" },
  { id: "month", label: "30D", long: "the last 30 days" },
  { id: "all", label: "All time", long: "all time" },
] as const;
type Win = (typeof WINDOWS)[number]["id"];
type SP = Promise<Record<string, string | undefined>>;

export default async function LeaderboardPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const cat = CATEGORIES.some((c) => c.id === sp.cat) ? sp.cat! : "overall";
  const win: Win = (WINDOWS.find((w) => w.id === sp.w)?.id ?? "day") as Win;
  const sort: SortBy = sp.sort === "VOLUME" ? "VOLUME" : "PNL";
  const sport = cat === "sports" ? SPORTS.find((s) => s.id === sp.sport)?.id : undefined;

  // one game: every market on a single match (moneyline, spread, totals, props)
  const gameSlug = cat === "sports" && sp.game && isGameSlug(sp.game) ? sp.game : undefined;

  const href = (patch: Record<string, string | undefined>) => {
    const next = { cat, w: win, sort, sport, game: gameSlug, ...patch };
    const qs = new URLSearchParams();
    Object.entries(next).forEach(([k, v]) => v && qs.set(k, v));
    return `/leaderboard?${qs}`;
  };

  // Polymarket ranks profit for 24H and longer and volume for 7D and longer.
  // The last hour, 24-hour volume and single sports are ranked from the trade
  // feed instead (who moved the most money); board() decides which.
  const winInfo = WINDOWS.find((w) => w.id === win)!;
  const scope = sport ? SPORTS.find((s) => s.id === sport)!.label : CATEGORIES.find((c) => c.id === cat)!.label;
  // games only exist in the trade feed, which reaches back about a day
  const gameWin = win === "hour" ? "hour" : "day";
  const gb = cat === "sports" ? await gameBoard({ win: gameWin, sport, game: gameSlug, limit: 100 }) : null;
  const games: Game[] = gb?.games.slice(0, 14) ?? [];
  const game = gb?.game ?? null;
  if (game && !games.some((g) => g.slug === game.slug)) games.push(game);
  const data = game ? null : await getBoard({ win, category: cat, sort, sport, limit: 100 });
  const flowOnly = win === "hour" || Boolean(sport) || Boolean(game);
  let board: React.ReactNode;
  let note: string;

  if (game && gb) {
    const flow = gb.flow;
    const longWin = gameWin === "hour" ? "the last hour" : "the last 24 hours";
    board = flow.length ? (
      <>
        {flow.length >= 3 && (
          <div className="mb-8">
            <Podium
              label={game.name}
              rows={flow.slice(0, 3).map((r) => ({ address: r.address, name: r.name, image: r.image, value: r.bought + r.sold, sub: `on this game in ${r.trades} ${r.trades === 1 ? "bet" : "bets"}`, bet: { usd: r.biggest, title: r.lastTitle } }))}
            />
          </div>
        )}
        <div className="overflow-x-auto">
          <FlowTable rows={flow.length >= 3 ? flow.slice(3) : flow} offset={flow.length >= 3 ? 3 : 0} />
        </div>
      </>
    ) : (
      <Empty>No $1K+ bets on {game.name} in {longWin}. Try 24H.</Empty>
    );
    note = `Who has the most money on ${game.name} over ${longWin}, across every market on the game: winner, spread, totals and props. Counted from $1K+ bets in the live trade feed; each trader’s biggest single bet is under their name.`;
  } else if (data?.mode === "flow") {
    const flow = data.flow ?? [];
    board = data.unsupported ? (
      <Empty>
        Polymarket doesn’t publish {win === "hour" ? "a 1-hour board" : "24-hour volume"} for {scope}. Try {win === "hour" ? "24H" : "profit, or 7D"}.
      </Empty>
    ) : (
      <>
        {flow.length >= 3 && (
          <div className="mb-8">
            <Podium
              label={scope}
              rows={flow.slice(0, 3).map((r) => ({ address: r.address, name: r.name, image: r.image, value: r.bought + r.sold, sub: `moved in ${r.trades} ${r.trades === 1 ? "bet" : "bets"}`, bet: { usd: r.biggest, title: r.lastTitle } }))}
            />
          </div>
        )}
        <div className="overflow-x-auto">
          <FlowTable rows={flow.length >= 3 ? flow.slice(3) : flow} offset={flow.length >= 3 ? 3 : 0} />
        </div>
      </>
    );
    note = `Who moved the most money in $1K+ bets over ${winInfo.long}. Polymarket doesn’t publish ${flowOnly ? "profit" : "24-hour volume"} for this cut, so this is counted from the live trade feed.`;
  } else {
    const rows = data?.rows ?? [];
    board = (
      <>
        {rows.length >= 3 && (
          <div className="mb-8">
            <Podium
              label={scope}
              signed={sort === "PNL"}
              rows={rows.slice(0, 3).map((t) => ({ address: t.address, name: t.name, image: t.image, verified: t.verified, value: sort === "PNL" ? t.pnl : t.volume, sub: sort === "PNL" ? `profit, ${winInfo.long}` : `volume, ${winInfo.long}`, bet: t.bet }))}
            />
          </div>
        )}
        <div className="overflow-x-auto">
          <TraderTable rows={rows} sort={sort} skip={rows.length >= 3 ? 3 : 0} sortHrefs={{ PNL: href({ sort: "PNL" }), VOLUME: href({ sort: "VOLUME" }) }} />
        </div>
      </>
    );
    note = `The top 100 by ${sort === "PNL" ? "profit" : "volume"} over ${winInfo.long}, straight from Polymarket.`;
  }

  return (
    <>
      <PageHeader title={game ? `${game.name} bettors` : `${scope} leaderboard`} sub={note}>
        <Tabs id="cat" label="Market" items={CATEGORIES.map((c) => ({ href: href({ cat: c.id, sport: undefined, game: undefined }), label: c.label, active: c.id === cat }))} />
        {cat === "sports" && (
          <div className="mt-3">
            <Tabs
              id="sport"
              label="Sport"
              items={[{ href: href({ sport: undefined, game: undefined }), label: "All sports", active: !sport }, ...SPORTS.map((x) => ({ href: href({ sport: x.id, game: undefined }), label: x.label, active: x.id === sport }))]}
            />
          </div>
        )}
        {cat === "sports" && games.length > 0 && (
          <div className="mt-4">
            <Chips
              label="Game"
              items={[
                { href: href({ game: undefined }), label: "All games", active: !game },
                ...games.map((g) => ({ href: href({ game: g.slug, w: gameWin }), label: g.name, meta: usd(g.total), active: g.slug === game?.slug })),
              ]}
            />
          </div>
        )}
        <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3">
          <Segmented id="win" label="Window" items={WINDOWS.filter((w) => !game || w.id === "hour" || w.id === "day").map((w) => ({ href: href({ w: w.id }), label: w.label, active: w.id === (game ? gameWin : win) }))} />
          {!flowOnly && (
            <Segmented
              id="sort"
              label="Rank by"
              items={[
                { href: href({ sort: "PNL" }), label: "Profit", active: sort === "PNL" },
                { href: href({ sort: "VOLUME" }), label: "Volume", active: sort === "VOLUME" },
              ]}
            />
          )}
        </div>
      </PageHeader>
      <div key={`${cat}-${win}-${sort}-${sport ?? ""}-${gameSlug ?? ""}`} className="mx-auto max-w-[1360px] px-5 md:px-8">
        {board}
      </div>
    </>
  );
}
