type Page<T> = PromiseLike<{ data: T[] | null; error: { message: string } | null }>;
const SIZE = 1000;

/**
 * Supabase returns at most 1,000 rows at a time without saying so, which would
 * quietly break averages and balances. This keeps asking until it has them all.
 */
export async function fetchAll<T>(page: (from: number, to: number) => Page<T>): Promise<T[]> {
  const rows: T[] = [];
  for (;;) {
    const { data, error } = await page(rows.length, rows.length + SIZE - 1);
    if (error || !data) throw new Error(`Couldn't load everything: ${error?.message}`);
    rows.push(...data);
    if (data.length < SIZE) return rows;
  }
}
