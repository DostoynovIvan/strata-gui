import { ReactNode } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';

/** Panel with neon border + shadow. */
export function Panel({ children, className = '', accent = false }: { children: ReactNode; className?: string; accent?: boolean }) {
  return <div className={`npanel ${accent ? 'npanel-accent' : ''} ${className}`}>{children}</div>;
}

/** Section = panel with glowing title. */
export function Section({ title, icon, children, className = '' }: { title: string; icon?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <Panel className={`p-4 space-y-4 ${className}`}>
      <h2 className="ntitle flex items-center gap-2">
        {icon}
        {title}
      </h2>
      {children}
    </Panel>
  );
}

/** Field with label, optional description under the input. */
export function Field({ label, desc, children }: { label: string; desc?: string; children: ReactNode }) {
  return (
    <div>
      <label className="nlabel">{label}</label>
      {children}
      {desc && <div className="ndesc">{desc}</div>}
    </div>
  );
}

/** Expandable section. Chevron sits in an inset 28x28 box — never crosses the rounded corners. */
export function Expandable({ title, desc, open, onToggle, children }: { title: string; desc?: string; open: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <Panel className="overflow-hidden">
      <button
        onClick={onToggle}
        className="expand-head group"
        aria-expanded={open}
      >
        <span className="min-w-0">
          <span className="block text-sm font-semibold text-gray-200 group-hover:text-white transition-colors">{title}</span>
          {desc && <span className="block text-[11px] text-gray-500 mt-0.5">{desc}</span>}
        </span>
        <span className="chev">
          {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </span>
      </button>
      {open && <div className="px-4 pb-4 pt-1">{children}</div>}
    </Panel>
  );
}

/** Neon toggle switch. */
export function Switch({ checked, onChange, label, desc }: { checked: boolean; onChange: (v: boolean) => void; label: string; desc?: string }) {
  return (
    <div className="flex items-start gap-3">
      <button
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`nswitch ${checked ? 'on' : ''}`}
      >
        <span className="nswitch-knob" />
      </button>
      <div className="min-w-0">
        <div className="text-xs text-gray-300">{label}</div>
        {desc && <div className="ndesc !mt-1">{desc}</div>}
      </div>
    </div>
  );
}

/** Output console box. */
export function OutputBox({ text, error = false, className = '' }: { text: string; error?: boolean; className?: string }) {
  return (
    <div
      className={`rounded-lg p-4 border text-xs font-mono whitespace-pre-wrap max-h-56 overflow-auto ${
        error
          ? 'bg-red-950/25 border-red-900/60 text-red-300 shadow-[0_0_18px_rgba(239,68,68,0.12)]'
          : 'bg-[#050a14]/80 border-strata-border text-gray-300 shadow-[inset_0_2px_8px_rgba(0,0,0,0.4)]'
      } ${className}`}
    >
      {text}
    </div>
  );
}

/** Small status chip. */
export function Chip({ color, children }: { color: 'green' | 'blue' | 'amber' | 'red' | 'gray'; children: ReactNode }) {
  return <span className={`chip chip-${color}`}>{children}</span>;
}

/** Stat card for dashboards: icon, label, big value, unit, neon top line. */
export function StatCard({ icon, label, value, unit, colorVar }: { icon: ReactNode; label: string; value: string; unit?: string; colorVar: string }) {
  return (
    <div className="npanel nstat p-4" style={{ ['--stat-color' as any]: colorVar }}>
      <div className="flex items-center gap-2 mb-1.5">
        <span style={{ color: colorVar }}>{icon}</span>
        <span className="text-[11px] uppercase tracking-wider text-gray-500">{label}</span>
      </div>
      <div className="flex items-baseline gap-1.5">
        <span className="text-2xl font-bold" style={{ color: colorVar, textShadow: `0 0 16px ${colorVar}55` }}>
          {value}
        </span>
        {unit && <span className="text-xs text-gray-500">{unit}</span>}
      </div>
    </div>
  );
}

/** Horizontal gauge (VRAM / RAM / context). */
export function Gauge({ icon, label, used, total, color, unit = 'GB' }: { icon: ReactNode; label: string; used: string; total: string; color: string; unit?: string }) {
  const pct = used !== '—' && total !== '—' ? Math.min(Math.round((parseFloat(used) / parseFloat(total)) * 100), 100) : 0;
  const barColor = pct > 90 ? '#ef4444' : color;
  return (
    <div className="npanel nstat p-4" style={{ ['--stat-color' as any]: color }}>
      <div className="flex items-center justify-between mb-2.5">
        <div className="flex items-center gap-2">
          <span style={{ color }}>{icon}</span>
          <span className="text-sm text-gray-300 font-medium">{label}</span>
        </div>
        <span className="text-xs text-gray-400 font-mono">{used} / {total} {unit}</span>
      </div>
      <div className="w-full bg-[#050a14] rounded-full h-2.5 border border-white/5 shadow-[inset_0_1px_3px_rgba(0,0,0,0.5)]">
        <div
          className="h-2.5 rounded-full transition-all duration-500"
          style={{ width: `${pct}%`, background: `linear-gradient(90deg, ${barColor}aa, ${barColor})`, boxShadow: `0 0 10px ${barColor}66` }}
        />
      </div>
      <div className="text-right text-[10px] text-gray-500 mt-1 font-mono">{pct}%</div>
    </div>
  );
}
