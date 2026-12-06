import React, { useEffect, useState } from 'react';
import { ExternalLink, Plus, X, Check } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { siblingsOf, SHARED_FIELDS } from '@/lib/clubs';
import { dayLabels } from '@/lib/labels';
import { toPersianNum } from '@/lib/stats';
import { toPersianDigits } from '@/lib/jalali';

// The six brand colours (Beinabein frames, frame-6.svg): the site fills the poster's place with one until the image loads.
const COLORS = [['#117446', 'سبز'], ['#1d6769', 'سبزآبی'], ['#fdd040', 'زرد'], ['#eb8a97', 'صورتی'], ['#cd3a28', 'قرمز'], ['#221e1f', 'مشکی']];
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const inputCls = 'w-full px-3 py-2 rounded-lg border border-input bg-background text-sm';
const labelCls = 'text-xs text-muted-foreground block mb-1';

// «صفحه سایت»: what only the public site needs, saved on the club's record.
// Times, capacity and the facilitator come from the سانس and the facilitator's profile.
export default function ClubSiteTab({ group, groups, facilitators, onSaved }) {
  const [club, setClub] = useState(null);
  const [slugs, setSlugs] = useState([]);
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    base44.entities.Club.list().then(all => {
      const c = all.find(x => x.id === group.club_id) || null;
      setClub(c);
      setSlugs(all.filter(x => x.id !== c?.id).map(x => x.slug).filter(Boolean));
      setForm({
        show_on_site: !!c?.show_on_site, registration_closed: !!c?.registration_closed, slug: c?.slug || '',
        order: c?.order ?? '', site_price: c?.site_price ?? '', tagline: c?.tagline || '', about: c?.about || '',
        conditions: c?.conditions?.length ? c.conditions : [''], poster_file_id: c?.poster_file_id || '', color: c?.color || '#221e1f',
      });
    });
  }, [group.club_id]);

  if (!form) return <div className="bg-white rounded-xl border border-border p-8 text-center text-sm text-muted-foreground">در حال بارگذاری...</div>;

  const set = (k, v) => { setForm(f => ({ ...f, [k]: v })); setSaved(false); };
  const sessions = siblingsOf(group, groups).filter(g => !g.is_ended);
  const facs = (group.facilitator_ids || []).map(id => facilitators.find(f => f.id === id)).filter(Boolean);

  const upload = async (file) => {
    if (!file) return;
    setUploading(true); setError('');
    try { set('poster_file_id', (await base44.files.uploadImage(file)).id); }
    catch (e) { setError(e.message); }
    finally { setUploading(false); }
  };

  const save = async () => {
    const slug = form.slug.trim().toLowerCase();
    if (form.show_on_site && !(Number(form.site_price) > 0)) return setError('برای نمایش در سایت، قیمت ماهانه را وارد کنید');
    if (form.show_on_site && !SLUG.test(slug)) return setError('نشانی صفحه فقط حروف انگلیسی کوچک، عدد و خط تیره (مثل padshahr)');
    if (slug && slugs.includes(slug)) return setError('این نشانی مال انجمن دیگری است');
    setSaving(true); setError('');
    try {
      const data = { ...form, slug, order: form.order === '' ? null : Number(form.order), site_price: Number(form.site_price) || 0, conditions: form.conditions.map(c => c.trim()).filter(Boolean) };
      if (club) await base44.entities.Club.update(club.id, data);
      else {
        // A group made before clubs existed: give it (and its سانس) a club now.
        const created = await base44.entities.Club.create({ ...Object.fromEntries(SHARED_FIELDS.map(f => [f, group[f]])), ...data });
        for (const s of siblingsOf(group, groups)) await base44.entities.Group.update(s.id, { club_id: created.id });
        setClub(created);
        onSaved?.();
      }
      setSaved(true);
    } catch (e) { setError(e.message); }
    finally { setSaving(false); }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-xl border border-border p-5 grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_220px] gap-6">
        <div className="space-y-3 min-w-0">
          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" checked={form.show_on_site} onChange={e => set('show_on_site', e.target.checked)} className="w-4 h-4 accent-[#B74B40]" /> نمایش در سایت</label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.registration_closed} onChange={e => set('registration_closed', e.target.checked)} className="w-4 h-4 accent-[#B74B40]" /> بستن ثبت‌نام (تکمیل)</label>
            {club?.show_on_site && club?.slug && (
              <a href={`/clubs/${club.slug}`} target="_blank" rel="noreferrer" className="mr-auto flex items-center gap-1 text-xs text-[#B74B40] hover:underline">دیدن در سایت <ExternalLink className="w-3.5 h-3.5" /></a>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="site-slug" className={labelCls}>نشانی صفحه</label>
              <input id="site-slug" dir="ltr" value={form.slug} onChange={e => set('slug', e.target.value)} placeholder="padshahr" className={inputCls} />
            </div>
            <div>
              <label htmlFor="site-order" className={labelCls}>ترتیب در سایت</label>
              <input id="site-order" type="number" value={form.order} onChange={e => set('order', e.target.value)} className={inputCls} />
            </div>
            <div>
              <label htmlFor="site-price" className={labelCls}>قیمت ماهانه روی سایت (تومان)</label>
              <input id="site-price" type="number" min="0" dir="ltr" value={form.site_price} onChange={e => set('site_price', e.target.value)} className={inputCls} />
              {Number(form.site_price) > 0 && <p className="text-xs text-muted-foreground mt-1">{Number(form.site_price).toLocaleString('fa-IR')} تومان</p>}
            </div>
          </div>
          <div>
            <label htmlFor="site-tagline" className={labelCls}>یک خط معرفی</label>
            <input id="site-tagline" value={form.tagline} onChange={e => set('tagline', e.target.value)} className={inputCls} />
          </div>
          <div>
            <label htmlFor="site-about" className={labelCls}>درباره انجمن</label>
            <textarea id="site-about" rows={5} value={form.about} onChange={e => set('about', e.target.value)} className={inputCls} />
          </div>
          <div>
            <span className={labelCls}>شرایط عضویت</span>
            <div className="space-y-2">
              {form.conditions.map((c, i) => (
                <div key={i} className="flex items-center gap-2">
                  <input aria-label={`شرط ${i + 1}`} value={c} onChange={e => set('conditions', form.conditions.map((x, j) => j === i ? e.target.value : x))} className={inputCls} />
                  <button type="button" aria-label="حذف شرط" onClick={() => set('conditions', form.conditions.filter((_, j) => j !== i))} className="text-muted-foreground hover:text-red-600"><X className="w-4 h-4" /></button>
                </div>
              ))}
              <button type="button" onClick={() => set('conditions', [...form.conditions, ''])} className="flex items-center gap-1 text-xs text-[#B74B40]"><Plus className="w-3.5 h-3.5" /> شرط دیگر</button>
            </div>
          </div>
        </div>

        <div className="space-y-3">
          <span className={labelCls}>پوستر (۳ به ۴)</span>
          <div className="aspect-[3/4] rounded-lg overflow-hidden" style={{ backgroundColor: form.color }}>
            {form.poster_file_id && <img src={`/api/images/${form.poster_file_id}`} alt="پوستر" className="w-full h-full object-cover" />}
          </div>
          <label className="inline-flex items-center px-3 py-1.5 rounded-lg border border-border text-xs cursor-pointer hover:bg-muted">
            {uploading ? 'در حال بارگذاری...' : form.poster_file_id ? 'عوض کردن عکس' : 'انتخاب عکس'}
            <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={e => upload(e.target.files[0])} />
          </label>
          <div>
            <label htmlFor="site-color" className={labelCls}>رنگ جای پوستر (تا وقتی عکس بارگذاری شود)</label>
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 shrink-0 rounded-md border border-border" style={{ backgroundColor: form.color }} />
              <select id="site-color" value={form.color} onChange={e => set('color', e.target.value)} className={inputCls}>
                {COLORS.map(([c, name]) => <option key={c} value={c}>{name}</option>)}
              </select>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-[#EFF6FF] rounded-xl p-4 text-sm">
        <p className="font-medium text-[#1D4ED8] mb-2">این‌ها هم روی سایت می‌آیند (از سانس‌ها و پروفایل راهبر؛ آنجا عوضشان کنید)</p>
        <div className="space-y-1 text-muted-foreground">
          {sessions.map(s => <p key={s.id}>{(s.schedule || []).map(x => `${dayLabels[x.day]}‌ها ${toPersianDigits(x.start_time || '')}${x.end_time ? ` تا ${toPersianDigits(x.end_time)}` : ''}`).join('، ')}{s.capacity ? ` · ظرفیت ${toPersianNum(s.capacity)}` : ''}</p>)}
          {!sessions.length && <p>سانس فعالی نیست؛ تا یکی نباشد روی سایت نمی‌آید.</p>}
          <p>راهبر: {facs.map(f => f.full_name).join(' و ') || '—'}{facs.some(f => !f.bio) && ' (بیوی راهبر در پروفایل تسهیلگر خالی است)'}</p>
        </div>
      </div>

      {error && <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-600">{error}</div>}
      <button onClick={save} disabled={saving || uploading} className="flex items-center gap-1 px-4 py-2 rounded-lg bg-[#B74B40] text-white text-sm font-medium hover:bg-[#A03D34] disabled:opacity-50">
        <Check className="w-4 h-4" /> {saving ? 'در حال ذخیره...' : saved ? 'ذخیره شد' : 'ذخیره صفحه سایت'}
      </button>
    </div>
  );
}
