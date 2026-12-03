import { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { todayGregorian } from '@/lib/jalali';
import { openRenewals } from '@/lib/groupRenewals';

/**
 * Number of people in the clubs «تمدید» list — the badge on «انجمن‌ها» in the
 * sidebar and on its tab. Refetches on the `renewals-changed` window event.
 */
export function useClubRenewalCount() {
  const [count, setCount] = useState(0);

  useEffect(() => {
    const load = () => Promise.all([base44.entities.Group.list(), base44.entities.GroupPurchase.list()])
      .then(([groups, purchases]) => setCount(openRenewals(groups, purchases, todayGregorian()).length))
      .catch(() => {});
    load();
    window.addEventListener('renewals-changed', load);
    return () => window.removeEventListener('renewals-changed', load);
  }, []);

  return count;
}
