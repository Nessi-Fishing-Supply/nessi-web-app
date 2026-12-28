/**
 * An in-memory stand-in for the admin Supabase client's `orders` table — enough of PostgREST's
 * filter chain (`eq`, `is`, `in`, `lt`) for the escrow claim and the lifecycle updates, applied
 * as compare-and-set, the way the database applies a conditional UPDATE. Embedded `seller:` is
 * served from the row's `seller` field. Tests only.
 */

type Row = Record<string, unknown>;
type Filter = (row: Row) => boolean;

export function createFakeOrdersAdmin(orders: Row[], otherTables: Record<string, Row[]> = {}) {
  function query(table: string) {
    const rows = table === 'orders' ? orders : otherTables[table];
    if (!rows) throw new Error(`fake admin: no table ${table}`);
    const filters: Filter[] = [];
    let patch: Row | null = null;
    let returning = false;

    const run = async () => {
      // Yield so concurrent callers interleave between reading and writing, as requests do.
      await Promise.resolve();
      const matched = rows.filter((row) => filters.every((f) => f(row)));
      if (patch) for (const row of matched) Object.assign(row, patch);
      return matched.map((row) => ({ ...row }));
    };

    const chain = {
      update(values: Row) {
        patch = values;
        return chain;
      },
      select() {
        returning = true;
        return chain;
      },
      eq(column: string, value: unknown) {
        filters.push((row) => row[column] === value);
        return chain;
      },
      is(column: string, value: unknown) {
        filters.push((row) => (row[column] ?? null) === value);
        return chain;
      },
      in(column: string, values: unknown[]) {
        filters.push((row) => values.includes(row[column]));
        return chain;
      },
      lt(column: string, value: string) {
        filters.push((row) => typeof row[column] === 'string' && (row[column] as string) < value);
        return chain;
      },
      async maybeSingle() {
        const data = await run();
        return { data: data[0] ?? null, error: null };
      },
      async single() {
        const data = await run();
        return data[0]
          ? { data: data[0], error: null }
          : { data: null, error: { message: 'no rows' } };
      },
      then(resolve: (value: { data: Row[] | null; error: null }) => unknown) {
        return run().then((data) => resolve({ data: returning ? data : null, error: null }));
      },
    };
    return chain;
  }

  return { from: query };
}
