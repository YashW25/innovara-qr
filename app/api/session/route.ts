import { NextRequest, NextResponse } from "next/server";
import { origin, token, equal, error } from "../../../lib/server";
export async function POST(req: NextRequest) {
  if (req.headers.get("origin") !== origin)
    return error("Use the configured dashboard domain.", 403);
  const key = process.env.ADMIN_KEY;
  if (!key || key.length < 32)
    return error(
      "Configure ADMIN_KEY with at least 32 random characters.",
      503,
    );
  const data = await req.json().catch(() => ({}));
  const logout = data?.logout === true;
  if (!logout && !equal(String(data?.key || ""), key))
    return error("Invalid administrator key.", 401);
  const r = NextResponse.json({ ok: true });
  r.cookies.set(
    "qr-session",
    logout ? "" : token(String(Date.now() + 28800000)),
    {
      httpOnly: true,
      secure: origin.startsWith("https:"),
      sameSite: "strict",
      path: "/",
      maxAge: logout ? 0 : 28800,
    },
  );
  return r;
}
