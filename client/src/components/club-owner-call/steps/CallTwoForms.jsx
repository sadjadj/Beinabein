import React, { useState } from "react";
import FormField from "../wizard/FormField";
import { ResumeUpload } from "./FormQuestions";

// The second call's form (/club-owner-call-2), split over three pages.
// Field keys are what the dashboard shows (dashboard/src/lib/calls.js, CALL_FIELDS).

const toDigits = (s) => s.replace(/[۰-۹]/g, (c) => "۰۱۲۳۴۵۶۷۸۹".indexOf(c)).replace(/\D/g, "");

export const basicValid = (d) => !!(d.full_name || "").trim() && toDigits(d.phone || "").length >= 7 && !!d.age;

// A long answer in a bordered box, like the first call's «درباره‌ی شما» page.
// The hint is drawn by hand: some browsers indent a native placeholder in RTL textareas.
function LongAnswer({ label, value, onChange, required }) {
  return (
    <div className="mb-8">
      <p className="text-[14px] font-semibold leading-[1.8] text-[#0A0A0A] mb-3">
        {label}
        {required && <span className="text-[#8C8C8C] font-normal mr-1 text-[12px]">*</span>}
      </p>
      <div className="relative">
        <textarea
          value={value || ""}
          onChange={(e) => onChange(e.target.value)}
          rows={6}
          aria-label={label}
          dir="rtl"
          className="block w-full bg-transparent border border-[#D1D1D1] focus:border-[#A8A8A8] outline-none px-4 py-3 text-right text-[15px] leading-[1.7] text-[#0A0A0A] resize-none transition-colors"
        />
        {!value && <span className="pointer-events-none absolute top-3 right-4 text-[15px] leading-[1.7] text-[#C0C0C0]">پاسخ شما</span>}
      </div>
    </div>
  );
}

export function TwoBasic({ formData, updateField }) {
  const [phoneError, setPhoneError] = useState("");
  const handlePhone = (v) => {
    setPhoneError(/[^\d۰-۹]/.test(v) ? "فقط عدد وارد کنید" : "");
    updateField("phone", toDigits(v).slice(0, 11));
  };
  return (
    <div className="py-6">
      <h2 className="text-[20px] font-bold text-[#0A0A0A] mb-6">اطلاعات اولیه</h2>
      <FormField label="اسم و فامیل" value={formData.full_name} onChange={(v) => updateField("full_name", v)} required placeholder="پاسخ کوتاه" />
      <FormField label="شماره‌تماس" type="tel" inputMode="numeric" value={formData.phone} onChange={handlePhone} required placeholder="۰۹۱۲..." error={phoneError} />
      {/* Honeypot: off-screen, so people never fill it; bots that fill every field get discarded by the API. */}
      <input type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" value={formData.website || ""} onChange={(e) => updateField("website", e.target.value)} className="absolute -left-[9999px] w-px h-px opacity-0" />
      <FormField label="سن" inputMode="numeric" value={formData.age} onChange={(v) => updateField("age", toDigits(v).slice(0, 3))} required placeholder="پاسخ کوتاه" />
      <FormField label="شغل یا پروژه‌ای که در حال حاضر مشغول به آن هستید" value={formData.job} onChange={(v) => updateField("job", v)} placeholder="پاسخ کوتاه" />
      <FormField label="صفحه‌ای که شاید با آن بتوانیم بهتر شما را بشناسیم" value={formData.work_link} onChange={(v) => updateField("work_link", v)} placeholder="لینک (اینستاگرام، سایت، ...)" />
      <FormField label="آیدی تلگرام" dir="ltr" value={formData.telegram_id} onChange={(v) => updateField("telegram_id", v)} placeholder="@username" />
    </div>
  );
}

export const aboutValid = (d) => !!(d.why_gathering || "").trim() && !!(d.topics || "").trim() && !!d.club_format;

// Stored as the label itself, so the dashboard shows it as is.
const FORMATS = ["آنلاین", "حضوری", "فرقی ندارد"];

function Choice({ label, options, value, onChange }) {
  return (
    <div className="mb-8">
      <p className="text-[14px] font-semibold leading-[1.8] text-[#0A0A0A] mb-3">
        {label}<span className="text-[#8C8C8C] font-normal mr-1 text-[12px]">*</span>
      </p>
      <div role="radiogroup" aria-label={label} className="flex gap-2">
        {options.map((o) => (
          <button key={o} type="button" role="radio" aria-checked={value === o} onClick={() => onChange(o)}
            className={`px-4 py-2 text-[13px] font-semibold transition-colors ${value === o ? "bg-[#0A0A0A] text-[#F4F4F4]" : "bg-[#E2E2E2] text-[#0A0A0A]"}`}>
            {o}
          </button>
        ))}
      </div>
    </div>
  );
}

export function TwoAbout({ formData, updateField }) {
  return (
    <div className="py-6">
      <h2 className="text-[20px] font-bold text-[#0A0A0A] mb-6">درباره‌ی جمع</h2>
      <LongAnswer label="چرا به نظرتان در این دوره و زمانه «جمع» لازم است؟ (از جواب‌های کلیشه‌ای به شدت بپرهیزید)" value={formData.why_gathering} onChange={(v) => updateField("why_gathering", v)} required />
      <LongAnswer label="حول چه موضوع یا دغدغه‌ای می‌توانید در بینابین انجمن بسازید؟" value={formData.topics} onChange={(v) => updateField("topics", v)} required />
      <Choice label="انجمنی که می‌خواهید بسازید به چه صورت برگزار می‌شود؟" options={FORMATS} value={formData.club_format} onChange={(v) => updateField("club_format", v)} />
      <LongAnswer label="چرا فکر می‌کنید این موضوع ظرفیت شکل دادن به یک انجمن را دارد؟" value={formData.topic_capacity} onChange={(v) => updateField("topic_capacity", v)} />
    </div>
  );
}

// «ارسال درخواست» stays disabled while a resume is still uploading.
export const experienceValid = (d) => !d.resume_uploading;

export function TwoExperience({ formData, updateField }) {
  return (
    <div className="py-6">
      <h2 className="text-[20px] font-bold text-[#0A0A0A] mb-6">تجربه‌ها</h2>
      <LongAnswer label="آیا تا به حال تجربه راهبری یک جمع را داشته‌اید؟ اگر بله کمی از آن برایمان بنویسید." value={formData.leading_experience} onChange={(v) => updateField("leading_experience", v)} />
      <LongAnswer label="آیا در این باره دوره‌ای شرکت کرده‌اید؟ اگر بله، چه دوره‌ای و در کجا؟" value={formData.courses} onChange={(v) => updateField("courses", v)} />
      <FormField label="اگر دوست دارید، می‌توانید فایل رزومه خود را بارگذاری کنید یا لینک آن را در قسمت زیر قرار دهید تا بررسی کنیم." type="url" value={formData.resume} onChange={(v) => updateField("resume", v)} placeholder="https://..." />
      <ResumeUpload formData={formData} updateField={updateField} />
    </div>
  );
}
