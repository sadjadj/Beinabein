import React from "react";

const DEFAULT_PARAGRAPHS = [
  "برای شرکت در دورهمی لطفا فرم پیش رو را پر کنید. در این فرم قرار است کمی بیشتر با شما آشنا شویم.",
  "در صورت فراهم بودن امکان حضور شما، از طریق تلگرام خبرتان می‌کنیم.",
];

export default function StepCTA({ isDark, paragraphs = DEFAULT_PARAGRAPHS }) {
  const ink = isDark ? "text-[#F4F4F4]" : "text-[#0A0A0A]";
  const sub = isDark ? "text-[#9A9A9A]" : "text-[#3A3A3A]";
  const rule = isDark ? "border-[#2A2A2A]" : "border-[#D1D1D1]";
  return (
    <div className="flex flex-col justify-center min-h-[62vh] py-6">
      <h2 className={`text-[26px] font-bold leading-[1.4] ${ink} mb-6`}>
        اگر جمع‌ساز هستید…
      </h2>
      <div className={`divider-rule ${rule} mb-6`} />
      <div className={`space-y-4 text-[16px] leading-[1.8] ${sub}`}>
        {paragraphs.map((p) => <p key={p}>{p}</p>)}
      </div>
    </div>
  );
}