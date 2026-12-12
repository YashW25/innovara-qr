"use client";
import { useEffect, useState, useRef } from "react";
import QR from "qrcode";
import {
  QrCode,
  Activity,
  ScanLine,
  Globe,
  Clock,
  LogOut,
  Plus,
  Copy,
  ExternalLink,
  Download,
  RefreshCw,
  ArrowRight,
  LockKeyhole,
} from "lucide-react";
type Link = {
  title: string;
  slug: string;
  category: string;
  active: boolean;
  message: string;
  target: string;
  scans: number;
  ips: number;
};
type Scan = {
  id: string;
  scanned: string;
  title: string;
  slug: string;
  ip: string;
  device: string;
  os: string;
  browser: string;
  destination: string;
  status: number;
};
type Data = {
  origin: string;
  links: Link[];
  stats: { scans: number; ips: number; recent: number };
  rows: Scan[];
  more: boolean;
};
const presets = [
  ["Website", "Innovara Website", "https://innovaradynamics.in"],
  ["WhatsApp", "WhatsApp +91 75886 88707", "https://wa.me/917588688707"],
  ["CRM", "CRM Portal", "https://crm.innovaradynamics.in"],
  ["Shop", "Marketplace Shop", "https://shop.innovaradynamics.in"],
  ["EN brochure", "English brochure", "/brochure.pdf"],
  [
    "Internship",
    "Digital Marketing & Business Development Internship",
    "https://internship.aicte-india.org/internships/1-INTERNSHIP_17962216996b102b033af6b",
  ],
];
const time = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Kolkata",
});
const logo = (
  <div className="brand">
    <img src="/logo.png" alt="" width="43" />
    <div>
      Innovara Dynamics<small>From Ideas to Impact</small>
    </div>
  </div>
);
async function post(path: string, body: object) {
  const res = await fetch("/api/" + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const value = await res.json();
  if (!res.ok) throw Error(value.error || "Request failed");
  return value;
}
function Detail({
  link,
  origin,
  save,
  notify,
  busy,
}: {
  link: Link;
  origin: string;
  save: (body: object) => void;
  notify: (s: string) => void;
  busy: boolean;
}) {
  const url = origin + "/r/" + link.slug;
  const [png, setPng] = useState(""),
    [svg, setSvg] = useState("");
  useEffect(() => {
    const opts = { width: 512, margin: 4, errorCorrectionLevel: "M" as const };
    QR.toDataURL(url, opts).then(setPng);
    QR.toString(url, { ...opts, type: "svg" }).then((s) =>
      setSvg("data:image/svg+xml;charset=utf-8," + encodeURIComponent(s)),
    );
  }, [url]);
  return (
    <article className="panel detail">
      <div className="row">
        <span className="label">{link.category}</span>
        <span className={link.active ? "good" : "off"}>
          {link.active ? "Active" : "Paused"}
        </span>
      </div>
      <h2>{link.title}</h2>
      <div className="preview">
        {png && (
          <img
            width="154"
            height="154"
            src={png}
            alt={"QR for " + link.title}
          />
        )}
        <div>
          <code>{url}</code>
          <div className="buttons">
            <button
              onClick={() =>
                navigator.clipboard
                  .writeText(url)
                  .then(() => notify("Link copied"))
                  .catch(() => notify("Select and copy the link above"))
              }
            >
              <Copy />
              Copy
            </button>
            <a href={url} target="_blank" rel="noreferrer">
              <ExternalLink />
              Test redirect
            </a>
          </div>
          <div className="buttons">
            {png && (
              <a download={link.slug + ".png"} href={png}>
                <Download />
                PNG 512
              </a>
            )}
            {svg && (
              <a download={link.slug + ".svg"} href={svg}>
                <Download />
                SVG
              </a>
            )}
            <a href={"/api/links?csv=1&slug=" + link.slug}>Scans CSV</a>
          </div>
        </div>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save({
            action: "update",
            slug: link.slug,
            active: link.active,
            ...Object.fromEntries(new FormData(e.currentTarget)),
          });
        }}
      >
        <label>
          Live redirect target
          <input required type="url" name="target" defaultValue={link.target} />
        </label>
        <label>
          Message when paused
          <input
            name="message"
            maxLength={300}
            placeholder="This campaign has ended."
            defaultValue={link.message}
          />
        </label>
        <div className="row">
          <button className="primary" disabled={busy}>
            Save changes
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              save({ ...link, action: "update", active: !link.active })
            }
          >
            {link.active ? "Pause QR" : "Resume QR"}
          </button>
        </div>
      </form>
    </article>
  );
}
export default function Page() {
  const [data, set] = useState<Data>(),
    [login, sign] = useState(false),
    [msg, notify] = useState(""),
    [busy, lock] = useState(false);
  const [title, T] = useState(""),
    [target, U] = useState(""),
    [selected, S] = useState(""),
    [query, Q] = useState(""),
    [scope, F] = useState(""),
    [offset, O] = useState(0),
    [search, L] = useState("");
  const version = useRef(0);
  const params = new URLSearchParams({
    q: query,
    slug: scope,
    offset: String(offset),
  }).toString();
  async function refresh() {
    const n = ++version.current;
    try {
      const res = await fetch("/api/links?" + params, { cache: "no-store" });
      const d = await res.json();
      if (version.current !== n) return;
      if (res.status === 401) {
        sign(true);
        set(undefined);
        return;
      }
      if (!res.ok) throw Error(d.error);
      set(d);
      sign(false);
    } catch (err) {
      notify(String(err));
    }
  }
  useEffect(() => {
    const t = setTimeout(refresh, 180);
    const i = setInterval(() => {
      if (!document.hidden && !login) refresh();
    }, 20000);
    return () => {
      clearTimeout(t);
      clearInterval(i);
      version.current++;
    };
  }, [params, login]);
  async function action(task: () => Promise<void>) {
    lock(true);
    notify("");
    try {
      await task();
    } catch (e) {
      notify(String(e));
    } finally {
      lock(false);
    }
  }
  function save(body: object) {
    action(async () => {
      const r = await post("links", body);
      S(r.slug);
      L("");
      F(r.slug);
      O(0);
      Q("");
      await refresh();
      notify("QR link saved");
    });
  }
  if (!data)
    return (
      <main className="gate">
        <article className="panel">
          {logo}
          <h1>QR Codes & Redirects</h1>
          {login ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const key = new FormData(e.currentTarget).get("key");
                action(async () => {
                  await post("session", { key });
                  await refresh();
                });
              }}
            >
              <label>
                Administrator key
                <input
                  type="password"
                  name="key"
                  required
                  autoComplete="current-password"
                />
              </label>
              <button disabled={busy} className="primary">
                <LockKeyhole />
                Sign in
              </button>
            </form>
          ) : (
            <p>
              {msg ? "Check your connection and reload." : "Opening workspace…"}
            </p>
          )}
          <p role="status">{msg}</p>
        </article>
      </main>
    );
  const link = data.links.find((l) => l.slug === selected) || data.links[0];
  const cards = [
    ["QR links", data.links.length, QrCode],
    ["Active redirects", data.links.filter((l) => l.active).length, Activity],
    ["Total scans", data.stats.scans, ScanLine],
    ["Unique IPs · 30d", data.stats.ips, Globe],
    ["Scans · 24h", data.stats.recent, Clock],
  ] as const;
  return (
    <>
      <header>
        {logo}
        <nav>
          <a href="#create">Generator</a>
          <a href="#links">QR links</a>
          <a href="#monitor">Scan monitor</a>
        </nav>
        <button
          onClick={() =>
            action(async () => {
              await post("session", { logout: true });
              location.reload();
            })
          }
        >
          <LogOut />
          Sign out
        </button>
      </header>
      <main>
        <div className="row">
          <div>
            <div className="label">Analytics / Campaigns</div>
            <h1>QR Codes & Tracked Redirects</h1>
          </div>
          <button
            onClick={() => {
              notify("Refreshing scan data…");
              refresh().then(() => setTimeout(() => notify(""), 2000));
            }}
          >
            <RefreshCw />
            Refresh
          </button>
        </div>
        {msg && (
          <button role="status" className="msg" onClick={() => notify("")}>
            {msg} ×
          </button>
        )}
        <section className="stats">
          {cards.map(([name, n, Icon]) => (
            <article key={name}>
              <div className="row">
                {name}
                <Icon />
              </div>
              <strong>{n.toLocaleString("en-IN")}</strong>
            </article>
          ))}
        </section>
        <article className="panel" id="create">
          <h2>Generate a company QR code</h2>
          <div className="buttons">
            {presets.map(([name, t, u]) => (
              <button
                key={name}
                onClick={() => {
                  T(t);
                  U(u.startsWith("/") ? data.origin + u : u);
                }}
              >
                <Plus />
                {name}
              </button>
            ))}
          </div>
          <form
            className="create"
            onSubmit={(e) => {
              e.preventDefault();
              save({
                action: "create",
                ...Object.fromEntries(new FormData(e.currentTarget)),
              });
            }}
          >
            <label>
              Campaign title
              <input
                name="title"
                required
                maxLength={120}
                placeholder="Campus outreach"
                value={title}
                onChange={(e) => T(e.target.value)}
              />
            </label>
            <label>
              Category
              <input
                name="category"
                defaultValue="Company"
                maxLength={50}
                required
              />
            </label>
            <label>
              Custom slug
              <input
                name="slug"
                placeholder="Auto-generated"
                pattern="[A-Za-z0-9][A-Za-z0-9\-]{1,47}"
              />
            </label>
            <label className="wide">
              Destination URL
              <input
                type="url"
                required
                name="target"
                placeholder="https://"
                value={target}
                onChange={(e) => U(e.target.value)}
              />
            </label>
            <button className="primary" disabled={busy}>
              <QrCode />
              Generate QR
              <ArrowRight />
            </button>
          </form>
        </article>
        <section className="split" id="links">
          <article className="panel">
            <h2>QR links</h2>
            <input
              aria-label="Search QR links"
              placeholder="Search campaigns or slugs"
              value={search}
              onChange={(e) => L(e.target.value)}
            />
            <div className="list">
              {data.links
                .filter((l) =>
                  (l.title + l.slug + l.category)
                    .toLowerCase()
                    .includes(search.toLowerCase()),
                )
                .map((l) => (
                  <button
                    className={link.slug === l.slug ? "chosen" : ""}
                    key={l.slug}
                    onClick={() => {
                      S(l.slug);
                      F(l.slug);
                      Q("");
                      O(0);
                    }}
                  >
                    <b>{l.title}</b>
                    <small>
                      /r/{l.slug} · {l.active ? "Active" : "Paused"}
                    </small>
                    <small>
                      {l.scans} scans · {l.ips} unique IPs (30d)
                    </small>
                  </button>
                ))}
            </div>
          </article>
          {link ? (
            <Detail
              key={link.slug + link.target + link.message + link.active}
              {...{ link, origin: data.origin, save, notify, busy }}
            />
          ) : (
            <article className="panel empty">
              <QrCode size={58} />
              <h2>Your first QR code</h2>
              <p>
                Choose a preset or enter a destination above. You can change the
                target later without reprinting.
              </p>
            </article>
          )}
        </section>
        <article className="panel" id="monitor">
          <div className="row">
            <h2>Scan monitor</h2>
            <a href={"/api/links?csv=1&" + params}>
              <Download />
              Export filtered CSV
            </a>
          </div>
          <div className="filters">
            <select
              aria-label="Campaign"
              value={scope}
              onChange={(e) => {
                F(e.target.value);
                O(0);
              }}
            >
              <option value="">All campaigns</option>
              {data.links.map((l) => (
                <option key={l.slug} value={l.slug}>
                  {l.title}
                </option>
              ))}
            </select>
            <input
              aria-label="Filter scans"
              placeholder="Filter IP, device, OS, destination…"
              value={query}
              onChange={(e) => {
                Q(e.target.value);
                O(0);
              }}
            />
          </div>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  {[
                    "Scanned at · IST",
                    "QR link",
                    "IP address",
                    "Device / OS / Browser",
                    "Destination",
                    "Status",
                  ].map((x) => (
                    <th key={x}>{x}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.rows.map((s) => (
                  <tr key={s.id}>
                    <td>{time.format(new Date(s.scanned))}</td>
                    <td>
                      {s.title}
                      <small>/r/{s.slug}</small>
                    </td>
                    <td>{s.ip || "Unavailable"}</td>
                    <td>
                      {s.device} · {s.os}
                      <small>{s.browser}</small>
                    </td>
                    <td>{s.destination || "—"}</td>
                    <td>
                      {s.status === 302 ? "302 Redirected" : "410 Paused"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!data.rows.length && <p>No matching scans yet.</p>}
          <div className="buttons">
            <button disabled={!offset} onClick={() => O(offset - 25)}>
              Previous
            </button>
            Page {1 + offset / 25}
            <button disabled={!data.more} onClick={() => O(offset + 25)}>
              Next
            </button>
          </div>
          <small>
            Updates every 20 seconds. Counts include tests, previews, bots and
            paused visits. IPs expire after 30 days. Device details are
            estimates.
          </small>
        </article>
        <footer>
          Innovara Dynamics · Pune, India · contact@innovaradynamics.in · +91
          75886 88707
        </footer>
      </main>
    </>
  );
}
