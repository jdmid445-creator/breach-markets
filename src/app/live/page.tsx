import { bigTrades, tradesSince, rankMap, withRanks } from "@/lib/pm";
import { LiveDesk } from "@/components/desk/Whales";
import { BiggestHour } from "@/components/desk/BiggestHour";
import { PageHeader, Accent } from "@/components/desk/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Whale alerts — Breach" };

export default async function LivePage() {
  const now = Math.floor(Date.now() / 1000);
  const [initial, hourRaw, ranks] = await Promise.all([bigTrades(10_000, 120, 5), tradesSince(10_000, now - 3600, 3), rankMap().catch(() => new Map())]);
  const hour = withRanks(hourRaw, ranks).sort((a, b) => b.usd - a.usd);
  return (
    <>
      <PageHeader
        title="Whale alerts"
        sub="The biggest Polymarket bets of the last hour, then every bet over your minimum as it fills. Ranked traders show their rank in bold; the top 10 are marked in red. Any bet of $50K or more pops up on screen for everyone, on every page."
      />
      <BiggestHour initial={{ count: hour.length, total: hour.reduce((s, t) => s + t.usd, 0), trades: hour.slice(0, 30) }} />
      <div className="mx-auto mt-16 max-w-[1360px] px-5 md:px-8">
        <h2 className="section-title">
          <Accent text="Live feed" />
        </h2>
      </div>
      <LiveDesk initial={initial ?? []} />
    </>
  );
}
