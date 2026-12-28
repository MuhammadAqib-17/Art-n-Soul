"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatPrice } from "@/lib/format";

type Point = { label: string; full: string; value: number };
const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });

/** One measure per chart, in one colour, with the exact figures in a table underneath. */
export function BarsOverTime({ title, points, money = false, color = "#a56d17" }: { title: string; points: Point[]; money?: boolean; color?: string }) {
  const show = (v: number) => (money ? formatPrice(v) : String(v));
  const total = points.reduce((sum, p) => sum + p.value, 0);
  return (
    <figure className="p-5">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-5"><span className="text-[0.9375rem] font-semibold text-umber">{title}</span><span className="w-full font-display text-[1.75rem] font-semibold leading-tight tabular-nums">{show(total)}</span></figcaption>
      {total === 0 ? <div className="mt-4 grid h-52 place-items-center rounded-xl border border-dashed border-line text-[0.9375rem] text-umber">Nothing in this period yet.</div> : (
        <div className="mt-4 h-52 overflow-hidden" aria-hidden>
          <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 480, height: 208 }}>
            <BarChart accessibilityLayer={false} data={points} margin={{ top: 4, right: 0, bottom: 0, left: 0 }} barCategoryGap={2}>
              <CartesianGrid vertical={false} stroke="#e6d2b6" strokeOpacity={0.8} />
              <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: "#dfb981" }} tick={{ fill: "#5c4d3f", fontSize: 12 }} minTickGap={28} />
              <YAxis width={44} tickLine={false} axisLine={false} allowDecimals={false} tick={{ fill: "#5c4d3f", fontSize: 12 }} tickFormatter={(v: number) => compact.format(v)} />
              <Tooltip cursor={{ fill: "#a56d17", fillOpacity: 0.1 }} isAnimationActive={false} content={({ active, payload }) => { const p = payload?.[0]?.payload as Point | undefined; return active && p ? <div className="rounded-xl bg-wall-deep px-3.5 py-2 text-sm text-white shadow-panel"><strong className="block font-semibold tabular-nums">{show(p.value)}</strong><span className="text-white/80">{p.full}</span></div> : null; }} />
              <Bar dataKey="value" fill={color} radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
      <details className="mt-3 text-sm"><summary className="inline-flex min-h-9 items-center text-umber hover:text-ink">Show the figures</summary>
        <div className="mt-2 max-h-56 overflow-y-auto rounded-xl border border-line" tabIndex={0} role="region" aria-label={`${title}, figures`}><table className="w-full tabular-nums"><caption className="sr-only">{title}</caption><thead className="sr-only"><tr><th>Period</th><th>Amount</th></tr></thead><tbody className="divide-y divide-line">{points.map((p) => <tr key={p.full}><td className="px-3 py-1.5">{p.full}</td><td className="px-3 py-1.5 text-right">{show(p.value)}</td></tr>)}</tbody></table></div>
      </details>
    </figure>
  );
}
