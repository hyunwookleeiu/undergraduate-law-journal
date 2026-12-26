import { csvFile } from "@/lib/action";
import { loadCycle } from "@/lib/applications";
import { outcomeFor, stageOf } from "@/lib/cycles";

export async function GET(_: Request, { params }: { params: Promise<{ cycle: string }> }) {
  const { cycle, criteria, applications, reviewers, reviews } = await loadCycle((await params).cycle);
  if (stageOf(cycle) !== "results") return new Response("Results aren’t ready.", { status: 403 });
  return csvFile([
    ["Name", "Email", "Returning", "Decision", "Average total", ...criteria.map((c) => c.name), "Reviews counted"],
    ...applications.map((a) => {
      const o = outcomeFor(a.id, reviews, reviewers, criteria);
      return [a.name, a.email, a.is_returning ? "Yes" : "No", a.decision ?? "", o.total?.toFixed(2) ?? "",
        ...criteria.map((c) => o.byCriterion[c.id]?.toFixed(2) ?? ""), o.counted];
    }),
  ], `ULJ ${cycle.title} results`);
}
