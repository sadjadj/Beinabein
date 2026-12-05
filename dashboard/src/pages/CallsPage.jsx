import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { toPersianNum } from '@/lib/stats';
import { TableSkeleton } from '@/components/SkeletonPatterns';
import JalaliDateInput from '@/components/JalaliDateInput';
import { callIdOf, isCallOpen } from '@/lib/calls';

// All calls (فراخوان); each row opens that call's submissions (ApplicationsPage).
export default function CallsPage() {
  const [calls, setCalls] = useState([]);
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState(''); // '' | 'open' | 'closed'

  useEffect(() => {
    Promise.all([base44.entities.Call.list('-created_date'), base44.entities.Application.list()])
      .then(([cs, apps]) => { setCalls(cs); setApplications(apps); })
      .finally(() => setLoading(false));
  }, []);

  const save = async (id, patch) => {
    const prev = calls;
    setCalls(list => list.map(c => (c.id === id ? { ...c, ...patch } : c)));
    try { await base44.entities.Call.update(id, patch); } catch { setCalls(prev); }
  };

  const rows = calls
    .map(c => {
      const apps = applications.filter(a => callIdOf(a) === c.id);
      return { ...c, open: isCallOpen(c), total: apps.length, fresh: apps.filter(a => (a.status || 'submitted') === 'submitted').length };
    })
    .filter(c => !filter || (filter === 'open') === c.open)
    .sort((a, b) => Number(b.open) - Number(a.open)); // open first, otherwise newest first (list order)

  return (
    <div className="p-4 md:p-8 space-y-8 max-w-5xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold">فراخوان‌ها</h1>
        <p className="text-sm text-muted-foreground mt-2">فراخوان‌ها و درخواست‌هایی که از فرم‌هایشان رسیده</p>
      </div>

      <div className="bg-white rounded-xl border border-border overflow-hidden">
        <div className="p-5 md:p-6 border-b border-border flex items-center gap-2 flex-wrap">
          {[['', 'همه'], ['open', 'باز'], ['closed', 'بسته']].map(([val, lbl]) => (
            <button key={val} onClick={() => setFilter(val)} className={`px-2.5 py-1 rounded-full text-xs font-medium transition-colors ${filter === val ? 'bg-[#B74B40] text-white' : 'bg-muted text-muted-foreground hover:bg-muted/80'}`}>{lbl}</button>
          ))}
        </div>
        {loading ? (
          <TableSkeleton rows={3} cols={5} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/50">
                <tr>
                  <th className="text-right px-5 py-4 font-medium">فراخوان</th>
                  <th className="text-center px-5 py-4 font-medium">وضعیت</th>
                  <th className="text-center px-5 py-4 font-medium">مهلت</th>
                  <th className="text-center px-5 py-4 font-medium">درخواست‌ها</th>
                  <th className="text-center px-5 py-4 font-medium">جدید</th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 ? (
                  <tr><td colSpan={5} className="p-10 text-center text-muted-foreground">فراخوانی نیست</td></tr>
                ) : rows.map(c => (
                  <tr key={c.id} className="border-t border-border hover:bg-muted/30">
                    <td className="px-5 py-4">
                      <Link to={`/applications/${c.id}`} className="font-semibold hover:text-[#B74B40]">{c.title}</Link>
                    </td>
                    <td className="px-5 py-4 text-center">
                      <select
                        value={c.is_open === false ? 'closed' : 'open'}
                        onChange={e => save(c.id, { is_open: e.target.value === 'open' })}
                        aria-label="وضعیت فراخوان"
                        className={`px-2 py-1 rounded-full text-xs font-medium border-0 cursor-pointer ${c.open ? 'bg-green-50 text-green-700' : 'bg-neutral-200 text-neutral-700'}`}
                      >
                        <option value="open">باز</option>
                        <option value="closed">بسته</option>
                      </select>
                      {c.is_open !== false && !c.open && <div className="text-[11px] text-muted-foreground mt-1">مهلت تمام شد</div>}
                    </td>
                    <td className="px-5 py-4 text-center">
                      <div className="inline-flex items-center gap-1 w-40">
                        <JalaliDateInput value={c.deadline || ''} onChange={v => save(c.id, { deadline: v || null })} placeholder="بدون مهلت" showToday={false} />
                        {c.deadline && <button onClick={() => save(c.id, { deadline: null })} aria-label="حذف مهلت" className="text-muted-foreground hover:text-red-600 text-xs px-1">✕</button>}
                      </div>
                    </td>
                    <td className="px-5 py-4 text-center">{toPersianNum(c.total)}</td>
                    <td className="px-5 py-4 text-center font-semibold text-[#B74B40]">{c.fresh ? toPersianNum(c.fresh) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
