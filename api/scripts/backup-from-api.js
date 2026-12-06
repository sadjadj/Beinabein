// Dumps every entity from a running beinabein API (production or local) into
// backups/<timestamp>/<Entity>.json — same layout as backup-from-base44.js,
// and restorable with the bulk route the same way migrate-from-base44.js does.
// Goes through the API (no DATABASE_URL, no exposing Postgres), so it covers
// the `entities` table plus the uploaded resume PDFs the Application rows point
// at (saved under files/, with files/index.json mapping id -> original name) —
// not `admins` or `admin_logs`.
//
// Usage:
//   API_BASE_URL=https://beinabein-space.ir ADMIN_USER=... ADMIN_PASSWORD=... node scripts/backup-from-api.js
//
// After a fully successful run it deletes the api-* backup folders older than
// KEEP_DAYS (7) — only folders this script made, never the manual ones.
//
// Exits non-zero if any entity fails or hits the API's row cap (5000, then
// rows would be silently cut off) so a cron wrapper can notice.
'use strict';

const fs = require('fs');
const path = require('path');
const { ENTITY_NAMES } = require('../src/schemas');

const { API_BASE_URL, ADMIN_USER, ADMIN_PASSWORD } = process.env;
if (!API_BASE_URL || !ADMIN_USER || !ADMIN_PASSWORD) {
  console.error('need API_BASE_URL, ADMIN_USER, ADMIN_PASSWORD');
  process.exit(1);
}
const AUTH = 'Basic ' + Buffer.from(`${ADMIN_USER}:${ADMIN_PASSWORD}`).toString('base64');
const KEEP_DAYS = 7;
const LIMIT = 5000; // the API's hard cap, see routes/entities.js

async function main() {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupsDir = path.join(__dirname, '..', 'backups');
  const outDir = path.join(backupsDir, `api-${stamp}`);
  fs.mkdirSync(outDir, { recursive: true });

  let failed = 0;
  for (const name of ENTITY_NAMES) {
    try {
      const res = await fetch(`${API_BASE_URL}/api/entities/${name}?limit=${LIMIT}`, { headers: { Authorization: AUTH } });
      // The checkout can be ahead of the server (an entity added on a branch, not
      // deployed yet) — nothing to back up there, so not a failure.
      if (res.status === 404) { console.log(`${name}: not on this server yet, skipped`); continue; }
      if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
      const records = await res.json();
      if (records.length >= LIMIT) throw new Error(`hit the ${LIMIT}-row cap, backup would be incomplete`);
      fs.writeFileSync(path.join(outDir, `${name}.json`), JSON.stringify(records, null, 2));
      console.log(`${name}: ${records.length} rows`);
    } catch (err) {
      failed++;
      console.error(`${name}: FAILED — ${err.message}`);
    }
  }
  // Resume PDFs referenced by applications (the files table has no list route).
  try {
    const appsFile = path.join(outDir, 'Application.json');
    const apps = fs.existsSync(appsFile) ? JSON.parse(fs.readFileSync(appsFile)) : [];
    const withFile = apps.filter((a) => a.resume_file_id);
    const index = {};
    if (withFile.length) fs.mkdirSync(path.join(outDir, 'files'));
    for (const a of withFile) {
      const res = await fetch(`${API_BASE_URL}/api/files/${a.resume_file_id}`, { headers: { Authorization: AUTH } });
      if (res.status === 404) { console.error(`file ${a.resume_file_id}: missing on the server, skipped`); continue; }
      if (!res.ok) throw new Error(`file ${a.resume_file_id}: ${res.status}`);
      fs.writeFileSync(path.join(outDir, 'files', `${a.resume_file_id}.pdf`), Buffer.from(await res.arrayBuffer()));
      index[a.resume_file_id] = a.resume_file_name || 'resume.pdf';
    }
    if (withFile.length) fs.writeFileSync(path.join(outDir, 'files', 'index.json'), JSON.stringify(index, null, 2));
    console.log(`files: ${Object.keys(index).length} resume PDFs`);
  } catch (err) {
    failed++;
    console.error(`files: FAILED — ${err.message}`);
  }

  // Club posters (public images, files table) referenced by Club rows.
  try {
    const clubsFile = path.join(outDir, 'Club.json');
    const ids = (fs.existsSync(clubsFile) ? JSON.parse(fs.readFileSync(clubsFile)) : []).map((c) => c.poster_file_id).filter(Boolean);
    const index = {};
    if (ids.length) fs.mkdirSync(path.join(outDir, 'posters'));
    for (const id of ids) {
      const res = await fetch(`${API_BASE_URL}/api/images/${id}`);
      if (res.status === 404) { console.error(`poster ${id}: missing on the server, skipped`); continue; }
      if (!res.ok) throw new Error(`poster ${id}: ${res.status}`);
      fs.writeFileSync(path.join(outDir, 'posters', id), Buffer.from(await res.arrayBuffer()));
      index[id] = res.headers.get('content-type');
    }
    if (ids.length) fs.writeFileSync(path.join(outDir, 'posters', 'index.json'), JSON.stringify(index, null, 2));
    console.log(`posters: ${Object.keys(index).length} images`);
  } catch (err) {
    failed++;
    console.error(`posters: FAILED — ${err.message}`);
  }

  console.log(`\nBackup written to ${outDir}${failed ? ` (${failed} entities FAILED)` : ''}`);
  if (failed) process.exit(1); // keep old backups if this one is incomplete

  const cutoff = Date.now() - KEEP_DAYS * 24 * 3600 * 1000;
  for (const d of fs.readdirSync(backupsDir)) {
    const dir = path.join(backupsDir, d);
    if (d.startsWith('api-') && fs.statSync(dir).mtimeMs < cutoff) {
      fs.rmSync(dir, { recursive: true });
      console.log(`deleted old backup ${d}`);
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
