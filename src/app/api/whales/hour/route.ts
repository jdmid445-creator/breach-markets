import { NextResponse } from "next/server";
import { tradesSince, rankMap, withRanks } from "@/lib/pm";

export const dynamic = "force-dynamic";

/** The biggest $10K+ bets of the last hour, largest first. */
export async function GET() {
  const now = Math.floor(Date.now() / 1000);
  const hour = await tradesSince(10_000, now - 3600, 3);
  const ranks = await rankMap().catch(() => new Map());
  const trades = withRanks(hour, ranks).sort((a, b) => b.usd - a.usd);
  return NextResponse.json(
    { ok: true, count: trades.length, total: trades.reduce((s, t) => s + t.usd, 0), trades: trades.slice(0, 30) },
    { headers: { "cache-control": "s-maxage=15, stale-while-revalidate=30" } },
  );
}
