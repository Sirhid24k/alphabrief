/**
 * Applies the real migration to an in-memory Postgres (PGlite) and checks the
 * access rules it promises. No network and no Supabase project is involved.
 *
 * PGlite is plain Postgres, so the test first creates the few things a Supabase
 * project already has: the API roles, the `auth` schema and `auth.uid()`.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const MIGRATION = readFileSync(
  fileURLToPath(new URL("../../../supabase/migrations/0001_init.sql", import.meta.url)),
  "utf8",
);

const SUPABASE_PRELUDE = `
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$;
  grant usage on schema public, auth to anon, authenticated, service_role;
`;

const USER_A = "00000000-0000-0000-0000-00000000000a";
const USER_B = "00000000-0000-0000-0000-00000000000b";

const SEED = `
  insert into auth.users (id) values ('${USER_A}'), ('${USER_B}');

  insert into public.subnets (netuid, name, symbol) values (64, 'Chutes', 'ش'), (13, 'Data Universe', 'ν');

  insert into public.snapshots (netuid, taken_at, alpha_price_tao, validators)
  values (64, '2026-12-09T10:30:12Z', 0.0573, 14);

  insert into public.reports (id, netuid, user_id, is_public, question) values
    ('10000000-0000-0000-0000-000000000001', 64, '${USER_A}', true,  'public brief'),
    ('10000000-0000-0000-0000-000000000002', 64, '${USER_A}', false, 'private brief of A'),
    ('10000000-0000-0000-0000-000000000003', 13, '${USER_B}', false, 'private brief of B');

  insert into public.evidence (report_id, url)
  values ('10000000-0000-0000-0000-000000000001', 'https://example.com/claim');

  insert into public.usage_events (created_at, subnet, netuid, operation, latency_ms, units, est_cost_usd, ok, report_id, user_id) values
    ('2026-12-09T08:00:00Z', 'chutes',   64, 'chat',   900, 1200, 0.0020, true,  '10000000-0000-0000-0000-000000000001', '${USER_A}'),
    ('2026-12-09T09:00:00Z', 'chutes',   64, 'chat',  1100,  800, 0.0010, false, null, null),
    ('2026-12-09T09:30:00Z', 'desearch', 22, 'search', 400,    1, 0.0005, true,  null, null);
`;

let db: PGlite;

/** Runs one query as the given Postgres role, the way PostgREST does per request. */
async function as<T>(role: "anon" | "authenticated" | "service_role", sql: string, userId = "") {
  await db.exec(`set role ${role}; select set_config('request.jwt.claim.sub', '${userId}', false);`);
  try {
    return (await db.query<T>(sql)).rows;
  } finally {
    await db.exec("reset role;");
  }
}

beforeAll(async () => {
  db = new PGlite();
  await db.exec(SUPABASE_PRELUDE);
  await db.exec(MIGRATION);
  await db.exec(SEED);
});

afterAll(async () => {
  await db.close();
});

describe("0001_init.sql", () => {
  it("can be applied a second time without error", async () => {
    await expect(db.exec(MIGRATION)).resolves.toBeDefined();
  });

  it("creates every table the later sessions write to", async () => {
    const { rows } = await db.query<{ table_name: string }>(
      "select table_name from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE' order by 1",
    );
    expect(rows.map((r) => r.table_name)).toEqual([
      "alerts",
      "evidence",
      "rate_limits",
      "receipts",
      "reports",
      "snapshots",
      "social_signals",
      "subnets",
      "usage_events",
      "watchlists",
    ]);
  });

  it("turns row level security on for every table", async () => {
    const { rows } = await db.query<{ relname: string }>(
      `select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity`,
    );
    expect(rows).toEqual([]);
  });

  it("lets the public read subnets and snapshots", async () => {
    const subnets = await as<{ netuid: number }>("anon", "select netuid from public.subnets order by netuid");
    expect(subnets.map((r) => r.netuid)).toEqual([13, 64]);

    const snapshots = await as<{ validators: number }>("anon", "select validators from public.snapshots");
    expect(snapshots).toEqual([{ validators: 14 }]);
  });

  it("does not let the public write to subnets or snapshots", async () => {
    await expect(as("anon", "insert into public.subnets (netuid) values (1)")).rejects.toThrow(/permission denied/);
    await expect(as("anon", "update public.subnets set name = 'x'")).rejects.toThrow(/permission denied/);
    await expect(as("anon", "delete from public.snapshots")).rejects.toThrow(/permission denied/);
  });

  it("shows the public only public reports", async () => {
    const rows = await as<{ question: string }>("anon", "select question from public.reports");
    expect(rows).toEqual([{ question: "public brief" }]);
  });

  it("shows a signed-in user public reports and their own private ones", async () => {
    const rows = await as<{ question: string }>(
      "authenticated",
      "select question from public.reports order by question",
      USER_A,
    );
    expect(rows.map((r) => r.question)).toEqual(["private brief of A", "public brief"]);
  });

  it("keeps usage_events rows private and exposes only the aggregate views", async () => {
    await expect(as("anon", "select * from public.usage_events")).rejects.toThrow(/permission denied/);
    await expect(as("authenticated", "select * from public.usage_events", USER_A)).rejects.toThrow(
      /permission denied/,
    );

    const bySubnet = await as<Record<string, unknown>>(
      "anon",
      "select subnet, netuid, calls, ok_calls, units::float8 as units, est_cost_usd::float8 as est_cost_usd, avg_latency_ms from public.usage_by_subnet order by subnet",
    );
    expect(bySubnet).toEqual([
      { subnet: "chutes", netuid: 64, calls: 2, ok_calls: 1, units: 2000, est_cost_usd: 0.003, avg_latency_ms: 1000 },
      { subnet: "desearch", netuid: 22, calls: 1, ok_calls: 1, units: 1, est_cost_usd: 0.0005, avg_latency_ms: 400 },
    ]);

    const daily = await as<{ day: string; calls: number }>(
      "anon",
      "select day::text as day, sum(calls)::int as calls from public.usage_daily group by day",
    );
    expect(daily).toEqual([{ day: "2026-12-09", calls: 3 }]);
  });

  it("never exposes who made a call through the aggregate views", async () => {
    const { rows } = await db.query<{ column_name: string }>(
      `select column_name from information_schema.columns
       where table_schema = 'public' and table_name in ('usage_daily', 'usage_by_subnet')`,
    );
    const columns = rows.map((r) => r.column_name);
    expect(columns).not.toContain("user_id");
    expect(columns).not.toContain("report_id");
  });

  it("keeps the stub tables closed to the public until their sessions add policies", async () => {
    for (const table of ["evidence", "social_signals", "receipts", "watchlists", "alerts", "rate_limits"]) {
      await expect(as("anon", `select * from public.${table}`)).rejects.toThrow(/permission denied/);
    }
  });

  it("gives the service role full access", async () => {
    await as(
      "service_role",
      "insert into public.usage_events (subnet, netuid, operation, ok) values ('hippius', 75, 'put', true)",
    );
    const rows = await as<{ n: number }>("service_role", "select count(*)::int as n from public.usage_events");
    expect(rows).toEqual([{ n: 4 }]);
    await as("service_role", "delete from public.usage_events where subnet = 'hippius'");
  });

  it("updates a snapshot instead of duplicating it when the same point is written again", async () => {
    const upsert = (price: string) =>
      as(
        "service_role",
        `insert into public.snapshots (netuid, taken_at, alpha_price_tao)
         values (64, '2026-12-09T10:30:12Z', ${price})
         on conflict (netuid, taken_at) do update set alpha_price_tao = excluded.alpha_price_tao`,
      );
    await upsert("0.0580");
    await upsert("0.0590");

    const rows = await as<{ n: number; price: number }>(
      "anon",
      "select count(*)::int as n, max(alpha_price_tao)::float8 as price from public.snapshots where netuid = 64",
    );
    expect(rows).toEqual([{ n: 1, price: 0.059 }]);
  });
});
