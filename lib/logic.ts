export function destination(raw: string, origin: string) {
  const url = new URL(raw);
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    (url.hostname === new URL(origin).hostname &&
      url.pathname.toLowerCase().startsWith("/r/")) ||
    url.href.length > 2048
  )
    throw Error("Invalid destination");
  return url.href;
}
export function tracked(target: string, slug: string) {
  const u = new URL(target);
  for (const [key, value] of Object.entries({
    utm_source: "qr",
    utm_medium: "print",
    utm_campaign: slug,
  }))
    if (!u.searchParams.has(key)) u.searchParams.append(key, value);
  return u.href;
}
export function csvCell(input: unknown) {
  const raw = String(input ?? "");
  return (
    '"' +
    (/^[\s]*[=+@-]/.test(raw) ? "'" : "") +
    raw.replaceAll('"', '""') +
    '"'
  );
}
