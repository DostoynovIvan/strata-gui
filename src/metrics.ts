/** Flexible resolution of metric names from the server /metrics endpoint. */

export function pick(d: any, keys: readonly string[]): number | null {
  if (!d) return null;
  for (const k of keys) {
    const v = d[k];
    if (v != null && v !== '' && !Number.isNaN(Number(v))) return Number(v);
  }
  return null;
}

export const KEYS = {
  decode: ['strata_decode_tok_per_sec', 'decode_tok_per_sec', 'decode_tps', 'strata_tokens_per_second', 'tokens_per_second'],
  experts: ['strata_expert_coverage_pct', 'expert_coverage', 'strata_expert_coverage', 'expert_coverage_pct'],
  reuse: ['strata_prompt_reuse_pct', 'prompt_reuse_pct', 'prompt_reuse'],
  draft: ['strata_draft_accept_rate_pct', 'draft_accept_rate', 'draft_accept_pct'],
  vramUsed: ['strata_vram_used_mib', 'vram_used_mib', 'strata_vram_used_mb', 'gpu_memory_used_mib'],
  vramTotal: ['strata_vram_total_mib', 'vram_total_mib', 'strata_vram_total_mb', 'gpu_memory_total_mib'],
  ramUsed: ['strata_ram_used_mib', 'ram_used_mib'],
  ramTotal: ['strata_ram_total_mib', 'ram_total_mib'],
  contextUsed: ['strata_context_used', 'context_used', 'strata_context_used_tokens'],
  contextMax: ['strata_context_max', 'context_max', 'strata_context_max_tokens'],
  uptime: ['strata_uptime_sec', 'uptime_sec', 'strata_process_uptime_seconds', 'process_uptime_seconds'],
} as const;

export function fmtTps(v: number | null): string {
  return v == null ? '—' : v.toFixed(1);
}

export function fmtPct(v: number | null): string {
  return v == null ? '—' : v.toFixed(1);
}

export function fmtMiB(v: number | null): string {
  return v == null ? '—' : (v / 1024).toFixed(1);
}

export function fmtTime(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  return `${h}h ${m}m`;
}
