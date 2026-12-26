// Isolated development-only transport. Never used by npm run build.
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import path from "node:path";
import { database, workflows } from "../../scripts/test-database.mjs";
export default defineConfig(async () => {
  const db = await database();
  const fixture = await workflows(db);
  let queue = Promise.resolve();
  const run = (role: string, fn: () => Promise<unknown>) => {
    const promise = queue.then(async () => {
      await db.exec("reset role");
      await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
        fixture.ids[role] || fixture.ids.customer,
      ]);
      await db.exec("set role authenticated");
      try {
        return await fn();
      } finally {
        await db.exec("reset role");
      }
    });
    queue = promise.then(
      () => {},
      () => {},
    );
    return promise;
  };
  return {
    plugins: [
      {
        name: "isolated-qa",
        enforce: "pre",
        resolveId(source, importer) {
          if (source.includes("?real")) return null;
          if (importer?.includes("/src/") && /\/(api|auth)$/.test(source)) {
            const name = source.endsWith("api") ? "api.ts" : "auth.tsx";
            return path.resolve("tests/qa/" + name);
          }
        },
        transformIndexHtml(html) {
          return html.replace(
            "<body>",
            '<body><div style="background:#fff1b8;color:#504014;padding:8px;text-align:center;font:12px system-ui;position:relative;z-index:100">LOCAL QA ONLY — isolated PostgreSQL test records. Auth/Storage provider not connected. <a href="/portal?qa_role=super_admin">Admin</a> · <a href="/portal?qa_role=customer">Customer</a> · <a href="/portal?qa_role=accounts_staff">Accounts</a></div>',
          );
        },
        configureServer(server) {
          server.middlewares.use("/__qa", async (req, res) => {
            try {
              const chunks = [];
              for await (const chunk of req) chunks.push(chunk);
              const data = chunks.length
                ? JSON.parse(Buffer.concat(chunks).toString())
                : {};
              const role = String(req.headers["x-qa-role"] || "super_admin");
              const result = await run(role, async () => {
                if (req.url === "/identity")
                  return (
                    await db.query("select * from profiles where id=auth.uid()")
                  ).rows[0];
                if (req.url === "/rpc") {
                  if (
                    ![
                      "agency_command",
                      "agency_list",
                      "booking_detail",
                      "public_catalog",
                      "reconcile_notifications",
                      "agency_dashboard",
                      "finance_report",
                      "account_statement",
                    ].includes(data.name)
                  )
                    throw new Error("Unknown test RPC");
                  const entries = Object.entries(data.args || {});
                  if (entries.some(([k]) => !/^\w+$/.test(k)))
                    throw new Error("Invalid argument");
                  return (
                    await db.query(
                      `select public.${data.name}(${entries.map(([k], i) => `${k}=>$${i + 1}`).join(",")}) result`,
                      entries.map(([, v]) =>
                        typeof v === "object" && v !== null
                          ? JSON.stringify(v)
                          : v,
                      ),
                    )
                  ).rows[0].result;
                }
                if (req.url === "/select") {
                  if (
                    ![
                      "profiles",
                      "customers",
                      "notifications",
                      "site_settings",
                    ].includes(data.table)
                  )
                    throw new Error("Unknown test table");
                  const clauses = [],
                    params = [];
                  for (const [key, value] of Object.entries(
                    data.filters || {},
                  )) {
                    if (!/^\w+$/.test(key)) throw new Error("Invalid column");
                    if (value === null) clauses.push(`${key} is null`);
                    else {
                      params.push(value);
                      clauses.push(`${key}=$${params.length}`);
                    }
                  }
                  const rows = (
                    await db.query(
                      `select * from public.${data.table}${clauses.length ? " where " + clauses.join(" and ") : ""} limit 100`,
                      params,
                    )
                  ).rows;
                  return {
                    data: data.single ? rows[0] : rows,
                    count: rows.length,
                    error: null,
                  };
                }
                throw new Error("Unknown test route");
              });
              res.setHeader("Content-Type", "application/json");
              res.end(JSON.stringify(result));
            } catch (e) {
              res.statusCode = 400;
              res.end(JSON.stringify({ error: (e as Error).message }));
            }
          });
        },
      },
      react(),
      tailwind(),
    ],
    server: { host: "0.0.0.0", port: 4173, allowedHosts: ["terminal.local"] },
  };
});
