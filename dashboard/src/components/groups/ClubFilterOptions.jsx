import React from 'react';
import { groupByClub, sessionLabel, clubKey } from '@/lib/clubs';

// <option>s for a club filter: a club with several سانس gets "همه سانس‌ها" plus one per سانس.
export default function ClubFilterOptions({ groups }) {
  return groupByClub(groups).map(({ key, title, groups: club }) => club.length === 1
    ? <option key={key} value={club[0].id}>{title}</option>
    : (
      <optgroup key={key} label={title}>
        <option value={`club:${key}`}>{title} (همه سانس‌ها)</option>
        {club.map(g => <option key={g.id} value={g.id}>{title} · {sessionLabel(g)}</option>)}
      </optgroup>
    ));
}

// Filter value is a group id, or "club:<key>" for every سانس of a club.
export function matchesClubFilter(value, group, groups) {
  if (!value) return true;
  if (!group) return false;
  if (value.startsWith('club:')) return clubKey(group) === value.slice(5);
  return group.id === value;
}
