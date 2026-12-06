import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import PersonSearch from '@/components/PersonSearch';
import PriceInput from '@/components/PriceInput';
import JalaliDateInput from '@/components/JalaliDateInput';
import PlanOverflowDialog from '@/components/PlanOverflowDialog';
import { findOrCreatePerson } from '@/lib/stats';
import { paymentMethodLabels, howMetLabels } from '@/lib/labels';
import { todayGregorian, formatJalaliShort } from '@/lib/jalali';
import { registrationMonthKey, gregorianToMonthKey } from '@/lib/groupSessions';
import { groupLabel } from '@/lib/clubs';
import { getPlanBounds, isFreePlan, isAmountPaid, formatPlanRange } from '@/lib/planPricing';
import { addDays, nextPeriodStart } from '@/lib/groupRenewals';

const inputCls = 'w-full px-3 py-2 rounded-lg border border-input bg-background text-sm';

// The clubs registration form, in a dialog, pre-filled from the registration being renewed.
// row: an openRenewals() row. onDone(newPurchase) runs after both writes succeed.
export default function RenewalDialog({ row, groups, plans, onClose, onDone }) {
  const last = row.purchase;
  const [form, setForm] = useState(() => {
    const plan = plans.find(p => p.group_id === last.group_id && p.name === last.plan_name);
    return {
      group_id: last.group_id, plan_id: plan?.id || '', person_name: last.person_name || '', person_phone: last.person_phone || '',
      price: plan ? last.price ?? '' : '', donation: '', purchase_date: todayGregorian(),
      payment_method: last.payment_method || 'cash', how_met: last.how_met || ''
    };
  });
  const [error, setError] = useState('');
  const [overflow, setOverflow] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const groupPlans = plans.filter(p => p.group_id === form.group_id);
  const selectedPlan = plans.find(p => p.id === form.plan_id);
  const computedPaid = selectedPlan ? isAmountPaid(form.price, selectedPlan) : false;
  // Same club: the new period continues the old one. Another club: a fresh start.
  const sameClub = form.group_id === last.group_id;
  const start = sameClub ? nextPeriodStart(row.renewalDate, form.purchase_date) : form.purchase_date;

  const handlePlanChange = (planId) => {
    const plan = plans.find(p => p.id === planId);
    setForm(prev => ({ ...prev, plan_id: planId, price: plan ? getPlanBounds(plan).min : '', payment_method: isFreePlan(plan) ? 'free' : 'cash' }));
  };

  const submit = () => {
    if (!form.group_id) { setError('انتخاب انجمن الزامی است'); return; }
    if (!form.plan_id) { setError('انتخاب مدل ثبت‌نام الزامی است'); return; }
    if (!form.person_name) { setError('نام مشتری الزامی است'); return; }
    if (!form.person_phone) { setError('شماره تلفن الزامی است'); return; }
    setError('');
    const { min, max } = getPlanBounds(selectedPlan);
    const amount = Number(form.price) || 0;
    const donation = Number(form.donation) || 0;
    if (amount > max) { setOverflow({ amount, max, donation }); return; }
    save(amount, donation, amount >= min);
  };

  const acceptOverflow = () => {
    const { amount, max, donation } = overflow;
    setOverflow(null);
    save(max, donation + (amount - max), true);
  };

  const save = async (amount, donation, isPaid) => {
    setSubmitting(true);
    try {
      const group = groups.find(g => g.id === form.group_id);
      await findOrCreatePerson(form.person_phone, form.person_name);
      const created = await base44.entities.GroupPurchase.create({
        group_id: form.group_id,
        group_title: group?.title || '',
        month: registrationMonthKey(group, gregorianToMonthKey(start)),
        period_start: start,
        person_name: form.person_name,
        person_phone: form.person_phone,
        price: amount,
        quantity: 1,
        purchase_date: form.purchase_date,
        payment_method: form.payment_method,
        how_met: form.how_met || 'other',
        is_paid: isPaid,
        donation,
        plan_name: selectedPlan?.name || ''
      });
      // The new registration already takes them off the list; the status is only a record,
      // so a failure here must not invite a retry that registers them twice.
      await base44.entities.GroupPurchase.update(last.id, { renewal_status: 'renewed' }).catch(() => {});
      onDone(created);
    } catch {
      setError('ثبت انجام نشد، دوباره تلاش کنید');
    } finally { setSubmitting(false); }
  };

  return (
    <>
      <Dialog open onOpenChange={(open) => { if (!open && !submitting) onClose(); }}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto" dir="rtl">
          <DialogHeader className="text-right">
            <DialogTitle className="text-right text-sm font-semibold">ثبت تمدید</DialogTitle>
            <p className="text-xs text-muted-foreground">دوره جدید: {formatJalaliShort(start)} تا {formatJalaliShort(addDays(start, 29))}</p>
          </DialogHeader>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-muted-foreground block mb-1">انجمن *</label>
              <select value={form.group_id} onChange={e => setForm(prev => ({ ...prev, group_id: e.target.value, plan_id: '', price: '' }))} className={inputCls}>
                {groups.filter(g => !g.is_ended).map(g => <option key={g.id} value={g.id}>{groupLabel(g, groups)}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs text-muted-foreground block mb-1">مدل ثبت‌نام *</label>
              <select value={form.plan_id} onChange={e => handlePlanChange(e.target.value)} className={inputCls}>
                <option value="">انتخاب مدل...</option>
                {groupPlans.map(p => <option key={p.id} value={p.id}>{p.name} — {formatPlanRange(p)}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs text-muted-foreground block mb-1">نام و شماره تلفن مشتری *</label>
              <PersonSearch personName={form.person_name} personPhone={form.person_phone} onNameChange={v => setForm(prev => ({ ...prev, person_name: v }))} onPhoneChange={v => setForm(prev => ({ ...prev, person_phone: v }))} />
            </div>
            <div>
              <label className="text-xs text-muted-foreground block mb-1">مبلغ (تومان)</label>
              <PriceInput value={form.price} onChange={v => setForm(prev => ({ ...prev, price: v }))} />
            </div>
            <div>
              <label className="text-xs text-muted-foreground block mb-1">دونیشین (تومان)</label>
              <PriceInput value={form.donation} onChange={v => setForm(prev => ({ ...prev, donation: v }))} placeholder="اختیاری" />
            </div>
            <div>
              <label className="text-xs text-muted-foreground block mb-1">تاریخ ثبت</label>
              <JalaliDateInput value={form.purchase_date} onChange={v => setForm(prev => ({ ...prev, purchase_date: v }))} showToday={false} max={todayGregorian()} />
            </div>
            {!computedPaid && (
              <div>
                <label className="text-xs text-muted-foreground block mb-1">مدل پرداخت</label>
                <select value={form.payment_method} onChange={e => setForm(prev => ({ ...prev, payment_method: e.target.value }))} className={inputCls}>
                  {Object.entries(paymentMethodLabels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </div>
            )}
            <div>
              <label className="text-xs text-muted-foreground block mb-1">نحوه آشنایی</label>
              <select value={form.how_met} onChange={e => setForm(prev => ({ ...prev, how_met: e.target.value }))} className={inputCls}>
                <option value="">انتخاب...</option>
                {Object.entries(howMetLabels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            <div className="flex items-end">
              <span className={`text-xs font-medium px-2 py-1.5 rounded ${computedPaid ? 'text-green-600 bg-green-50' : 'text-[#B9834B] bg-[#FBF3EC]'}`}>
                {computedPaid ? 'پرداخت شده' : 'پرداخت نشده'}
              </span>
            </div>
          </div>
          {error && <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-600">{error}</div>}
          <div className="flex gap-2">
            <button onClick={submit} disabled={submitting} className="px-4 py-2 rounded-lg bg-[#B74B40] text-white text-sm font-medium hover:bg-[#A03D34] disabled:opacity-50">
              {submitting ? 'در حال ثبت...' : 'ثبت'}
            </button>
            <button onClick={onClose} disabled={submitting} className="px-4 py-2 rounded-lg border border-border text-sm">انصراف</button>
          </div>
        </DialogContent>
      </Dialog>
      <PlanOverflowDialog payload={overflow} onAccept={acceptOverflow} onClose={() => setOverflow(null)} />
    </>
  );
}
