import { db, origin } from "../../../lib/server";
import { tracked, destination } from "../../../lib/logic";
import { ipAddress } from "@vercel/functions";
import { isIP } from "node:net";
import UAParser from "ua-parser-js";
const headers = {
  "Cache-Control": "private, no-store, max-age=0",
  "X-Robots-Tag": "noindex",
  "Referrer-Policy": "no-referrer",
};
export async function GET(
  req: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  try {
    const sql = db();
    const [link] = await sql`select * from qr_links where slug=${slug}`;
    if (!link)
      return new Response("QR link not found.", { status: 404, headers });
    const url = link.active
      ? tracked(destination(link.target, origin), slug)
      : null;
    if (req.method === "GET") {
      const ua = new UAParser(
        (req.headers.get("user-agent") || "").slice(0, 500),
      ).getResult();
      const ip = process.env.VERCEL === "1" ? ipAddress(req) : undefined;
      const device = ua.device.type || (ua.os.name ? "Desktop" : "Unknown");
      try {
        await sql`insert into qr_scans(slug,ip,device,os,browser,destination,status) values(${slug},${ip && isIP(ip) ? ip : null},${device},${ua.os.name || "Unknown"},${ua.browser.name || "Unknown"},${url},${url ? 302 : 410})`;
      } catch {
        console.error("Scan recording failed");
      }
    }
    return url
      ? new Response(null, {
          status: 302,
          headers: { ...headers, Location: url },
        })
      : new Response(link.message || "This Innovara Dynamics link is paused.", {
          status: 410,
          headers: { ...headers, "Content-Type": "text/plain; charset=utf-8" },
        });
  } catch {
    return new Response("Temporarily unavailable.", { status: 503, headers });
  }
}
