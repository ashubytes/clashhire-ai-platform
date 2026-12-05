import Link from "next/link";
import { Swords } from "lucide-react";

export function Brand({ light = false }: { light?: boolean }) {
  return <Link href="/" className={`brand ${light ? "brand-light" : ""}`} aria-label="ClashHire home"><span className="brand-mark"><Swords size={19} strokeWidth={2.4}/></span><span>clash<span className="brand-accent">hire</span></span></Link>;
}
