import React, { useState } from 'react';
import { ChevronDown, ChevronUp, HelpCircle } from 'lucide-react';

interface ToolGuideBarProps {
  title: string;
  summary: string;
  steps: string[];
  outputs: string[];
  defaultOpen?: boolean;
}

export const ToolGuideBar: React.FC<ToolGuideBarProps> = ({
  title,
  summary,
  steps,
  outputs,
  defaultOpen = false,
}) => {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <section className="rounded-lg border border-white/10 bg-[#14171c]">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors hover:bg-white/[0.03]"
      >
        <span className="flex min-w-0 items-center gap-2 text-xs text-[#d4d8dd]">
          <HelpCircle className="h-3.5 w-3.5 shrink-0 text-[#e5484d]" aria-hidden="true" />
          <span className="font-semibold text-[#f4f5f7] whitespace-nowrap">Panduan: {title}</span>
          <span className="hidden text-[#787f85] sm:inline" aria-hidden="true">·</span>
          <span className="hidden truncate text-[#9ba1a6] sm:inline">{summary}</span>
        </span>
        <span className="flex shrink-0 items-center gap-1 text-[11px] text-[#9ba1a6] whitespace-nowrap">
          <span>{open ? 'Tutup' : 'Cara Pakai'}</span>
          {open ? <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" /> : <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />}
        </span>
      </button>

      {open && (
        <div className="grid gap-4 border-t border-white/8 px-4 py-3.5 text-xs md:grid-cols-[minmax(0,1fr)_240px]">
          <div>
            <p className="font-medium text-[#9ba1a6]">Langkah Mudah</p>
            <ol className="mt-1.5 space-y-1 text-[#d4d8dd]">
              {steps.map((step, i) => (
                <li key={i} className="leading-relaxed">
                  <span className="mr-1.5 font-mono text-[#e5484d] tabular-nums">{i + 1}.</span>
                  {step}
                </li>
              ))}
            </ol>
          </div>
          <div className="border-t border-white/8 pt-3 md:border-l md:border-t-0 md:pl-4 md:pt-0">
            <p className="font-medium text-[#9ba1a6]">Hasil Siap Unduh</p>
            <p className="mt-1.5 leading-relaxed text-[#f4f5f7]">
              {outputs.join(' · ')}
            </p>
            <p className="mt-2 text-[11px] text-[#787f85]">
              Semua perubahan tersimpan otomatis di perangkat ini.
            </p>
          </div>
        </div>
      )}
    </section>
  );
};
