import React, { useState, useEffect, useMemo } from 'react';
import { Search } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { TableSkeleton } from '@/components/SkeletonPatterns';
import { toPersianNum } from '@/lib/stats';
import { todayGregorian, formatJalaliShort } from '@/lib/jalali';
import { openRenewals, closedRenewals, daysBetween, RENEWAL_STATUS_LABELS } from '@/lib/groupRenewals';
import { groupLabel } from '@/lib/clubs';
import ClubFilterOptions, { matchesClubFilter } from '@/components/groups/ClubFilterOptions';
import RenewalDialog from '@/components/groups/RenewalDialog';

function DaysBadge({ today, date }) {
  const d = daysBetween(today, date);
  const [text, cls] = d > 0 ? [`${toPersianNum(d)} روز مانده`, 'text-neutral-600 bg-neutral-100']
    : d === 0 ? ['امروز', 'text-[#8A5A2B] bg-[#FBF3EC]']
    : [`${toPersianNum(-d)} روز گذشته`, 'text-red-700 bg-red-50'];
  return <span className={`mr-2 text-[11px] font-medium px-2 py-0.5 rounded-full ${cls}`}>{text}</span>;
}

// Name or phone; Persian digits in either match Latin ones.
const latin = (t) => String(t || '').replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).toLowerCase();
const matchesSearch = (p, q) => {
  const term = latin(q).trim();
  return !term || latin(p.person_name).includes(term) || latin(p.person_phone).includes(term);
};

export default function ClubRenewalsTab() {
  const [groups, setGroups] = useState([]);
  const [plans, setPlans] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [view, setView] = useState('open');
  const [groupFilter, setGroupFilter] = useState('');
  const [search, setSearch] = useState('');
  const [renewing, setRenewing] = useState(null);

  useEffect(() => {
    Promise.all([
      base44.entities.Group.list('-start_date'),
      base44.entities.GroupPlan.list('-created_date'),
      base44.entities.GroupPurchase.list('-purchase_date')
    ]).then(([gs, plns, purchs]) => { setGroups(gs); setPlans(plns); setPurchases(purchs); })
      .finally(() => setLoading(false));
  }, []);

  const today = todayGregorian();
  const rows = useMemo(
    () => (view === 'open' ? openRenewals(groups, purchases, today) : closedRenewals(groups, purchases))
      .filter(r => matchesClubFilter(groupFilter, r.group, groups) && matchesSearch(r.purchase, search)),
    [view, groups, purchases, today, groupFilter, search]
  );

  const changed = () => window.dispatchEvent(new Event('renewals-changed'));

  const setStatus = async (row, status) => {
    if (status === 'renewed') { setRenewing(row); return; }
    const id = row.purchase.id;
    const prev = row.purchase.renewal_status || '';
    setError('');
    setPurchases(list => list.map(p => p.id === id ? { ...p, renewal_status: status } : p));
    try {
      await base44.entities.GroupPurchase.update(id, { renewal_status: status });
      changed();
    } catch {
      setPurchases(list => list.map(p => p.id === id ? { ...p, renewal_status: prev } : p));
      setError('وضعیت ذخیره نشد، دوباره تلاش کنید');
    }
  };

  const renewed = (created) => {
    const oldId = renewing.purchase.id;
    setPurchases(list => [created, ...list.map(p => p.id === oldId ? { ...p, renewal_status: 'renewed' } : p)]);
    setRenewing(null);
    changed();
  };

  if (loading) return <TableSkeleton rows={5} cols={5} />;

  return (
    <div className="bg-white rounded-xl border border-border overflow-hidden">
      <div className="p-4 border-b border-border space-y-3">
        <h3 className="text-sm font-semibold">{view === 'open' ? 'در انتظار تمدید' : 'پیگیری‌شده'} ({toPersianNum(rows.length)})</h3>
        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative flex-1 min-w-[180px] max-w-xs">
            <Search className="w-4 h-4 text-muted-foreground absolute right-3 top-1/2 -translate-y-1/2" />
            <input type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="جستجوی نام یا تلفن" aria-label="جستجوی نام یا تلفن"
              className="w-full pr-9 pl-3 py-1.5 rounded-lg border border-input bg-background text-sm" />
          </div>
          <select value={groupFilter} onChange={e => setGroupFilter(e.target.value)} className="px-3 py-1.5 rounded-lg border border-input bg-background text-sm" aria-label="انجمن">
            <option value="">همه انجمن‌ها</option>
            <ClubFilterOptions groups={groups.filter(g => !g.is_ended)} />
          </select>
          <div className="flex items-center gap-1">
            {[['open', 'باز'], ['closed', 'بسته‌شده']].map(([val, lbl]) => (
              <button key={val} onClick={() => setView(val)} className={`px-2.5 py-1 rounded-full text-xs font-medium transition-colors ${view === val ? 'bg-[#B74B40] text-white' : 'bg-muted text-muted-foreground hover:bg-muted/80'}`}>{lbl}</button>
            ))}
          </div>
        </div>
        {error && <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-600">{error}</div>}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-muted/50">
            <tr>
              <th className="text-right p-3 font-medium">نام</th>
              <th className="text-right p-3 font-medium">انجمن</th>
              <th className="text-center p-3 font-medium">تلفن</th>
              <th className="text-center p-3 font-medium">تاریخ تمدید</th>
              <th className="text-center p-3 font-medium">وضعیت</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr><td colSpan={5} className="p-8 text-center text-muted-foreground">{view === 'open' ? 'فعلاً کسی برای تمدید نیست' : 'موردی نیست'}</td></tr>
            ) : rows.map(r => (
              <tr key={r.purchase.id} className="border-t border-border">
                <td className="p-3 font-medium">{r.purchase.person_name || '-'}</td>
                <td className="p-3">{groupLabel(r.group, groups)}</td>
                <td className="p-3 text-xs text-muted-foreground text-center whitespace-nowrap" dir="ltr">{r.purchase.person_phone}</td>
                <td className="p-3 text-xs text-center whitespace-nowrap">
                  {formatJalaliShort(r.renewalDate)}
                  {view === 'open' && <DaysBadge today={today} date={r.renewalDate} />}
                </td>
                <td className="p-3 text-center">
                  <select
                    value={r.purchase.renewal_status || ''}
                    onChange={e => setStatus(r, e.target.value)}
                    aria-label="وضعیت پیگیری"
                    className="px-2.5 py-1.5 rounded-lg border border-input bg-background text-xs min-w-[190px]"
                  >
                    {Object.entries(RENEWAL_STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {renewing && <RenewalDialog row={renewing} groups={groups} plans={plans} onClose={() => setRenewing(null)} onDone={renewed} />}
    </div>
  );
}
