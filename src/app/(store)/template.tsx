/** Re-mounts on navigation, which gives every page a short fade in. */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="animate-page">{children}</div>;
}
