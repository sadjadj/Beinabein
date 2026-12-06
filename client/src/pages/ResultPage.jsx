import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { api } from '@/api/client';
import { ClubsHeader, TAG } from '@/pages/ClubsPage';
import { useClubs } from '@/api/useClubs';

// Payment result pages, where Zarinpal sends people back after paying:
// /result/success and /result/failed.
// api/src/join.js redirects here with ?p=<payment id>; without one (design
// preview) the sample below shows, with the first club.
const sample = { code: '۲۰۱۳۹۲۰۴۴۶', amount: 4500000, name: 'علیرضا خمسه', phone: '09121212121' };

function Rows({ rows }) {
  return (
    <div className="mt-8">
      {rows.map(([label, value]) => (
        <div key={label} className="flex items-start justify-between gap-4 border-b border-[#D9D9D9] py-3 text-sm last:border-b-0">
          <span className="shrink-0 text-[#7A7879]">{label}</span>
          <span className="min-w-0 text-left">{value}</span>
        </div>
      ))}
    </div>
  );
}

const fa = (n) => n.toLocaleString('fa-IR');
const primary = 'block h-12 w-full bg-black text-center text-base leading-[48px] text-white';
const codeSpan = (code) => <span key="c" dir="ltr" className="select-all">{code}</span>;
const secondary = 'block h-12 w-full border border-black text-center text-base leading-[48px]';
const workshopRows = (club) => [['انجمن', club.title], ['راهبر', club.facilitator_name]].filter(([, v]) => v);

function Header({ tone, mark, title, children }) {
  return (
    <div className="anim-rise mt-14 flex flex-col items-center text-center">
      <div className={`grid size-14 place-items-center rounded-full text-2xl ${tone}`}>{mark}</div>
      <h1 className="mt-6 font-display text-[34px] leading-[1.25]">{title}</h1>
      {children}
    </div>
  );
}

function Success({ club, session, code, amount }) {
  return (
    <>
      <Header tone={TAG.green} mark="✓" title="پرداخت موفق بود">
        <p className="mt-2 text-base">جای شما رزرو شد. منتظر دیدن‌تان هستیم!</p>
      </Header>
      <Rows rows={[...workshopRows(club), ['زمان', session?.schedule || club.schedule], ['مبلغ پرداخت‌شده', `${fa(amount)} تومان`], ['کد پیگیری', codeSpan(code)]]} />
      <div className="mt-10"><Link to="/panel" className={primary}>رفتن به انجمن‌های من</Link></div>
    </>
  );
}

function Failed({ club, session, code, amount, name, phone }) {
  return (
    <>
      <Header tone={TAG.red} mark="!" title="پرداخت انجام نشد">
        <p className="mt-2 text-base leading-7">عضویت شما ثبت نشد و مبلغی از حساب‌تان کسر نشده است.</p>
        <p className="mt-1 text-sm text-[#7A7879]">اگر مبلغی کسر شده، تا ۷۲ ساعت به حساب‌تان برمی‌گردد.</p>
      </Header>
      <Rows rows={[...workshopRows(club), ['مبلغ', `${fa(amount)} تومان`], ['کد پیگیری', codeSpan(code)]]} />
      <div className="mt-10 flex flex-col gap-3">
        {/* Already logged in, so straight back to the review step. */}
        <Link to={`/join/${club.id}${session ? `?s=${session.id}` : ''}`} state={{ name, phone }} className={primary}>پرداخت دوباره</Link>
        {/* ponytail: support channel not decided yet */}
        <button className={secondary}>تماس با پشتیبانی</button>
      </div>
    </>
  );
}

export default function ResultPage() {
  const { kind } = useParams();
  const Body = kind === 'failed' ? Failed : Success;
  const p = useSearchParams()[0].get('p');
  const clubs = useClubs();
  const [pay, setPay] = useState(p ? null : sample);
  useEffect(() => {
    if (!p) return;
    api.getPayment(p)
      .then((r) => setPay({ club_id: r.club_id, group_id: r.group_id, code: r.ref_id || '—', amount: r.amount, name: r.name, phone: r.phone }))
      .catch(() => setPay(sample));
  }, [p]);
  const club = pay && clubs && (clubs.find((c) => c.id === pay.club_id) || (pay === sample ? clubs[0] : null));
  const data = club && { ...pay, club, session: club.sessions.find((x) => x.id === pay.group_id) };
  return (
    <div className="min-h-full bg-white text-black">
      <ClubsHeader />
      <main className="mx-auto max-w-[480px] px-4 pb-16">
        {data?.club && <Body {...data} />}
      </main>
    </div>
  );
}
