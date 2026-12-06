'use strict';

// The public site's clubs, built from the dashboard's data: a Club record with
// show_on_site, its active سانس (Groups with club_id), the facilitators, and the
// registration plan picked for the site. Replaces the hand-copied clubs.json.
//
// Poster images live in the `files` table like resumes (see files.js) and are
// served publicly by id; only image/* rows are, so resumes stay admin-only.

const crypto = require('node:crypto');
const express = require('express');
const { pool } = require('./db');
const { requireAdmin } = require('./auth');

const DAY = { saturday: 'شنبه', sunday: 'یکشنبه', monday: 'دوشنبه', tuesday: 'سه‌شنبه', wednesday: 'چهارشنبه', thursday: 'پنجشنبه', friday: 'جمعه' };
const fa = (s) => String(s).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d]);
const time = (t) => fa((t || '').replace(/:00$/, '').replace(/^0(\d)/, '$1'));

// "دوشنبه‌ها ۱۶:۳۰ تا ۱۸" for every day a سانس meets.
const scheduleText = (g) => (g.schedule || [])
  .map((s) => `${DAY[s.day] || ''}‌ها ${time(s.start_time)}${s.end_time ? ` تا ${time(s.end_time)}` : ''}`.trim())
  .join('، ');

// Jalali "YYYY-MM" in Tehran time.
const jalaliMonth = (d) => {
  const parts = new Intl.DateTimeFormat('en-u-ca-persian-nu-latn', { year: 'numeric', month: '2-digit', timeZone: 'Asia/Tehran' }).formatToParts(d);
  return `${parts.find((p) => p.type === 'year').value}-${parts.find((p) => p.type === 'month').value}`;
};
// Same rule as the dashboard's registrationMonthKey: before a group starts,
// registrations count for its first month.
const registrationMonth = (group) => {
  const now = jalaliMonth(new Date());
  const start = group.start_date ? jalaliMonth(new Date(group.start_date)) : '';
  return start && now < start ? start : now;
};

const rowsOf = async (collection, where = '', params = []) =>
  (await pool.query(`SELECT id, data FROM entities WHERE collection = $1 ${where}`, [collection, ...params])).rows.map((r) => ({ ...r.data, id: r.id }));

// Every club shown on the site, in order; `slug` narrows to one.
async function siteClubs(slug) {
  const clubs = (await rowsOf('Club', `AND (data->>'show_on_site')::boolean IS TRUE`))
    .filter((c) => c.slug && (!slug || c.slug === slug));
  if (!clubs.length) return [];
  const ids = clubs.map((c) => c.id);
  const groups = (await rowsOf('Group', `AND data->>'club_id' = ANY($2) AND COALESCE((data->>'is_ended')::boolean, false) = false`, [ids]))
    .sort((a, b) => (a.start_date || '').localeCompare(b.start_date || ''));
  const groupIds = groups.map((g) => g.id);
  const [plans, purchases, facilitators] = await Promise.all([
    rowsOf('GroupPlan', `AND data->>'group_id' = ANY($2)`, [groupIds]),
    rowsOf('GroupPurchase', `AND data->>'group_id' = ANY($2)`, [groupIds]),
    rowsOf('Facilitator'),
  ]);

  return clubs.map((c) => {
    const own = groups.filter((g) => g.club_id === c.id);
    if (!own.length) return null; // no active سانس: nothing to join
    const sessions = own.map((g) => {
      const month = registrationMonth(g);
      const taken = purchases.filter((p) => p.group_id === g.id && (p.month || month) === month).length;
      const free = g.capacity ? Math.max(0, g.capacity - taken) : null;
      return { id: g.id, schedule: scheduleText(g), capacity: g.capacity || null, free, full: free === 0 };
    });
    // Price: the plan picked for the site, else the cheapest active paid plan of the first سانس.
    const firstPlans = plans.filter((p) => p.group_id === own[0].id && p.is_active !== false);
    const plan = firstPlans.find((p) => p.name === c.site_plan_name)
      || firstPlans.filter((p) => p.price_min > 0).sort((a, b) => a.price_min - b.price_min)[0];
    const facs = (c.facilitator_ids || []).map((id) => facilitators.find((f) => f.id === id)).filter(Boolean);
    return {
      id: c.slug,
      title: c.title,
      description: c.tagline || '',
      about: c.about || '',
      conditions: (c.conditions || []).filter(Boolean),
      facilitator_name: facs.map((f) => f.full_name).join(' و '),
      facilitator_bio: facs.map((f) => f.bio).filter(Boolean).join('\n\n'),
      color: c.color || '#221e1f',
      image: c.poster_file_id ? `/api/images/${c.poster_file_id}` : '',
      order: c.order ?? null,
      price: plan ? plan.price_min : 0,
      plan_name: plan?.name || '',
      schedule: sessions.map((s) => s.schedule).join('، '),
      sessions,
      is_full: !!c.registration_closed || sessions.every((s) => s.full),
    };
  }).filter(Boolean).sort((a, b) => (a.order ?? Infinity) - (b.order ?? Infinity));
}

const IMAGE_TYPES = { 'image/jpeg': [0xff, 0xd8, 0xff], 'image/png': [0x89, 0x50, 0x4e, 0x47], 'image/webp': [0x52, 0x49, 0x46, 0x46] };
const MAX_IMAGE_BYTES = 3 * 1024 * 1024;

// Checks the real bytes, not the claimed type.
function assertImage(bytes, type) {
  const magic = IMAGE_TYPES[type];
  if (!Buffer.isBuffer(bytes) || !magic || !bytes.length || bytes.length > MAX_IMAGE_BYTES || !magic.every((b, i) => bytes[i] === b)) {
    const err = new Error('عکس باید JPG، PNG یا WebP و حداکثر ۳ مگابایت باشد');
    err.status = 400;
    throw err;
  }
}

async function saveImage(bytes, type, id = crypto.randomUUID()) {
  assertImage(bytes, type);
  await pool.query(
    `INSERT INTO files (id, filename, content_type, data) VALUES ($1, $2, $3, $4)
     ON CONFLICT (id) DO UPDATE SET content_type = EXCLUDED.content_type, data = EXCLUDED.data`,
    [id, `poster.${type.split('/')[1]}`, type, bytes]
  );
  return { id, url: `/api/images/${id}` };
}

const imageBody = express.raw({ type: Object.keys(IMAGE_TYPES), limit: '4mb' });
const router = express.Router();

router.get('/clubs', async (req, res, next) => {
  try { res.json(await siteClubs()); } catch (err) { next(err); }
});

// Public: poster images only (never resumes). Ids are new per upload, so cache hard.
router.get('/images/:id', async (req, res, next) => {
  try {
    const { rows } = await pool.query(`SELECT content_type, data FROM files WHERE id = $1 AND content_type LIKE 'image/%'`, [req.params.id]);
    if (!rows[0]) return res.status(404).json({ error: 'not found' });
    res.set('Content-Type', rows[0].content_type);
    res.set('Cache-Control', 'public, max-age=31536000, immutable');
    res.set('X-Content-Type-Options', 'nosniff');
    res.send(rows[0].data);
  } catch (err) { next(err); }
});

// Admin: upload a poster (raw image body) → { id, url }.
router.post('/images', requireAdmin, imageBody, async (req, res, next) => {
  try { res.status(201).json(await saveImage(req.body, req.get('Content-Type'))); } catch (err) { next(err); }
});

// Admin: put a backed-up poster back under its id (scripts/restore-from-backup.js).
router.put('/images/:id', requireAdmin, imageBody, async (req, res, next) => {
  try { res.json(await saveImage(req.body, req.get('Content-Type'), req.params.id)); } catch (err) { next(err); }
});

module.exports = { router, siteClubs, registrationMonth, jalaliMonth, saveImage };
