import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { ArrowRight, Check, X, Plus, CalendarX } from 'lucide-react';
import { toPersianNum, findOrCreatePerson } from '@/lib/stats';
import PersonSearch from '@/components/PersonSearch';
import { dayLabels } from '@/lib/labels';
import { toJalaliStr, formatJalaliShort, todayGregorian } from '@/lib/jalali';
import { computeGroupSessions, isSessionStarted, gregorianToMonthKey, currentJalaliMonthKey, registrationMonthKey } from '@/lib/groupSessions';
import { coversDate, addDays } from '@/lib/groupRenewals';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel,
  AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle
} from '@/components/ui/alert-dialog';

const jMonths = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'];
function monthLabel(key) {
  if (!key) return '';
  const [jy, jm] = key.split('-').map(Number);
  return `${jMonths[jm - 1]} ${toPersianNum(jy)}`;
}

export default function GroupAttendancePage() {
  const { groupId } = useParams();
  const navigate = useNavigate();
  const [group, setGroup] = useState(null);
  const [purchases, setPurchases] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [monthKey, setMonthKey] = useState(currentJalaliMonthKey());
  const [activeDate, setActiveDate] = useState('');
  const [guestForm, setGuestForm] = useState(null); // { person_name, person_phone } while adding a guest
  const [confirmCancel, setConfirmCancel] = useState(null); // 'us' | 'members' while the confirm dialog is open

  const fetchData = async () => {
    setLoading(true);
    try {
      const [g, purchs, sess] = await Promise.all([
        base44.entities.Group.get(groupId),
        base44.entities.GroupPurchase.list('-purchase_date'),
        base44.entities.GroupSession.list('-created_date')
      ]);
      setGroup(g);
      setPurchases(purchs.filter(p => p.group_id === groupId));
      setSessions(sess.filter(s => s.group_id === groupId));
    } finally { setLoading(false); }
  };

  useEffect(() => { fetchData(); }, [groupId]);

  // Sessions for this group, computed from schedule
  // Running clubs also list the next 4 weeks, so an upcoming session can be cancelled.
  const allSessions = useMemo(() => !group ? [] : group.is_ended ? computeGroupSessions(group) : computeGroupSessions(group, addDays(todayGregorian(), 28)), [group]);

  // Available months from computed sessions
  const availableMonths = useMemo(() => {
    const set = new Set(allSessions.map(s => gregorianToMonthKey(s.date)));
    set.add(group ? registrationMonthKey(group) : currentJalaliMonthKey());
    return [...set].sort();
  }, [allSessions, group]);

  // A group that hasn't started yet opens on its start month, where its registrations are.
  useEffect(() => {
    if (group) setMonthKey(registrationMonthKey(group));
  }, [group]);

  // Sessions in selected month
  const monthSessions = useMemo(() => {
    return allSessions.filter(s => gregorianToMonthKey(s.date) === monthKey)
      .sort((a, b) => (a.date || '').localeCompare(b.date || ''));
  }, [allSessions, monthKey]);

  useEffect(() => {
    if (monthSessions.length > 0 && !monthSessions.find(s => s.date === activeDate)) {
      setActiveDate(monthSessions[0].date);
    }
  }, [monthSessions]);

  // Participants registered for this group in the selected month
  const monthParticipants = purchases.filter(p => registrationMonthKey(group, p.month) === monthKey);

  // Find or create GroupSession record for a date
  const ensureSession = (date, sessionNumber) => {
    let existing = sessions.find(s => s.session_date === date);
    if (existing) return existing;
    // create on demand
    return null;
  };

  const getSessionForDate = (date) => sessions.find(s => s.session_date === date);
  const activeSession = getSessionForDate(activeDate);
  const activeComputed = monthSessions.find(s => s.date === activeDate);

  // Saves the active date's present list, creating its GroupSession on first mark
  const savePresent = async (update, guests) => {
    if (!activeDate) return;
    const session = getSessionForDate(activeDate);
    const updated = update(session?.present_phones || []);
    const extra = guests ? { guests: guests(session?.guests || []) } : {};
    if (!session) {
      const created = await base44.entities.GroupSession.create({
        group_id: groupId,
        group_title: group.title,
        session_number: activeComputed?.session_number || 1,
        session_date: activeDate,
        month: gregorianToMonthKey(activeDate),
        present_phones: updated,
        ...extra
      });
      setSessions(prev => [...prev, created]);
      return;
    }
    setSessions(prev => prev.map(s => s.id === session.id ? { ...s, present_phones: updated, ...extra } : s));
    await base44.entities.GroupSession.update(session.id, { present_phones: updated, ...extra });
  };

  // Someone who came to this one session without registering: saved on the
  // session (not as a registration), marked present, and added to People.
  const addGuest = async () => {
    const { person_name, person_phone } = guestForm;
    if (!person_phone) return;
    await findOrCreatePerson(person_phone, person_name);
    await savePresent(
      present => [...new Set([...present, person_phone])],
      guests => guests.some(g => g.phone === person_phone) ? guests : [...guests, { name: person_name, phone: person_phone }]
    );
    setGuestForm(null);
  };
  const removeGuest = (phone) => savePresent(present => present.filter(p => p !== phone), guests => guests.filter(g => g.phone !== phone));

  // Cancelled sessions live on the club as { date, by: 'us' | 'members' }. Only
  // 'us' adds 7 days to the periods covering it (groupRenewals.js); 'members' is burnt.
  const setCancelled = async (by) => {
    const rest = (group.cancelled_sessions || []).filter(c => c.date !== activeDate);
    const cancelled_sessions = (by ? [...rest, { date: activeDate, by }] : rest).sort((a, b) => a.date.localeCompare(b.date));
    const prev = group;
    setGroup({ ...group, cancelled_sessions });
    try {
      await base44.entities.Group.update(group.id, { cancelled_sessions });
      window.dispatchEvent(new Event('renewals-changed'));
    } catch { setGroup(prev); }
  };

  const toggleAttendance = (phone) => savePresent(present => present.includes(phone) ? present.filter(p => p !== phone) : [...present, phone]);
  const markAllPresent = (phones) => savePresent(present => [...new Set([...present, ...phones])]);

  if (loading) return <div className="flex items-center justify-center h-screen"><div className="w-8 h-8 border-4 border-gray-200 border-t-[#B74B40] rounded-full animate-spin"></div></div>;
  if (!group) return <div className="p-6 text-center text-muted-foreground">انجمنی یافت نشد</div>;

  const presentSet = new Set(activeSession?.present_phones || []);
  const monthPhones = [...new Set(monthParticipants.map(p => p.person_phone).filter(Boolean))];
  const registeredPhones = new Set(monthPhones);
  const guests = (activeSession?.guests || []).filter(g => !registeredPhones.has(g.phone));
  const rows = [
    ...monthParticipants.map(p => ({ key: p.id, name: p.person_name, phone: p.person_phone })),
    ...guests.map(g => ({ key: `guest-${g.phone}`, name: g.name, phone: g.phone, guest: true })),
  ];
  const allPresent = monthPhones.length > 0 && monthPhones.every(ph => presentSet.has(ph));
  const cancelledBy = Object.fromEntries((group.cancelled_sessions || []).map(c => [c.date, c.by]));
  const isCancelled = !!cancelledBy[activeDate];
  // Only a session that hasn't begun can be cancelled; attendance only once it has.
  const started = activeComputed ? isSessionStarted(activeComputed) : true;
  const affectedCount = new Set(purchases.filter(p => p.person_phone && coversDate(p, group, activeDate)).map(p => p.person_phone)).size;

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-7xl mx-auto">
      <button onClick={() => navigate(-1)} className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowRight className="w-4 h-4" /> بازگشت
      </button>

      <div className="bg-white rounded-xl border border-border p-6">
        <Link to={`/clubs/${group.id}`} className="text-xl font-bold hover:text-[#B74B40] transition-colors">{group.title}</Link>
        <div className="flex flex-wrap gap-3 mt-2 text-xs text-muted-foreground">
          {(group.schedule || []).map(s => <span key={s.day}>{dayLabels[s.day]} {s.start_time || ''}{s.end_time ? ` تا ${s.end_time}` : ''}</span>)}
          <span>{toPersianNum(monthParticipants.length)} ثبت‌نام در این ماه</span>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-border p-4 flex flex-wrap items-end gap-3">
        <div>
          <label className="text-xs text-muted-foreground block mb-1">ماه</label>
          <select value={monthKey} onChange={e => setMonthKey(e.target.value)} className="px-3 py-2 rounded-lg border border-input bg-background text-sm min-w-[160px]">
            {availableMonths.map(m => <option key={m} value={m}>{monthLabel(m)}</option>)}
          </select>
        </div>
      </div>

      {monthSessions.length === 0 ? (
        <div className="bg-white rounded-xl border border-border p-8 text-center text-muted-foreground">
          در {monthLabel(monthKey)} جلسه‌ای برای این انجمن برگزار نشده است.
        </div>
      ) : (
        <div>
          <div className="flex items-center gap-2 flex-wrap border-b border-border pb-1 mb-3">
            {monthSessions.map(s => (
              <button
                key={s.date}
                onClick={() => setActiveDate(s.date)}
                className={`px-4 py-2 rounded-t-lg text-sm font-medium transition-colors ${activeDate === s.date ? 'bg-[#B74B40] text-white' : 'bg-white border border-border text-muted-foreground hover:bg-muted'}`}
              >
                {cancelledBy[s.date] ? (
                  <span className="inline-flex items-center gap-1.5"><span className="line-through">{toJalaliStr(s.date)}</span><span className={`text-[11px] px-1.5 rounded-full ${activeDate === s.date ? 'bg-white/20' : 'bg-muted'}`}>لغو</span></span>
                ) : toJalaliStr(s.date)}
              </button>
            ))}
          </div>

          <div className="bg-white rounded-xl border border-border overflow-hidden">
            <div className="p-4 border-b border-border bg-muted/30 flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold">{activeDate ? toJalaliStr(activeDate) : ''}</p>
                <p className="text-xs text-muted-foreground">{activeComputed ? dayLabels[activeComputed.day] : ''}</p>
              </div>
              {isCancelled ? (
                <button onClick={() => setCancelled(null)} className="px-3 py-1 rounded-lg text-xs font-medium border border-border hover:bg-muted">بازگرداندن جلسه</button>
              ) : (
              !started ? (
                <select value="" onChange={e => setConfirmCancel(e.target.value || null)} aria-label="لغو جلسه" className="px-2 py-1 rounded-lg text-xs font-medium border border-[#F3C4BF] text-[#B74B40] bg-white hover:bg-[#FDF2F1] cursor-pointer">
                  <option value="">لغو جلسه…</option>
                  <option value="us">لغو توسط ما</option>
                  <option value="members">لغو توسط شرکت‌کننده‌ها</option>
                </select>
              ) : (
              <div className="flex items-center gap-3">
                <span className="text-xs text-muted-foreground">{toPersianNum(presentSet.size)} از {toPersianNum(rows.length)} نفر حاضر</span>
                <button onClick={() => setGuestForm({ person_name: '', person_phone: '' })} className="inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-medium border border-border hover:bg-muted">
                  <Plus className="w-3.5 h-3.5" /> افزودن مهمان
                </button>
                {monthPhones.length > 0 && (
                  <button
                    onClick={() => markAllPresent(monthPhones)}
                    disabled={allPresent}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-medium bg-green-600 text-white hover:bg-green-700 transition-colors disabled:bg-muted disabled:text-muted-foreground disabled:cursor-not-allowed"
                  >
                    <Check className="w-3.5 h-3.5" /> {allPresent ? 'همه حاضرند' : 'همه حاضر'}
                  </button>
                )}
              </div>
              ))}
            </div>
            {!isCancelled && !started ? (
              <div className="p-10 text-center text-sm text-muted-foreground">این جلسه هنوز برگزار نشده است.</div>
            ) : isCancelled ? (
              <div className="p-10 flex flex-col items-center gap-2 text-center">
                <CalendarX className="w-7 h-7 text-[#B74B40]" />
                <p className="text-sm font-semibold">{cancelledBy[activeDate] === 'us' ? 'این جلسه توسط ما لغو شد' : 'این جلسه توسط شرکت‌کننده‌ها لغو شد'}</p>
                <p className="text-xs text-muted-foreground">
                  {cancelledBy[activeDate] === 'us' ? `۷ روز به دوره‌ی ${toPersianNum(affectedCount)} نفر اضافه شد.` : 'جلسه سوخت حساب می‌شود و به دوره‌ها روزی اضافه نمی‌شود.'} حضور غیاب برای این جلسه ثبت نمی‌شود.
                </p>
              </div>
            ) : (<>
            {guestForm && (
              <div className="p-4 border-b border-border flex flex-wrap items-end gap-2">
                <div className="flex-1 min-w-[240px]">
                  <PersonSearch personName={guestForm.person_name} personPhone={guestForm.person_phone} onNameChange={v => setGuestForm(prev => ({ ...prev, person_name: v }))} onPhoneChange={v => setGuestForm(prev => ({ ...prev, person_phone: v }))} />
                </div>
                <button onClick={addGuest} disabled={!guestForm.person_phone} className="px-4 py-2 rounded-lg bg-[#B74B40] text-white text-sm font-medium hover:bg-[#A03D34] disabled:opacity-50">افزودن و حاضر</button>
                <button onClick={() => setGuestForm(null)} className="px-4 py-2 rounded-lg border border-border text-sm">انصراف</button>
              </div>
            )}
            {rows.length === 0 ? (
              <div className="p-4 text-center text-sm text-muted-foreground">در این ماه کسی ثبت‌نام نکرده است</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-muted/30">
                    <tr>
                      <th className="text-right p-3 font-medium">نام</th>
                      <th className="text-right p-3 font-medium">شماره تلفن</th>
                      <th className="text-center p-3 font-medium">حضور</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map(p => {
                      const isPresent = presentSet.has(p.phone);
                      return (
                        <tr key={p.key} className="border-t border-border hover:bg-muted/20">
                          <td className="p-3 font-medium">
                            {p.name || '-'}
                            {p.guest && <span className="mr-2 px-2 py-0.5 rounded-full bg-muted text-xs text-muted-foreground">مهمان</span>}
                            {p.guest && <button onClick={() => removeGuest(p.phone)} aria-label="حذف مهمان" className="mr-1 align-middle text-muted-foreground hover:text-red-600"><X className="w-3.5 h-3.5 inline" /></button>}
                          </td>
                          <td className="p-3 text-muted-foreground" dir="ltr">{p.phone}</td>
                          <td className="p-3 text-center">
                            <button
                              onClick={() => toggleAttendance(p.phone)}
                              className={`inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-medium transition-colors ${isPresent ? 'bg-green-100 text-green-700 hover:bg-green-200' : 'bg-red-50 text-red-600 hover:bg-red-100'}`}
                            >
                              {isPresent ? <><Check className="w-3.5 h-3.5" /> حاضر</> : <><X className="w-3.5 h-3.5" /> غایب</>}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            </>)}
          </div>
        </div>
      )}

      <AlertDialog open={!!confirmCancel} onOpenChange={open => { if (!open) setConfirmCancel(null); }}>
        <AlertDialogContent className="text-center">
          <AlertDialogHeader className="text-center">
            <AlertDialogTitle className="text-center">جلسه {activeDate ? formatJalaliShort(activeDate) : ''} لغو شود؟</AlertDialogTitle>
            <AlertDialogDescription className="text-center block leading-relaxed">
              {confirmCancel === 'us'
                ? `لغو توسط ما: به دوره‌ی ${toPersianNum(affectedCount)} نفری که این جلسه را در دوره‌شان داشتند ۷ روز اضافه می‌شود و تاریخ تمدیدشان یک هفته عقب می‌رود.`
                : 'لغو توسط شرکت‌کننده‌ها: جلسه برای همه سوخت حساب می‌شود و تاریخ تمدید تغییری نمی‌کند.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex items-center justify-center gap-3 sm:justify-center">
            <AlertDialogCancel className="mx-2">انصراف</AlertDialogCancel>
            <AlertDialogAction onClick={() => setCancelled(confirmCancel)} className="bg-[#B74B40] hover:bg-[#A03D34] text-white mx-2">لغو جلسه</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}