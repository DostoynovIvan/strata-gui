// --- API Response Types ---
export interface StrataStatus {
  success: boolean;
  output: string;
  error: string;
  loaded?: boolean;
  maxContext?: number;
  images?: boolean;
  engineVersion?: string;
}

export interface MonitorData {
  vramUsed?: number;
  vramTotal?: number;
  ramUsed?: number;
  ramTotal?: number;
  decodeTokPerSec?: number;
  prefillTokPerSec?: number;
  expertCoverage?: number; // 0-100
  expertSlotsUsed?: number;
  expertSlotsTotal?: number;
  requestsQueued?: number;
  requestsActive?: number;
  uptime?: number; // seconds
  promptReuse?: number; // 0-100
  draftAcceptRate?: number; // 0-100
  specTokens?: number;
  temperature?: number;
  contextUsed?: number;
  contextMax?: number;
  [key: string]: any;
}

export interface PresetInfo {
  name: string;
  model?: string;
  context?: string;
  kv?: string;
  vision?: string;
  drafting?: string;
  parallel?: number;
  mtp?: string;
  vramReserve?: number;
  access?: string;
  port?: number;
  savePreset?: string;
  [key: string]: any;
}

export interface ModelInfo {
  id: string;
  family?: string;
  size?: string;
  ramVram?: string;
  path?: string;
  custom?: boolean;
}

export interface EngineInfo {
  version: string;
  backend: string;
  inUse: boolean;
  newest: boolean;
}

// --- Launch Options (mirrors src-tauri/src/lib.rs LaunchOptions; only current CLI flags) ---
export interface LaunchOptions {
  preset?: string;
  family?: string;
  model?: string;
  model_path?: string;
  custom_label?: string;
  data_dir?: string;
  context?: string;
  kv?: string;
  vision?: 'off' | 'on' | 'gpu' | 'cpu';
  parallel?: number;
  mtp?: 'on' | 'off';
  drafting?: 'auto' | 'mtp' | 'dflash2' | 'off';
  gpu?: string;
  gpu_roles?: string;
  tune?: 'quick' | 'thorough' | 'skip';
  tune_allow_small?: boolean;
  retune?: boolean;
  vram_reserve_mib?: number;
  pool_cores?: string;
  access?: 'local' | 'lan' | 'cloudflare' | 'tailscale';
  port?: number;
  api_key?: string;
  new_key?: boolean;
  no_api_key?: boolean;
  save_preset?: string;
  open?: boolean;
  plan?: boolean;
  restart?: boolean;
  no_tui?: boolean;
  yes?: boolean;
  custom_sets?: string[];
  [key: string]: any;
}

// --- GPU Topology ---
export interface TopoInfo {
  gpus: {
    id: number;
    name: string;
    vramTotal: number;
    vramFree: number;
    pcieGen: number;
    pcieWidth: number;
  }[];
  links: {
    from: number;
    to: number;
    type: string;
    bandwidth: number;
    latency: number;
  }[];
}
