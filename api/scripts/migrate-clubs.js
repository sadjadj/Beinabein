// One-time: give every Group (سانس) a Club record, and merge the سانس that were
// made as separate groups named "… سانس اول" / "… سانس دوم" into one club.
//
// Usage:
//   DATABASE_URL=... node scripts/migrate-clubs.js            # dry run: prints the plan, changes nothing
//   DATABASE_URL=... node scripts/migrate-clubs.js --apply    # does it (one transaction)
//   ... --skip=<groupId>,<groupId>                             # leave these groups out of any merge
//
// Shared details (name, tags, description, facilitators and their share) come
// from the earliest سانس; the dry run lists every field where the سانس disagree.
// Members, payments, attendance and plans are not moved. Already-migrated groups
// (with club_id) are skipped, so running it twice is harmless.
'use strict';

const crypto = require('crypto');
const { pool, initDb } = require('../src/db');

const SHARED = ['description', 'tags', 'facilitator_ids', 'facilitator_percentage', 'facilitator_fixed_amount'];
// "انجمن پادشهر سانس اول", "پادشهر - سانس ۲", "پادشهر (سانس دوم)", "پادشهر(۲)"
const SANS = /\s*(?:[-–—(]?\s*سانس\s*(?:اول|دوم|سوم|چهارم|پنجم|[0-9۰-۹]+)\s*\)?|\(\s*[0-9۰-۹]+\s*\))\s*$/;

const baseName = (title) => (title || '').replace(SANS, '').trim();

async function main() {
  const args = Object.fromEntries(process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, '').split('=');
    return [k, v ?? true];
  }));
  const apply = !!args.apply;
  const skip = new Set(String(args.skip || '').split(',').filter(Boolean));

  await initDb();
  const { rows } = await pool.query(`SELECT id, data FROM entities WHERE collection = 'Group'`);
  const groups = rows.map((r) => ({ id: r.id, ...r.data }))
    .filter((g) => !g.club_id)
    .sort((a, b) => (a.start_date || '').localeCompare(b.start_date || ''));

  // Groups named "… سانس X" with the same base name become one club, and so does a group
  // named just the base name ("ملال و مموآر" + "ملال و مموآر(۲)"); everything else is its own club.
  const bases = new Set(groups.filter((g) => SANS.test(g.title || '') && !skip.has(g.id)).map((g) => baseName(g.title)));
  const clubs = new Map();
  for (const g of groups) {
    const merge = !skip.has(g.id) && (SANS.test(g.title || '') || bases.has((g.title || '').trim()));
    const key = merge ? `name:${baseName(g.title)}` : `id:${g.id}`;
    if (!clubs.has(key)) clubs.set(key, []);
    clubs.get(key).push(g);
  }

  const plan = [...clubs.values()].map((members) => {
    const first = members[0];
    const title = members.length > 1 || SANS.test(first.title || '') ? baseName(first.title) : first.title;
    const shared = { title, ...Object.fromEntries(SHARED.map((f) => [f, first[f] ?? null])) };
    const conflicts = SHARED.filter((f) => members.some((m) => JSON.stringify(m[f] ?? null) !== JSON.stringify(shared[f])));
    return { members, shared, conflicts };
  });

  const merged = plan.filter((p) => p.members.length > 1 || p.members[0].title !== p.shared.title);
  console.log(`${groups.length} groups without a club → ${plan.length} clubs.\n`);
  console.log(merged.length ? 'Renamed or merged:' : 'Nothing to merge or rename.');
  for (const p of merged) {
    console.log(`\n«${p.shared.title}»`);
    for (const m of p.members) {
      const days = (m.schedule || []).map((s) => `${s.day} ${s.start_time || ''}`).join(', ');
      console.log(`  ${m.id}  «${m.title}»  ${days}${m.is_ended ? '  (ended)' : ''}`);
    }
    if (p.conflicts.length) console.log(`  ! differs between سانس, first one kept: ${p.conflicts.join(', ')}`);
  }

  if (!apply) {
    console.log('\nDry run. Re-run with --apply to write this.');
    return pool.end();
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const now = new Date().toISOString();
    for (const p of plan) {
      const clubId = crypto.randomUUID();
      await client.query(`INSERT INTO entities (collection, id, data) VALUES ('Club', $1, $2)`, [clubId, { ...p.shared, created_date: now }]);
      for (const m of p.members) {
        await client.query(
          `UPDATE entities SET data = data || $2 WHERE collection = 'Group' AND id = $1`,
          [m.id, { ...p.shared, club_id: clubId, updated_date: now }]
        );
        if (m.title !== p.shared.title) {
          await client.query(
            `UPDATE entities SET data = jsonb_set(data, '{group_title}', to_jsonb($2::text))
             WHERE collection IN ('GroupPurchase', 'GroupSession') AND data->>'group_id' = $1`,
            [m.id, p.shared.title]
          );
        }
      }
    }
    await client.query('COMMIT');
    console.log(`\nDone: ${plan.length} clubs created.`);
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
