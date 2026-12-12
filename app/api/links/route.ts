import { NextRequest } from "next/server";
import { randomBytes } from "node:crypto";
import { db, origin, allowed, error } from "../../../lib/server";
import { destination, csvCell } from "../../../lib/logic";
export async function POST(req: NextRequest) {
  if (!allowed(req) || req.headers.get("origin") !== origin)
    return error("Sign in again.", 401);
  const data = await req.json().catch(() => null);
  if (!data) return error("Invalid request");
  const slug = String(data.slug || "inv-" + randomBytes(5).toString("hex"))
    .trim()
    .toLowerCase();
  if (!/^[a-z0-9][a-z0-9-]{1,47}$/.test(slug))
    return error(
      "Use 2–48 letters, numbers or hyphens. Start with a letter or number.",
    );
  const title = String(data.title || "").trim(),
    category = String(data.category || "Company").trim();
  const message = String(data.message || "").trim();
  if (message.length > 300)
    return error("Limit the pause message to 300 characters.");
  let target;
  try {
    target = destination(data.target, origin);
  } catch {
    return error("Enter a valid HTTPS destination outside this redirect path.");
  }
  try {
    const sql = db();
    if (data.action === "update" && typeof data.active === "boolean") {
      const result =
        await sql`update qr_links set target=${target}, active=${data.active},message=${message} where slug=${slug} returning slug`;
      if (!result.length) return error("Link not found", 404);
    } else if (data.action === "create") {
      if (!title || title.length > 120 || !category || category.length > 50)
        return error("Check title and category.");
      const result =
        await sql`insert into qr_links(slug,title,target,category) values(${slug},${title},${target},${category}) on conflict do nothing returning slug`;
      if (!result.length) return error("This slug is already in use.", 409);
    } else return error("Unknown action");
    return Response.json({ slug });
  } catch {
    return error("Could not save. Check the database and schema.", 503);
  }
}
export async function GET(req: NextRequest) {
  if (!allowed(req)) return error("Sign in required", 401);
  const p = req.nextUrl.searchParams,
    slug = p.get("slug") || "",
    q = "%" + (p.get("q") || "").slice(0, 100) + "%";
  const offset = Math.max(0, parseInt(p.get("offset") || "0") || 0);
  const headers = { "Cache-Control": "private, no-store" };
  try {
    const sql = db();
    const filter = sql`from qr_scans s join qr_links l using(slug) where (${slug}='' or s.slug=${slug}) and concat_ws(' ',l.title,s.slug,host(s.ip),s.device,s.os,s.browser,s.destination,s.status) ilike ${q}`;
    const fields = sql`select s.scanned,l.title,s.slug,host(s.ip) as ip,s.device,s.os,s.browser,s.destination,s.status`;
    if (p.has("csv")) {
      const rows = await sql`${fields} ${filter} order by s.id desc`;
      const keys = [
        "scanned",
        "title",
        "slug",
        "ip",
        "device",
        "os",
        "browser",
        "destination",
        "status",
      ];
      return new Response(
        "\uFEFF" +
          [
            keys.join(","),
            ...rows.map((r) =>
              keys
                .map((k) =>
                  csvCell(k === "scanned" ? r.scanned.toISOString() : r[k]),
                )
                .join(","),
            ),
          ].join("\r\n"),
        {
          headers: {
            ...headers,
            "Content-Type": "text/csv;charset=utf-8",
            "Content-Disposition": 'attachment; filename="innovara-scans.csv"',
          },
        },
      );
    }
    const [links, [stats], rows] = await Promise.all([
      sql`select l.*,count(s.id)::int as scans,count(distinct s.ip) filter(where s.scanned>=now()-interval '30 days')::int as ips from qr_links l left join qr_scans s using(slug) group by l.slug order by l.created desc`,
      sql`select count(*)::int as scans,count(distinct ip) filter(where scanned>=now()-interval '30 days')::int as ips,count(*) filter(where scanned>=now()-interval '24 hours')::int as recent from qr_scans`,
      sql`${fields},s.id ${filter} order by s.id desc limit 26 offset ${offset}`,
    ]);
    return Response.json(
      { origin, links, stats, rows: rows.slice(0, 25), more: rows.length > 25 },
      { headers },
    );
  } catch {
    return error(
      "Database unavailable. Check DATABASE_URL and run schema.sql.",
      503,
    );
  }
}
