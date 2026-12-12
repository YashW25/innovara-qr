BEGIN;
CREATE TABLE IF NOT EXISTS qr_links (
 slug text PRIMARY KEY CHECK (slug ~ '^[a-z0-9][a-z0-9-]{1,47}$'),
 title text NOT NULL, category text NOT NULL, target text NOT NULL,
 active boolean NOT NULL DEFAULT true, message text NOT NULL DEFAULT '',
 created timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS qr_scans (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 slug text NOT NULL REFERENCES qr_links(slug),
 scanned timestamptz NOT NULL DEFAULT now(),
 ip inet, device text NOT NULL, os text NOT NULL, browser text NOT NULL,
 destination text, status smallint NOT NULL
);
CREATE INDEX IF NOT EXISTS qr_scans_time ON qr_scans(scanned DESC);
CREATE INDEX IF NOT EXISTS qr_scans_link ON qr_scans(slug, scanned DESC);
COMMIT;
