'use strict';

const { Pool } = require('pg');

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function initDb() {
  // One generic table for all 19 entity types — collection name = entity name
  // (Person, Workshop, ...), custom fields live in `data` as JSONB. Avoids a
  // hand-written table per entity; add a new entity later by dropping in a new
  // .jsonc schema + allowlist entry, no migration needed here.
  await pool.query(`
    CREATE TABLE IF NOT EXISTS entities (
      collection TEXT NOT NULL,
      id         TEXT NOT NULL,
      data       JSONB NOT NULL,
      PRIMARY KEY (collection, id)
    )
  `);

  // Separate from `entities` on purpose — this is auth infrastructure, not
  // business data. Replaces the old ADMIN_USERS env var (plaintext passwords
  // in Hamravesh's UI); passwords here are bcrypt hashes. Rows are only ever
  // written by scripts/upsert-admin.js or the change-password route, never
  // through the generic entity API.
  await pool.query(`
    CREATE TABLE IF NOT EXISTS admins (
      username              TEXT PRIMARY KEY,
      password_hash         TEXT NOT NULL,
      must_change_password  BOOLEAN NOT NULL DEFAULT true,
      created_at            TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `);

  // Audit trail for admin-triggered writes — debugging aid, not user-facing
  // (no route reads this; query it directly, see scripts/view-logs.js).
  await pool.query(`
    CREATE TABLE IF NOT EXISTS admin_logs (
      id              BIGSERIAL PRIMARY KEY,
      admin_username  TEXT NOT NULL,
      method          TEXT NOT NULL,
      entity          TEXT,
      entity_id       TEXT,
      status_code     INTEGER NOT NULL,
      error_message   TEXT,
      created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `);
  // Added after admin_logs already existed in prod — CREATE TABLE IF NOT
  // EXISTS above is a no-op there, so the column needs its own backfill.
  await pool.query(`ALTER TABLE admin_logs ADD COLUMN IF NOT EXISTS request_body JSONB`);

  // Uploaded files (club-owner-call resume PDFs) — bytes kept in Postgres since
  // the app container's disk doesn't survive a deploy. See src/files.js.
  await pool.query(`
    CREATE TABLE IF NOT EXISTS files (
      id            TEXT PRIMARY KEY,
      filename      TEXT NOT NULL,
      content_type  TEXT NOT NULL,
      data          BYTEA NOT NULL,
      created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `);

  // Workshop join payments waiting on Zarinpal (src/join.js). The GroupPurchase
  // is only created once the payment verifies; purchase_id points at it.
  await pool.query(`
    CREATE TABLE IF NOT EXISTS payments (
      id           TEXT PRIMARY KEY,
      authority    TEXT NOT NULL,
      amount       INTEGER NOT NULL,
      data         JSONB NOT NULL,
      status       TEXT NOT NULL DEFAULT 'pending',
      ref_id       TEXT,
      purchase_id  TEXT,
      created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `);

  // Expense categories used to be a hardcoded enum; existing Expense rows
  // store these keys in `category`, so the seed reuses them as ids. Only runs
  // on an empty collection — otherwise a category an admin deleted would come
  // back on every boot.
  const { rowCount } = await pool.query(`SELECT 1 FROM entities WHERE collection = 'ExpenseCategory' LIMIT 1`);
  if (!rowCount) {
    const seed = [
      ['repairs', 'تعمیرات'],
      ['daily', 'هزینه روزمره'],
      ['facilitator_payment', 'پرداختی به تسهیلگر'],
      ['cafe_purchase', 'خرید برای کافه'],
      ['kitchen_purchase', 'خرید برای آشپزخانه'],
      ['leisure', 'هزینه تفریح'],
    ];
    const base = Date.now();
    for (const [i, [id, name]] of seed.entries()) {
      // staggered created_date keeps the old display order when sorted by it
      const data = { name, created_date: new Date(base + i * 1000).toISOString() };
      await pool.query(`INSERT INTO entities (collection, id, data) VALUES ('ExpenseCategory', $1, $2) ON CONFLICT DO NOTHING`, [id, data]);
    }
  }

  // The first call (فراخوان), from before calls existed: every Application
  // without a call_id belongs to it, and the public /club-owner-call form posts to it.
  await pool.query(
    `INSERT INTO entities (collection, id, data) VALUES ('Call', 'club-owner', $1) ON CONFLICT DO NOTHING`,
    [{ title: 'فراخوان جمع‌سازها', is_open: true, created_date: '2026-10-01T00:00:00.000Z' }]
  );
  // The second call's form is /club-owner-call-2. It starts closed so it doesn't go
  // live with the deploy; open it from the dashboard's فراخوان list when it's ready.
  await pool.query(
    `INSERT INTO entities (collection, id, data) VALUES ('Call', 'club-owner-2', $1) ON CONFLICT DO NOTHING`,
    [{ title: 'فراخوان جمع‌سازها ۰۲', is_open: false, created_date: '2026-12-05T00:00:00.000Z' }]
  );
}

module.exports = { pool, initDb };
