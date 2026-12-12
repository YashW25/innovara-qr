import postgres from "postgres";
import { createHmac, timingSafeEqual } from "node:crypto";
import { NextRequest } from "next/server";
let pool: ReturnType<typeof postgres> | undefined;
export function db() {
  if (!process.env.DATABASE_URL) throw Error("Missing database");
  return (pool ??= postgres(process.env.DATABASE_URL, {
    prepare: false,
    max: 3,
    idle_timeout: 15,
    connect_timeout: 8,
  }));
}
export const origin =
  process.env.APP_ORIGIN || "https://qr.innovaradynamics.in";
export function equal(a: string, b: string) {
  const x = Buffer.from(a),
    y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
export function token(exp: string) {
  const key = process.env.ADMIN_KEY;
  if (!key || key.length < 32) throw Error("Configure a random admin key");
  return (
    exp +
    "." +
    createHmac("sha256", key)
      .update("qr-session:" + exp)
      .digest("hex")
  );
}
export function allowed(req: NextRequest) {
  const session = req.cookies.get("qr-session")?.value || "";
  const exp = session.split(".")[0];
  return Number(exp) > Date.now() && equal(session, token(exp));
}
export const error = (reason: string, status = 400) =>
  Response.json({ error: reason }, { status });
