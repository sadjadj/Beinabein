// One-time: copy the site's club texts and posters from clubs.json into the
// dashboard's Club records. Run after scripts/migrate-clubs.js.
//
// Usage:
//   DATABASE_URL=... node scripts/import-site-clubs.js           # dry run: prints the plan
//   DATABASE_URL=... node scripts/import-site-clubs.js --apply
//   ... --match=<site id>:<Club id>,...                            # pair by hand what the names miss
//
// Per site club: finds the Club with the same name, sets slug (the site's id, so
// links keep working), tagline, about, conditions, order, colour (moved to the
// closest of the six brand colours), poster, show_on_site, «تکمیل» as
// registration_closed, and the registration plan whose price matches. The
// facilitator's bio is copied only when the club has one facilitator with no bio.
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { pool, initDb } = require('../src/db');
const { saveImage } = require('../src/clubs');

const firstExisting = (...ps) => ps.find((p) => fs.existsSync(p));
const ROOT = path.join(__dirname, '..');
const CLUBS_JSON = firstExisting(path.join(ROOT, 'clubs.json'), path.join(ROOT, '..', 'client', 'src', 'data', 'clubs.json'));
const PUBLIC_DIR = firstExisting(path.join(ROOT, 'public'), path.join(ROOT, '..', 'client', 'public'));

const BRAND = ['#117446', '#1d6769', '#fdd040', '#eb8a97', '#cd3a28', '#221e1f'];
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const closest = (hex) => {
  if (!/^#[0-9a-f]{6}$/i.test(hex || '')) return BRAND[5];
  const c = rgb(hex);
  return BRAND.reduce((best, b) => {
    const d = rgb(b).reduce((s, v, i) => s + (v - c[i]) ** 2, 0);
    return d < best.d ? { b, d } : best;
  }, { b: BRAND[5], d: Infinity }).b;
};
// Ignores «انجمن», vowel marks, kashida, half-spaces and Arabic ی/ک, so «تِک‌اندوزی» = «تک اندوزی».
const norm = (t) => (t || '').replace(/^انجمن\s*/, '').replace(/[\u064B-\u0652\u0640]/g, '').replace(/[‌\s]+/g, ' ').replace(/ي/g, 'ی').replace(/ك/g, 'ک').trim();
const TYPES = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };

async function main() {
  const args = Object.fromEntries(process.argv.slice(2).map((a) => { const [k, v] = a.replace(/^--/, '').split('='); return [k, v ?? true]; }));
  const manual = Object.fromEntries(String(args.match || '').split(',').filter(Boolean).map((p) => p.split(':')));
  if (!CLUBS_JSON) throw new Error('clubs.json not found');
  const site = JSON.parse(fs.readFileSync(CLUBS_JSON, 'utf8'));

  await initDb();
  const load = async (c) => (await pool.query(`SELECT id, data FROM entities WHERE collection = $1`, [c])).rows.map((r) => ({ ...r.data, id: r.id }));
  const [clubs, groups, plans, facs] = await Promise.all([load('Club'), load('Group'), load('GroupPlan'), load('Facilitator')]);
  if (!clubs.length) throw new Error('no Club records yet: run scripts/migrate-clubs.js first');

  const work = [];
  for (const s of site) {
    const club = manual[s.id] ? clubs.find((c) => c.id === manual[s.id]) : clubs.find((c) => norm(c.title) === norm(s.title));
    if (!club) { console.log(`✗ «${s.title}» (${s.id}): no dashboard club with this name — pair it with --match=${s.id}:<Club id>`); continue; }
    const first = groups.filter((g) => g.club_id === club.id).sort((a, b) => (a.start_date || '').localeCompare(b.start_date || ''))[0];
    const plan = plans.find((p) => first && p.group_id === first.id && (p.price_min === s.price || p.price_max === s.price));
    const own = (club.facilitator_ids || []).map((id) => facs.find((f) => f.id === id)).filter(Boolean);
    const bioTo = own.length === 1 && !own[0].bio && s.facilitator_bio ? own[0] : null;
    const poster = s.image && PUBLIC_DIR ? path.join(PUBLIC_DIR, s.image.replace(/^\//, '')) : '';
    work.push({ s, club, plan, bioTo, poster: poster && fs.existsSync(poster) ? poster : '' });
    console.log(`✓ «${s.title}» → «${club.title}»  /clubs/${s.id}`);
    if (!first) console.log('   ! no سانس: it will not show on the site until one is added');
    if (!plan) console.log(`   ! no plan priced ${s.price}: the site uses the cheapest active plan until one is picked`);
    if (!own.length) console.log('   ! no facilitator on the club: the site shows no facilitator name');
    if (bioTo) console.log(`   bio → ${bioTo.full_name}`);
    if (!poster || !fs.existsSync(poster)) console.log(`   ! poster ${s.image || '(none)'} not found`);
  }

  if (!args.apply) { console.log('\nDry run. Re-run with --apply to write this.'); return pool.end(); }

  for (const { s, club, plan, bioTo, poster } of work) {
    const poster_file_id = poster ? (await saveImage(fs.readFileSync(poster), TYPES[path.extname(poster).toLowerCase()])).id : club.poster_file_id;
    const set = {
      slug: s.id, tagline: s.description || '', about: s.about || '', conditions: s.conditions || [],
      order: s.order ?? null, color: closest(s.color), show_on_site: true, registration_closed: !!s.is_full,
      ...(plan ? { site_plan_name: plan.name } : {}), ...(poster_file_id ? { poster_file_id } : {}),
    };
    await pool.query(`UPDATE entities SET data = data || $2 WHERE collection = 'Club' AND id = $1`, [club.id, set]);
    if (bioTo) await pool.query(`UPDATE entities SET data = data || $2 WHERE collection = 'Facilitator' AND id = $1`, [bioTo.id, { bio: s.facilitator_bio }]);
  }
  console.log(`\nDone: ${work.length} clubs updated.`);
  await pool.end();
}

main().catch((e) => { console.error(e); process.exit(1); });
