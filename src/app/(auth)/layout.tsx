import { StoreFrame } from "@/components/site/store-frame";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return <StoreFrame>{children}</StoreFrame>;
}
