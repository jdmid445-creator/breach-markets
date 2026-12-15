"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import type { Trade } from "@/lib/pm";
import { usd, cents, ago } from "@/lib/format";
import { useNow } from "@/lib/useWhales";
import { Accent, MarketIcon, RankChip, Side, Empty } from "./ui";
import { Counter, EASE } from "@/components/fx/motion";

type Data = { count: number; total: number; trades: Trade[] };

/**
 * The biggest bets of the last hour, largest first. The top three get a tile
 * each; the rest follow as a ranked list. Refreshes every 20 seconds.
 */
export function BiggestHour({ initial }: { initial: Data }) {
  const [data, setData] = useState<Data>(initial);
  const now = useNow(1000);
  const reduce = useReducedMotion();
  useEffect(() => {
    let alive = true;
    const load = () =>
      fetch("/api/whales/hour", { cache: "no-store" })
        .then((r) => r.json())
        .then((j) => alive && j.ok && setData(j))
        .catch(() => {});
    const id = setInterval(load, 20_000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);

  const top = data.trades.slice(0, 3);
  const rest = data.trades.slice(3, 20);
  return (
    <section className="mx-auto max-w-[1360px] px-5 md:px-8">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2 pb-5">
        <h2 className="section-title">
          <Accent text="Biggest bets this hour" />
        </h2>
        <p className="flex items-center gap-2 text-[13.5px] text-faint">
          <span className="live-dot" />
          <span>
            <span className="fig text-mist">{data.count}</span> bets of $10K or more · <span className="fig text-mist">{usd(data.total)}</span> moved
          </span>
        </p>
      </div>

      {data.trades.length === 0 ? (
        <Empty>No $10K+ bets in the last hour yet. This fills in as soon as one lands.</Empty>
      ) : (
        <>
          <div className="grid gap-3 md:grid-cols-3">
            {top.map((t, i) => (
              <motion.div
                key={t.id}
                layout
                initial={reduce ? false : { opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, ease: EASE, delay: i * 0.07 }}
                className={`tile tile-hover flex min-w-0 flex-col p-5 ${t.usd >= 50_000 ? "tile-hot" : ""}`}
              >
                <div className="flex items-center justify-between gap-2 text-[13.5px] text-mist">
                  <span>
                    {i === 0 ? "Biggest" : i === 1 ? "Second" : "Third"} · <span suppressHydrationWarning>{now ? ago(t.ts, now) : ""}</span>
                  </span>
                  {t.rank !== null && <RankChip rank={t.rank} />}
                </div>
                <div className="numeral mt-4 text-[clamp(40px,4.6vw,58px)] text-fg">
                  <Counter value={t.usd} />
                </div>
                <div className="mt-4 flex min-w-0 items-center gap-3">
                  <MarketIcon src={t.icon} label={t.title} size={34} />
                  <div className="min-w-0">
                    <Link href={`/trader/${t.wallet}`} className="block truncate text-[15.5px] font-semibold text-fg hover:underline">
                      {t.name}
                    </Link>
                    <div className="truncate text-[13px] text-faint">
                      <Side side={t.side} /> <span className="text-mist">{t.outcome}</span> at <span className="fig">{cents(t.price)}</span> · {t.title}
                    </div>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>

          {rest.length > 0 && (
            <ol className="mt-4 md:columns-2 md:gap-x-10">
              {rest.map((t, i) => (
                <li key={t.id} className="band break-inside-avoid">
                  <div className="grid grid-cols-[26px_28px_1fr_auto] items-center gap-3 px-3 py-2.5 sm:px-4">
                    <span className="fig text-[14px] text-faint">{i + 4}</span>
                    <MarketIcon src={t.icon} label={t.title} size={28} />
                    <div className="min-w-0">
                      <div className="flex min-w-0 items-center gap-1.5">
                        {t.rank !== null && <RankChip rank={t.rank} />}
                        <Link href={`/trader/${t.wallet}`} className={`truncate text-[14px] hover:underline ${t.rank !== null ? "font-bold text-fg" : "text-mist"}`}>
                          {t.name}
                        </Link>
                      </div>
                      <div className="truncate text-[13px] text-faint">
                        <Side side={t.side} /> <span className="text-mist">{t.outcome}</span> at <span className="fig">{cents(t.price)}</span> · {t.title}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="fig text-[15px] font-semibold text-fg">{usd(t.usd)}</div>
                      <div className="fig text-[12px] text-faint" suppressHydrationWarning>
                        {now ? ago(t.ts, now) : ""}
                      </div>
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </>
      )}
    </section>
  );
}
