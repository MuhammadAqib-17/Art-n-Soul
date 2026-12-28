export default function Loading() {
  return (
    <div role="status">
      <span className="sr-only">Loading</span>
      <div className="skeleton h-9 w-52" /><div className="skeleton mt-2.5 h-4 w-96 max-w-full" />
      <div className="mt-6 grid gap-4 sm:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="skeleton h-24" />)}</div>
      <div className="panel mt-4 divide-y divide-line">{Array.from({ length: 7 }, (_, i) => <div key={i} className="flex items-center gap-4 p-4"><div className="skeleton size-11 shrink-0" /><div className="grid flex-1 gap-2"><div className="skeleton h-3.5 w-2/5" /><div className="skeleton h-3 w-1/4" /></div><div className="skeleton h-6 w-20" /></div>)}</div>
    </div>
  );
}
