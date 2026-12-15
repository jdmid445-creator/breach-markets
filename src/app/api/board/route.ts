import { NextResponse } from "next/server";
import { CATEGORIES, board, type Win } from "@/lib/pm";
import { SPORTS } from "@/lib/sports";

export const dynamic = "force-dynamic";

/** Top traders for the homepage board switcher. See board() for which cuts come from where. */
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const limit = Math.min(100, Math.max(1, Number(sp.get("limit")) || 20));
  const sport = SPORTS.find((s) => s.id === sp.get("sport"))?.id;
  const win = (["hour", "day", "week", "month", "all"].includes(sp.get("w") ?? "") ? sp.get("w") : "day") as Win;
  const category = CATEGORIES.some((c) => c.id === sp.get("cat")) ? sp.get("cat")! : "overall";
  const sort = sp.get("sort") === "VOLUME" ? "VOLUME" : "PNL";
  const b = await board({ win, category, sort, sport, limit });
  if (!b) return NextResponse.json({ ok: false, mode: "rank", rows: [] }, { status: 502 });
  return NextResponse.json(
    { ok: true, mode: b.mode, rows: b.rows, unsupported: b.unsupported ?? false },
    { headers: { "cache-control": "s-maxage=60, stale-while-revalidate=120" } },
  );
}
