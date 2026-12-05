import { ArrowDownRight, ArrowUpRight } from "lucide-react";
export function StatCard({ label, value, change, detail, tone = "green" }: { label: string; value: string; change: string; detail: string; tone?: "green" | "purple" | "orange" | "blue" }) {
  return <article className="stat-card"><div className="stat-top"><span>{label}</span><span className={`stat-dot ${tone}`}/></div><div className="stat-value">{value}</div><div className="stat-bottom"><span className="stat-change"><ArrowUpRight size={14}/>{change}</span><span>{detail}</span></div></article>;
}
