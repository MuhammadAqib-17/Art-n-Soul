export default function Loading() {
  return <div role="status" className="grid gap-4"><span className="sr-only">Loading</span><div className="skeleton h-8 w-44" />{[0, 1, 2].map((i) => <div key={i} className="skeleton h-28" />)}</div>;
}
