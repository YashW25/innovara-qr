import { db, error, equal } from "../../../lib/server";
export async function GET(req: Request) {
  if (
    !process.env.CRON_SECRET ||
    !equal(
      req.headers.get("authorization") || "",
      "Bearer " + process.env.CRON_SECRET,
    )
  )
    return error("Unauthorized", 401);
  await db()`update qr_scans set ip=null where scanned<now()-interval '30 days' and ip is not null`;
  return Response.json({ ok: true });
}
