// Club renewals: each registration buys a 30-day period (quantity 2 = 60 days).
// Pure date-string math (YYYY-MM-DD), no imports, so groupRenewals.check.mjs runs under plain node.

export const RENEWAL_STATUS_LABELS = {
  '': 'پیگیری نشده',
  follow_up: 'نیاز به پیگیری مجدد',
  renewed: 'پیگیری شد، ثبت نام کرد',
  not_renewed: 'پیگیری شد، ثبت نام نکرد',
  cancelled: 'لغو',
};
const OPEN_STATUSES = new Set(['', 'follow_up']);
export const isOpenStatus = (s) => OPEN_STATUSES.has(s || '');

const PERIOD_DAYS = 30;
const LEAD_DAYS = 7;
// ponytail: periods that ended before 1 Azar 1405 are never listed, so years of old
// registrations don't flood the list on launch; move it or drop it if that cuts too much.
export const RENEWALS_SINCE = '2026-11-22';

export function addDays(date, n) {
  const d = new Date(date + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export const daysBetween = (from, to) => Math.round((Date.parse(to + 'T00:00:00Z') - Date.parse(from + 'T00:00:00Z')) / 86400000);

// Renewals store period_start; older rows start on the purchase date, or the
// club's start date when they registered before it began.
export function periodStart(purchase, group) {
  if (purchase.period_start) return purchase.period_start;
  const s = group?.start_date;
  return s && s > purchase.purchase_date ? s : purchase.purchase_date;
}

// The day the next period starts (the first day not covered). Each session WE
// cancelled inside the period adds a week; ascending order lets a week added
// earlier pull a later cancelled date into the period too.
export function renewalDate(purchase, group) {
  const start = periodStart(purchase, group);
  let end = addDays(start, PERIOD_DAYS * (Number(purchase.quantity) || 1));
  const ours = (group?.cancelled_sessions || []).filter(c => c.by === 'us').map(c => c.date).sort();
  for (const d of ours) {
    if (d >= start && d < end) end = addDays(end, 7);
  }
  return end;
}

// Whether a registration's period covers a date (who a cancelled session affects).
export const coversDate = (purchase, group, date) => periodStart(purchase, group) <= date && date < renewalDate(purchase, group);

// A renewal starts when the old period ends, so paying early loses no days;
// coming back late starts from the day they register.
export const nextPeriodStart = (oldRenewalDate, purchaseDate) => (purchaseDate > oldRenewalDate ? purchaseDate : oldRenewalDate);

function rowsFor(groups, purchases) {
  const running = new Map(groups.filter(g => !g.is_ended).map(g => [g.id, g]));
  return purchases
    .filter(p => running.has(p.group_id) && p.person_phone && p.purchase_date)
    .map(p => {
      const group = running.get(p.group_id);
      return { purchase: p, group, start: periodStart(p, group), renewalDate: renewalDate(p, group) };
    });
}

// Open list: each person's latest registration per running club, from 7 days
// before its renewal date, until a closing status is set or they register again.
export function openRenewals(groups, purchases, today) {
  const latest = new Map();
  for (const r of rowsFor(groups, purchases)) {
    const key = `${r.purchase.group_id}|${r.purchase.person_phone}`;
    const cur = latest.get(key);
    if (!cur || r.start > cur.start || (r.start === cur.start && (r.purchase.created_date || '') > (cur.purchase.created_date || ''))) latest.set(key, r);
  }
  return [...latest.values()]
    .filter(r => isOpenStatus(r.purchase.renewal_status) && r.renewalDate >= RENEWALS_SINCE && daysBetween(today, r.renewalDate) <= LEAD_DAYS)
    .sort((a, b) => a.renewalDate.localeCompare(b.renewalDate));
}

// Closed list: every registration someone has already followed up, newest first.
export const closedRenewals = (groups, purchases) => rowsFor(groups, purchases)
  .filter(r => !isOpenStatus(r.purchase.renewal_status))
  .sort((a, b) => b.renewalDate.localeCompare(a.renewalDate));
