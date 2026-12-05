import React from "react";

// One reading page of the call: optional title, paragraphs, and an optional
// small footer (e.g. date/place), and an optional link shown under the text.
export default function StepText({ title, paragraphs = [], footer = [], link }) {
  return (
    <div className="min-h-[62vh] flex flex-col justify-center py-6">
      {title && <h2 className="text-[26px] font-bold leading-[1.4] text-[#0A0A0A] mb-6">{title}</h2>}
      <div className="space-y-5 text-[16px] leading-[1.8] text-[#3A3A3A]">
        {paragraphs.map((p) => <p key={p}>{p}</p>)}
      </div>
      {link && (
        <a
          href={link.href}
          target="_blank"
          rel="noreferrer"
          className="mt-4 self-start inline-flex items-center gap-1.5 text-[16px] text-[#0A0A0A] underline underline-offset-4"
        >
          {link.label}
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7" /><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7" /></svg>
        </a>
      )}
      {footer.length > 0 && (
        <div className="mt-10 pt-4 divider-rule space-y-1">
          {footer.map((f) => <p key={f} className="text-[12px] text-[#8C8C8C]">{f}</p>)}
        </div>
      )}
    </div>
  );
}
