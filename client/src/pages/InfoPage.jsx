import { ClubsHeader } from '@/pages/ClubsPage';

// The «درباره ما», «تماس با ما» and «قوانین و مقررات» pages.
const ABOUT = 'بینابین، جاییست میان فضاها: نه کاملاً خصوصی و نه تماماً عمومی، فضایی از نوع سوم. مسیر جمعی برای بودن، برای کشف شکل‌های تازه‌ی کنار هم بودن. بینابین یک چیزی‌ست بین چیزها. حالا این چیزی می‌تواند بهانه‌ی یک ارتباط جدید باشد بین دو نفر غریبه، یک کارگاه هم‌آموزی بین دو رشته مختلف و حتی محلی برای باهم کارکردن. اینجا جایی است برای تمرین همراهی، شنیدن، فکرکردن و بازگرداندن حس تعلق به زندگی شهری. همه‌ی این‌ها، به لطف همان نقص امید که مختص انسان است، ممکن می‌شود. بینابین، جایی‌ست برای ملاقات، کار و اتفاق.';

// [label, shown value, link, left-to-right]
const CONTACT = [
  // Name, phone, address, postal code and email must match the Enamad profile.
  ['مسئول', 'سجاد جوانمردی'],
  ['تلفن', '۰۹۹۱۵۱۵۲۹۰۲', 'tel:+989915152902'],
  ['نشانی', 'تهران، جمالزاده، تقاطع کوچه قدر، پلاک ۷۲، زنگ ۲'],
  ['کد پستی', '۱۴۱۹۸۸۳۹۷۴'],
  ['ایمیل', 'Sadjad.javanmardi@gmail.com', 'mailto:Sadjad.javanmardi@gmail.com', true],
  ['اینستاگرام', 'beinabein.space', 'https://instagram.com/beinabein.space', true],
  ['کانال تلگرام', 'beinabein_space', 'https://t.me/beinabein_space', true],
];

// Required by Enamad: the information of articles 33 and 34 of the e-commerce law,
// and the 7-working-day withdrawal right of articles 37 and 38.
const TERMS = [
  ['ارائه‌دهنده‌ی خدمات', ['این وب‌سایت با نام تجاری «بینابین» و مسئولیت سجاد جوانمردی فعالیت می‌کند. نشانی و راه‌های تماس در پایان همین صفحه آمده است.', 'این شرایط بر اساس قانون تجارت الکترونیکی، از جمله مواد ۳۳، ۳۴، ۳۷ و ۳۸، تنظیم شده است. عضویت در انجمن‌ها به معنی پذیرش این شرایط است.']],
  ['خدمات و ویژگی‌های آن', ['بینابین عضویت در انجمن‌های حضوری را ارائه می‌کند. موضوع، راهبر، زمان برگزاری، ظرفیت و شرایط عضویت هر انجمن در صفحه‌ی همان انجمن نوشته شده است.', 'هر عضویت شامل ۴ جلسه است و از اولین جلسه‌ای که در آن شرکت می‌کنید حساب می‌شود.']],
  ['قیمت و اعتبار آن', ['مبلغ عضویت به تومان در صفحه‌ی هر انجمن آمده و پیش از پرداخت دوباره نمایش داده می‌شود. هزینه‌ی دیگری از سوی بینابین به آن اضافه نمی‌شود.', 'قیمت و امکان ثبت‌نام تا زمانی معتبر است که در صفحه‌ی انجمن نمایش داده می‌شود و ظرفیت آن تکمیل نشده است. تغییر قیمت شامل عضویت‌های پرداخت‌شده نمی‌شود.']],
  ['ثبت‌نام و پرداخت', ['ثبت‌نام با انتخاب انجمن، وارد کردن شماره موبایل و نام، تایید این شرایط و پرداخت مبلغ انجام می‌شود. تا زمانی که ثبت‌نام آنلاین فعال نشده، ثبت‌نام از طریق دایرکت اینستاگرام بینابین انجام می‌شود.', 'عضویت پس از پرداخت موفق قطعی می‌شود.']],
  ['نحوه‌ی ارائه‌ی خدمات', ['جلسه‌ها به صورت حضوری در نشانی بینابین و در زمان اعلام‌شده در صفحه‌ی انجمن برگزار می‌شوند. این خدمات ارسال کالا ندارد.', 'اگر نتوانستید در جلسه‌ای شرکت کنید، لطفاً دست‌کم ۲۴ ساعت قبل به راهبر خبر دهید. جلسه‌هایی که در آن‌ها غایب باشید به دوره‌ی بعد منتقل نمی‌شوند.']],
  ['حق انصراف و بازگشت وجه', ['طبق ماده ۳۷ قانون تجارت الکترونیکی، تا هفت روز کاری پس از ثبت‌نام می‌توانید بدون ارائه‌ی دلیل و بدون پرداخت جریمه از عضویت انصراف دهید.', 'برای انصراف کافی است نام، شماره موبایل و نام انجمن را از یکی از راه‌های تماس پایین همین صفحه بفرستید. طبق ماده ۳۸، عین مبلغ پرداختی در اسرع وقت و بدون کسر هیچ وجهی بازگردانده می‌شود.']],
  ['لغو از سوی بینابین', ['اگر برگزاری انجمنی که در آن ثبت‌نام کرده‌اید ممکن نباشد، مبلغ دریافتی فوراً بازگردانده می‌شود.']],
  ['پشتیبانی و رسیدگی به شکایت', ['برای پرسش، پشتیبانی پس از ثبت‌نام یا ثبت شکایت از راه‌های زیر با ما در تماس باشید. رسیدگی به اختلاف‌هایی که با گفت‌وگو حل نشوند با مراجع قضایی صالح است.']],
];

function Page({ title, children }) {
  return (
    <div className="min-h-full bg-white text-black">
      <ClubsHeader />
      <main className="anim-rise mx-auto max-w-[480px] px-3 pb-20">
        <h1 className="mt-11 text-[36px] leading-[1.2]">{title}</h1>
        {children}
      </main>
    </div>
  );
}

export function AboutPage() {
  return (
    <Page title="درباره ما">
      <p className="mt-8 text-lg leading-9 text-justify">{ABOUT}</p>
    </Page>
  );
}

function ContactRows() {
  return CONTACT.map(([label, value, href, ltr]) => (
    <div key={label} className="flex items-start justify-between gap-4 border-b border-[#D9D9D9] py-4 text-base last:border-b-0">
      <span className="shrink-0 text-[#7A7879]">{label}</span>
      {href
        ? <a href={href} dir={ltr ? 'ltr' : undefined} target={href.startsWith('http') ? '_blank' : undefined} rel="noreferrer" className="min-w-0 break-words text-left underline">{value}</a>
        : <span className="min-w-0 text-left">{value}</span>}
    </div>
  ));
}

export function ContactPage() {
  return (
    <Page title="تماس با ما">
      <div className="mt-8"><ContactRows /></div>
    </Page>
  );
}

export function TermsPage() {
  return (
    <Page title="قوانین و مقررات">
      {TERMS.map(([title, paragraphs]) => (
        <section key={title} className="mt-10">
          <h2 className="text-xl font-bold">{title}</h2>
          {paragraphs.map((p) => <p key={p} className="mt-2 text-base leading-8">{p}</p>)}
        </section>
      ))}
      <div className="mt-2"><ContactRows /></div>
    </Page>
  );
}
