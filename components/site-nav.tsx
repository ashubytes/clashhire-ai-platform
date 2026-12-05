import Link from "next/link";
import { Brand } from "./brand";
import { ArrowUpRight, Menu } from "lucide-react";

export function SiteNav() {
  return <header className="site-nav"><div className="nav-inner"><Brand/><nav className="nav-links"><Link href="/interview">AI Interview</Link><Link href="/hiring">For companies</Link><Link href="/practice">Practice</Link><Link href="/coding-clash">Coding Clash</Link></nav><div className="nav-actions"><Link className="nav-login" href="/login">Log in</Link><Link className="button button-dark button-small" href="/dashboard">Get started <ArrowUpRight size={15}/></Link></div><button className="mobile-menu" aria-label="Navigation menu"><Menu/></button></div></header>;
}
