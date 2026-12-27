import { invoke } from '@tauri-apps/api/core';
import type { EventCallback } from '@tauri-apps/api/event';
import { listen } from '@tauri-apps/api/event';

// --- Invoke wrappers ---

export async function getHealth(port?: number) {
  return invoke<any>('get_health', { port });
}

export async function launchStrata(opts: Record<string, any>) {
  return invoke<any>('launch_strata', { options: opts });
}

export async function stopStrata(preset?: string) {
  return invoke<any>('stop_strata', { preset });
}

export async function getStatus() {
  return invoke<any>('get_status');
}

export async function listPresets() {
  return invoke<any>('list_presets');
}

export async function listModels() {
  return invoke<any>('list_models');
}

export async function listEngines() {
  return invoke<any>('list_engines');
}

export async function getMonitor() {
  return invoke<any>('get_monitor');
}

export async function getLogs(lines?: number, source?: string) {
  return invoke<any>('get_logs', { lines, source });
}

export async function benchRun(profile?: string) {
  return invoke<any>('bench_run', { profile });
}

export async function benchReport() {
  return invoke<any>('bench_report');
}

export async function presetShow(name: string) {
  return invoke<any>('preset_show', { name });
}

export async function presetRename(oldName: string, newName: string) {
  return invoke<any>('preset_rename', { oldName, newName });
}

export async function presetDelete(name: string) {
  return invoke<any>('preset_delete', { name });
}

export async function presetExport(name: string) {
  return invoke<any>('preset_export', { name });
}

export async function presetApply(name: string) {
  return invoke<any>('preset_apply', { name });
}

export async function presetRecheck(name: string) {
  return invoke<any>('preset_recheck', { name });
}

export async function getTopo() {
  return invoke<any>('get_topo');
}

export async function getDoctor(live = false) {
  return invoke<any>('get_doctor', { live });
}

export async function checkUpdate() {
  return invoke<any>('check_update');
}

export async function engineUse(version: string) {
  return invoke<any>('engine_use', { version });
}

export async function engineRollback() {
  return invoke<any>('engine_rollback');
}

export async function engineRemove(version: string) {
  return invoke<any>('engine_remove', { version });
}

export async function getStrataPath() {
  return invoke<string>('get_strata_path');
}

export async function findStrataCandidates() {
  return invoke<string[]>('find_strata_candidates');
}

export async function setStrataPath(path: string) {
  return invoke<string>('set_strata_path', { path });
}

export async function getConfig() {
  return invoke<any>('get_config');
}

export async function setConfig(key: string, value: string) {
  return invoke<string>('set_config', { key, value });
}

export async function startMonitor() {
  return invoke<string>('start_monitor');
}

export async function stopMonitor() {
  return invoke<string>('stop_monitor');
}

export async function installStrata() {
  return invoke<string>('install_strata');
}

// --- Monitor event listener ---

export async function onMonitorUpdate(callback: (data: any) => void) {
  const unlisten = await listen<any>('monitor-update', (event) => {
    callback(event.payload);
  });
  return unlisten;
}
