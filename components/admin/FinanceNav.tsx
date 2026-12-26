import Link from "next/link";
import type { FinanceTerm } from "@/lib/money";

export default function FinanceNav({ here, terms, term }: { here: "money" | "dues"; terms: FinanceTerm[]; term?: FinanceTerm }) {
  const base = here === "dues" ? "/admin/finances/dues" : "/admin/finances";
  const query = term ? `?term=${term.id}` : "";
  return (
    <div className="subnav">
      <nav aria-label="Finances">
        <Link href={`/admin/finances${query}`} aria-current={here === "money" ? "page" : undefined}>Income and spending</Link>
        <Link href={`/admin/finances/dues${query}`} aria-current={here === "dues" ? "page" : undefined}>Dues</Link>
      </nav>
      {terms.length > 1 && (
        <nav aria-label="Term">
          {terms.map((t) => <Link key={t.id} href={`${base}?term=${t.id}`} aria-current={t.id === term?.id ? "page" : undefined}>{t.name}</Link>)}
        </nav>
      )}
    </div>
  );
}
