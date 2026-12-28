import { Info } from 'lucide-react';

export function RulesTicker({ text }) {
  return (
    <section className="rounded-xl bg-black text-white border border-zinc-800 overflow-hidden flex items-center">
      <div className="bg-zinc-900 border-r border-zinc-800 px-2.5 sm:px-3.5 py-2 flex items-center gap-1.5 text-xs font-semibold text-amber-400 shrink-0 z-10">
        <Info className="w-3.5 h-3.5" />
        <span>
          กติกา<span className="hidden sm:inline">การร่วมสนุก</span>
        </span>
      </div>
      <div className="flex-1 overflow-hidden py-2">
        <div className="animate-marquee text-xs sm:text-sm font-medium text-white whitespace-nowrap">
          <span className="px-4">{text}</span>
          <span className="px-4" aria-hidden="true">
            {text}
          </span>
        </div>
      </div>
    </section>
  );
}
