import { base44 } from '@/api/base44Client';
import { dayLabels } from '@/lib/labels';

// A club (Club entity) can run several سانس; each سانس is a Group with club_id.
// The Club record is the one place shared details are edited. Each Group keeps a
// copy of them so the many pages that read group.title / facilitator fields work
// unchanged. Only saveClubShared writes these fields, so the copies can't drift.
export const SHARED_FIELDS = ['title', 'description', 'tags', 'facilitator_ids', 'facilitator_percentage', 'facilitator_fixed_amount'];

// Groups made before clubs existed have no club_id: each is its own club.
export const clubKey = (g) => g.club_id || g.id;

export const siblingsOf = (g, groups) => groups.filter(o => clubKey(o) === clubKey(g));

// "دوشنبه ۱۶:۳۰" (every day a سانس meets, with its start time).
export function sessionLabel(g) {
  return (g.schedule || []).map(s => `${dayLabels[s.day] || ''} ${s.start_time || ''}`.trim()).join('، ');
}

// Club name, plus the سانس when the club has more than one.
export function groupLabel(g, groups) {
  if (!g) return '';
  return siblingsOf(g, groups).length > 1 ? `${g.title} · ${sessionLabel(g)}` : g.title;
}

// [{ key, title, groups }] in the order clubs first appear in `groups`.
export function groupByClub(groups) {
  const byKey = new Map();
  for (const g of groups) {
    const k = clubKey(g);
    if (!byKey.has(k)) byKey.set(k, { key: k, title: g.title, groups: [] });
    byKey.get(k).groups.push(g);
  }
  return [...byKey.values()];
}

const pickShared = (form) => Object.fromEntries(SHARED_FIELDS.filter(f => f in form).map(f => [f, form[f]]));
const planFields = (p) => ({ name: p.name, price_min: Number(p.price_min) || 0, price_max: Number(p.price_max) || 0, is_active: p.is_active !== false });

// Saves shared details and registration plans to the club and every one of its سانس.
// `group` is the سانس being edited, `groupPlans` its plans before the edit.
export async function saveClubShared(group, groups, form, submittedPlans, allPlans) {
  const shared = pickShared(form);
  let clubId = group.club_id;
  if (clubId) await base44.entities.Club.update(clubId, shared);
  else clubId = (await base44.entities.Club.create(shared)).id;

  const oldNameById = Object.fromEntries(allPlans.filter(p => p.group_id === group.id).map(p => [p.id, p.name]));
  for (const s of siblingsOf(group, groups)) {
    await base44.entities.Group.update(s.id, { ...shared, club_id: clubId });
    if (shared.title && shared.title !== s.title) {
      await base44.entities.GroupPurchase.updateMany({ group_id: s.id }, { $set: { group_title: shared.title } });
      await base44.entities.GroupSession.updateMany({ group_id: s.id }, { $set: { group_title: shared.title } });
    }
    // Plans: the edited سانس matches by id; its siblings match by the plan's old name.
    const own = allPlans.filter(p => p.group_id === s.id);
    const match = (sp) => s.id === group.id
      ? own.find(p => p.id === sp.id)
      : own.find(p => sp.id && p.name === oldNameById[sp.id]);
    const kept = new Set();
    for (const sp of submittedPlans) {
      const existing = match(sp);
      if (existing) { kept.add(existing.id); await base44.entities.GroupPlan.update(existing.id, planFields(sp)); }
      else await base44.entities.GroupPlan.create({ group_id: s.id, ...planFields(sp) });
    }
    for (const p of own) if (!kept.has(p.id)) await base44.entities.GroupPlan.delete(p.id);
  }
}

// New سانس for `group`'s club: copies the shared details and the plans.
export async function addSession(group, sessionFields, allPlans) {
  let clubId = group.club_id;
  if (!clubId) {
    clubId = (await base44.entities.Club.create(pickShared(group))).id;
    await base44.entities.Group.update(group.id, { club_id: clubId });
  }
  const created = await base44.entities.Group.create({ ...pickShared(group), ...sessionFields, club_id: clubId });
  const plans = allPlans.filter(p => p.group_id === group.id);
  if (plans.length) await base44.entities.GroupPlan.bulkCreate(plans.map(p => ({ group_id: created.id, ...planFields(p) })));
  return created;
}
