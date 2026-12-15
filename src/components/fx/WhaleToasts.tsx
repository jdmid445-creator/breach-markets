"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { X } from "lucide-react";
import type { Trade } from "@/lib/pm";
import { usd, cents } from "@/lib/format";

const MIN = 50_000;
const SHOW_MS = 10_000;

/**
 * Site-wide alert: when a bet of $50K or more lands, everyone with Breach open
 * gets a card in the corner for ten seconds. Only bets placed after the page
 * was opened count, and nothing shows while the intro film is on screen.
 */
export function WhaleToasts() {
  const reduce = useReducedMotion();
  const [toasts, setToasts] = useState<Trade[]>([]);
  const [quiet, setQuiet] = useState(false);
  const seen = useRef<Set<string> | null>(null);
  const opened = useRef(Date.now() / 1000);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const r = await fetch(`/api/whales?min=${MIN}`, { cache: "no-store" });
        const j = (await r.json()) as { ok: boolean; trades: Trade[] };
        if (!alive || !j.ok) return;
        if (!seen.current) {
          seen.current = new Set(j.trades.map((t) => t.id));
          return;
        }
        const fresh = j.trades.filter((t) => !seen.current!.has(t.id));
        fresh.forEach((t) => seen.current!.add(t.id));
        const recent = fresh.filter((t) => t.usd >= MIN && t.ts >= opened.current - 120).slice(0, 3);
        if (!recent.length) return;
        setToasts((prev) => [...recent, ...prev].slice(0, 3));
        recent.forEach((t) => setTimeout(() => alive && setToasts((prev) => prev.filter((x) => x.id !== t.id)), SHOW_MS));
      } catch {}
    };
    load();
    const id = setInterval(load, 8000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);

  // stay out of the intro film
  useEffect(() => {
    const check = () => {
      const intro = document.getElementById("intro");
      setQuiet(Boolean(intro && intro.getBoundingClientRect().bottom > window.innerHeight * 0.5));
    };
    check();
    window.addEventListener("scroll", check, { passive: true });
    return () => window.removeEventListener("scroll", check);
  });

  if (quiet) return null;
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-3 bottom-[max(1rem,env(safe-area-inset-bottom))] z-50 flex flex-col-reverse gap-2 sm:inset-x-auto sm:right-5 sm:w-[380px]">
      <AnimatePresence initial={false}>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            layout
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 28, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, x: 40, transition: { duration: 0.2 } }}
            transition={{ type: "spring", stiffness: 420, damping: 32 }}
            className="pointer-events-auto relative overflow-hidden rounded-2xl border border-scarlet/45 bg-[#0a2646]/95 shadow-[0_18px_50px_-18px_rgba(0,0,0,.8)] backdrop-blur-md"
          >
            <Link href={`/trader/${t.wallet}`} className="block p-4 pr-11">
              <div className="flex items-center gap-2 text-[12.5px] text-scarlet-fg">
                <span className="live-dot" />
                Whale alert · just now
              </div>
              <div className="mt-1.5 flex items-baseline gap-2">
                <span className="numeral text-[34px] text-fg">{usd(t.usd)}</span>
                <span className="truncate text-[14px] text-mist">
                  {t.side === "BUY" ? "bought by" : "sold by"} <span className="font-semibold text-fg">{t.name}</span>
                  {t.rank !== null && <span className="fig ml-1.5 text-stone-hi">#{t.rank}</span>}
                </span>
              </div>
              <div className="mt-1 truncate text-[13px] text-faint">
                <span className="text-mist">{t.outcome}</span> at <span className="fig">{cents(t.price)}</span> · {t.title}
              </div>
            </Link>
            <button
              aria-label="Dismiss alert"
              onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}
              className="press absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-full text-faint hover:bg-reef hover:text-fg"
            >
              <X size={16} />
            </button>
            {!reduce && <motion.span aria-hidden className="absolute bottom-0 left-0 h-[2px] bg-scarlet" initial={{ width: "100%" }} animate={{ width: 0 }} transition={{ duration: SHOW_MS / 1000, ease: "linear" }} />}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
