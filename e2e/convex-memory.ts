// The Convex functions against a small database in memory.
export type Row = Record<string, unknown> & { _id: string };

export function createBackend() {
  const tables = new Map<string, Row[]>();
  /** Arguments of every scheduled call, in order. */
  const scheduled: object[] = [];
  let nextId = 0;
  const table = (name: string) => {
    if (!tables.has(name)) tables.set(name, []);
    return tables.get(name)!;
  };
  const find = (id: string) => {
    for (const rows of tables.values()) {
      const row = rows.find((r) => r._id === id);
      if (row) return { rows, row };
    }
    return null;
  };

  const query = (name: string) => {
    let rows = [...table(name)];
    let sortField: string | null = null;
    const chain = {
      withIndex(index: string, build?: (q: unknown) => unknown) {
        const q = {
          eq(field: string, value: unknown) {
            rows = rows.filter((r) => r[field] === value);
            return q;
          },
          lt(field: string, value: number) {
            rows = rows.filter((r) => (r[field] as number) < value);
            return q;
          },
        };
        build?.(q);
        if (index.endsWith("updatedAt")) sortField = "updatedAt";
        return chain;
      },
      order(direction: "asc" | "desc") {
        if (sortField) rows.sort((a, b) => (a[sortField!] as number) - (b[sortField!] as number));
        if (direction === "desc") rows.reverse();
        return chain;
      },
      filter(build: (q: unknown) => (row: Row) => boolean) {
        rows = rows.filter(
          build({
            field: (name: string) => name,
            eq: (field: string, value: unknown) => (row: Row) => row[field] === value,
          })
        );
        return chain;
      },
      paginate: async ({ numItems, cursor }: { numItems: number; cursor: string | null }) => {
        const start = Number(cursor ?? 0);
        const end = start + numItems;
        return { page: rows.slice(start, end), isDone: end >= rows.length, continueCursor: String(end) };
      },
      take: async (n: number) => rows.slice(0, n),
      collect: async () => rows,
      first: async () => rows[0] ?? null,
      unique: async () => rows[0] ?? null,
    };
    return chain;
  };

  const insert = (name: string, value: Record<string, unknown>) => {
    const _id = `${name}_${++nextId}`;
    table(name).push({ ...value, _id });
    return _id;
  };

  const as = (user: string | null) => ({
    auth: { getUserIdentity: async () => (user ? { subject: user } : null) },
    scheduler: { runAfter: async (_ms: number, _fn: unknown, args: object) => void scheduled.push(args) },
    db: {
      get: async (id: string) => find(id)?.row ?? null,
      query,
      insert: async (name: string, value: Record<string, unknown>) => insert(name, value),
      patch: async (id: string, value: Record<string, unknown>) => void Object.assign(find(id)!.row, value),
      delete: async (id: string) => {
        const { rows, row } = find(id)!;
        rows.splice(rows.indexOf(row), 1);
      },
    },
  });

  return { table, insert, as, scheduled };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- registered functions keep their handler here
export const call = (fn: unknown, ctx: unknown, args: object = {}): Promise<any> => (fn as any)._handler(ctx, args);
