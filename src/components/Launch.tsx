import { useState, useEffect } from 'react';
import { Play, Square, Save, RefreshCw, Loader2, Zap } from 'lucide-react';
import { launchStrata, stopStrata, getStatus, listPresets } from '../api';
import { useI18n } from '../i18n';
import { Panel, Section, Field, Expandable, Switch, OutputBox } from '../ui';

interface Props {
  onLaunched: () => void;
}

export default function Launch({ onLaunched }: Props) {
  const { t } = useI18n();
  const [isRunning, setIsRunning] = useState(false);
  const [isLaunching, setIsLaunching] = useState(false);
  const [output, setOutput] = useState('');
  const [error, setError] = useState('');
  const [presets, setPresets] = useState<string[]>([]);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [customSets, setCustomSets] = useState<string[]>([]);
  const [customSetInput, setCustomSetInput] = useState('');

  // Model
  const [preset, setPreset] = useState('');
  const [family, setFamily] = useState('qwen');
  const [model, setModel] = useState('');
  const [modelPath, setModelPath] = useState('');
  const [customLabel, setCustomLabel] = useState('');

  // Core
  const [context, setContext] = useState('128k');
  const [kv, setKv] = useState('int8');
  const [parallel, setParallel] = useState(1);
  const [spec, setSpec] = useState(8);

  // Speed & vision
  const [vision, setVision] = useState('gpu');
  const [mtp, setMtp] = useState('on');
  const [drafting, setDrafting] = useState('auto');

  // Access
  const [access, setAccess] = useState('lan');
  const [port, setPort] = useState(8080);
  const [apiKey, setApiKey] = useState('');
  const [noApiKey, setNoApiKey] = useState(false);
  const [newKey, setNewKey] = useState(false);

  // Tuning
  const [tune, setTune] = useState('skip');
  const [retune, setRetune] = useState(false);
  const [tuneAllowSmall, setTuneAllowSmall] = useState(false);

  // Save
  const [savePreset, setSavePreset] = useState('');

  // Advanced
  const [gpu, setGpu] = useState('');
  const [gpuRoles, setGpuRoles] = useState('');
  const [poolCores, setPoolCores] = useState('');
  const [dataDir, setDataDir] = useState('');
  const [vramReserve, setVramReserve] = useState(700);
  const [openPage, setOpenPage] = useState(false);
  const [plan, setPlan] = useState(false);
  const [restart, setRestart] = useState(false);

  useEffect(() => {
    checkStatus();
    loadPresets();
    // Pre-fill from saved defaults
    const s = localStorage.getItem('strata-gui-settings');
    if (s) {
      try {
        const cfg = JSON.parse(s);
        if (cfg.defaultContext) setContext(cfg.defaultContext);
        if (cfg.defaultKv) setKv(cfg.defaultKv);
        if (cfg.defaultVision) setVision(cfg.defaultVision);
        if (cfg.defaultDrafting) setDrafting(cfg.defaultDrafting);
        if (cfg.defaultMtp) setMtp(cfg.defaultMtp);
        if (cfg.defaultParallel) setParallel(cfg.defaultParallel);
        if (cfg.defaultVramReserve) setVramReserve(cfg.defaultVramReserve);
        if (cfg.defaultSpec) setSpec(cfg.defaultSpec);
      } catch { /* ignore */ }
    }
  }, []);

  const checkStatus = async () => {
    try {
      const res = await getStatus();
      setIsRunning(res.success && (res.stdout.includes('ready') || res.stdout.includes('running')));
    } catch {
      setIsRunning(false);
    }
  };

  const loadPresets = async () => {
    try {
      const res = await listPresets();
      if (res.success) {
        const lines = res.stdout.trim().split('\n').filter(Boolean).map((l: string) => l.trim());
        setPresets(lines);
      }
    } catch { /* ignore */ }
  };

  const addCustomSet = () => {
    const v = customSetInput.trim();
    if (!v) return;
    setCustomSets(prev => [...prev.filter(s => s !== v), v]);
    setCustomSetInput('');
  };

  const handleLaunch = async (saveOverride?: string) => {
    setIsLaunching(true);
    setOutput('');
    setError('');
    try {
      const sets = [...customSets];
      if (spec > 0) sets.push(`spec=${spec}`);
      const presetName = saveOverride ?? (savePreset || undefined);

      const opts: Record<string, any> = {
        preset: preset || undefined,
        family: family || undefined,
        model: model || undefined,
        model_path: modelPath || undefined,
        custom_label: customLabel || undefined,
        context,
        kv,
        parallel,
        vision,
        mtp,
        drafting,
        access,
        port,
        tune,
        retune: retune || undefined,
        tune_allow_small: tuneAllowSmall || undefined,
        api_key: noApiKey ? undefined : apiKey || undefined,
        new_key: newKey || undefined,
        no_api_key: noApiKey || undefined,
        save_preset: presetName,
        gpu: gpu || undefined,
        gpu_roles: gpuRoles || undefined,
        pool_cores: poolCores || undefined,
        data_dir: dataDir || undefined,
        vram_reserve_mib: vramReserve > 0 ? vramReserve : undefined,
        open: openPage || undefined,
        plan: plan || undefined,
        restart: restart || undefined,
        no_tui: true,
        yes: true,
        custom_sets: sets.length ? sets : undefined,
      };
      const res = await launchStrata(opts);
      if (res.success) {
        setOutput(res.stdout);
        setIsRunning(true);
        onLaunched();
      } else {
        setError(res.stderr || res.stdout || t('launch.launchFailed'));
      }
    } catch (e: any) {
      setError(String(e));
    }
    setIsLaunching(false);
  };

  const handleStop = async () => {
    try {
      const res = await stopStrata();
      setOutput(res.stdout || t('launch.stopped'));
      setIsRunning(false);
    } catch (e: any) {
      setError(String(e));
    }
  };

  return (
    <div className="p-6 space-y-5 animate-slide-in">
      <div className="flex items-center justify-between">
        <h1 className="page-title">{t('launch.title')}</h1>
        <div className="flex items-center gap-3">
          {isRunning && (
            <span className="flex items-center gap-1.5 text-emerald-300 text-sm">
              <span className="status-dot online" />{t('app.running')}
            </span>
          )}
          {isRunning ? (
            <div className="flex gap-2">
              <button onClick={handleStop} className="btn btn-danger">
                <Square size={13} />{t('common.stop')}
              </button>
              <button onClick={() => { handleStop(); setTimeout(handleLaunch, 2000); }} className="btn btn-ghost">
                <RefreshCw size={13} />{t('common.restart')}
              </button>
            </div>
          ) : (
            <>
              <button
                onClick={() => handleLaunch(savePreset || `Preset ${presets.length + 1}`)}
                disabled={isLaunching}
                className="btn btn-ghost"
                title={t('launch.savePresetBtn.desc')}
              >
                <Save size={13} />{t('launch.savePresetBtn')}
              </button>
              <button onClick={() => handleLaunch()} disabled={isLaunching} className="btn btn-primary px-6">
                {isLaunching ? <><Loader2 size={13} className="animate-spin" />{t('launch.starting')}</> : <><Play size={13} />{t('common.start')}</>}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Quick Start */}
      {presets.length > 0 && (
        <Panel accent className="p-4">
          <Field label={t('launch.quickStart')} desc={t('launch.quickStart.desc')}>
            <select value={preset} onChange={e => setPreset(e.target.value)} className="ninput">
              <option value="">{t('launch.selectPreset')}</option>
              {presets.map(p => <option key={p} value={p}>{p}</option>)}
            </select>
          </Field>
        </Panel>
      )}

      {/* Model */}
      <Section title={t('launch.sec.model')}>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field label={t('launch.family')} desc={t('launch.family.desc')}>
            <select value={family} onChange={e => setFamily(e.target.value)} className="ninput">
              <option value="qwen">qwen</option>
              <option value="swift">swift</option>
              <option value="coder">coder</option>
            </select>
          </Field>
          <Field label={t('launch.model')} desc={t('launch.model.desc')}>
            <input type="text" value={model} onChange={e => setModel(e.target.value)} placeholder="iq3_s, q2_0..." className="ninput" />
          </Field>
          <Field label={t('launch.modelPath')} desc={t('launch.modelPath.desc')}>
            <input type="text" value={modelPath} onChange={e => setModelPath(e.target.value)} placeholder="F:\qwen38-flashnext" className="ninput font-mono text-xs" />
          </Field>
          <Field label={t('launch.customLabel')} desc={t('launch.customLabel.desc')}>
            <input type="text" value={customLabel} onChange={e => setCustomLabel(e.target.value)} placeholder="my-turbo" className="ninput" />
          </Field>
        </div>
      </Section>

      {/* Core */}
      <Section title={t('launch.sec.core')}>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Field label={t('launch.context')} desc={t('launch.context.desc')}>
            <select value={context} onChange={e => setContext(e.target.value)} className="ninput">
              <option value="32k">32K</option>
              <option value="64k">64K</option>
              <option value="128k">128K</option>
              <option value="256k">256K</option>
              <option value="512k">512K</option>
            </select>
          </Field>
          <Field label={t('launch.kv')} desc={t('launch.kv.desc')}>
            <select value={kv} onChange={e => setKv(e.target.value)} className="ninput">
              <option value="int8">int8</option>
              <option value="q4_0">q4_0</option>
              <option value="k8v4">k8v4</option>
              <option value="fp16">fp16</option>
              <option value="fp8">fp8</option>
              <option value="fp32">fp32</option>
            </select>
          </Field>
          <Field label={t('launch.parallel')} desc={t('launch.parallel.desc')}>
            <input type="number" min={1} max={64} value={parallel} onChange={e => setParallel(Math.min(64, Math.max(1, +e.target.value || 1)))} className="ninput" />
          </Field>
          <Field label={t('launch.spec')} desc={t('launch.spec.desc')}>
            <input type="number" min={0} value={spec} onChange={e => setSpec(Math.max(0, +e.target.value || 0))} className="ninput" />
          </Field>
        </div>
      </Section>

      {/* Vision & Speed */}
      <Section title={t('launch.sec.speed')} icon={<Zap size={12} />}>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          <Field label={t('launch.vision')} desc={t('launch.vision.desc')}>
            <select value={vision} onChange={e => setVision(e.target.value)} className="ninput">
              <option value="gpu">GPU</option>
              <option value="on">{t('common.auto')}</option>
              <option value="cpu">CPU</option>
              <option value="off">{t('common.off')}</option>
            </select>
          </Field>
          <Field label={t('launch.mtp')} desc={t('launch.mtp.desc')}>
            <select value={mtp} onChange={e => setMtp(e.target.value)} className="ninput">
              <option value="on">{t('common.on')}</option>
              <option value="off">{t('common.off')}</option>
            </select>
          </Field>
          <Field label={t('launch.drafting')} desc={t('launch.drafting.desc')}>
            <select value={drafting} onChange={e => setDrafting(e.target.value)} className="ninput">
              <option value="auto">{t('common.auto')}</option>
              <option value="mtp">MTP</option>
              <option value="dflash2">DFlash2</option>
              <option value="off">{t('common.off')}</option>
            </select>
          </Field>
        </div>
      </Section>

      {/* Access */}
      <Section title={t('launch.sec.access')}>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Field label={t('launch.access')} desc={t('launch.access.desc')}>
            <select value={access} onChange={e => setAccess(e.target.value)} className="ninput">
              <option value="local">{t('launch.access.local')}</option>
              <option value="lan">{t('launch.access.lan')}</option>
              <option value="cloudflare">{t('launch.access.cloudflare')}</option>
              <option value="tailscale">{t('launch.access.tailscale')}</option>
            </select>
          </Field>
          <Field label={t('launch.port')} desc={t('launch.port.desc')}>
            <input type="number" min={1} max={65535} value={port} onChange={e => setPort(+e.target.value || 8080)} className="ninput" />
          </Field>
          <Field label={t('launch.apiKey')} desc={t('launch.apiKey.desc')}>
            <input type="text" value={apiKey} onChange={e => setApiKey(e.target.value)} placeholder="sk-strata-..." className="ninput font-mono text-xs" disabled={noApiKey} />
          </Field>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <Switch checked={noApiKey} onChange={setNoApiKey} label={t('launch.noApiKey')} desc={t('launch.noApiKey.desc')} />
          <Switch checked={newKey} onChange={setNewKey} label={t('launch.newKey')} desc={t('launch.newKey.desc')} />
        </div>
      </Section>

      {/* Tuning */}
      <Section title={t('launch.sec.tuning')}>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Field label={t('launch.tune')} desc={t('launch.tune.desc')}>
            <select value={tune} onChange={e => setTune(e.target.value)} className="ninput">
              <option value="skip">{t('launch.tune.skip')}</option>
              <option value="quick">{t('launch.tune.quick')}</option>
              <option value="thorough">{t('launch.tune.thorough')}</option>
            </select>
          </Field>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <Switch checked={retune} onChange={setRetune} label={t('launch.retune')} desc={t('launch.retune.desc')} />
          <Switch checked={tuneAllowSmall} onChange={setTuneAllowSmall} label={t('launch.tuneAllowSmall')} desc={t('launch.tuneAllowSmall.desc')} />
        </div>
      </Section>

      {/* Save preset */}
      <Section title={t('launch.sec.save')} icon={<Save size={12} />}>
        <div className="flex gap-2">
          <Field label={t('launch.savePreset')} desc={t('launch.savePreset.desc')}>
            <input type="text" value={savePreset} onChange={e => setSavePreset(e.target.value)} placeholder="Office" className="ninput flex-1" />
          </Field>
          <button onClick={() => setSavePreset(`Preset ${presets.length + 1}`)} className="btn btn-ghost text-xs self-end mb-5">
            {t('common.auto')}
          </button>
        </div>
      </Section>

      {/* Advanced */}
      <Expandable title={t('launch.advanced')} desc={t('launch.advanced.desc')} open={showAdvanced} onToggle={() => setShowAdvanced(!showAdvanced)}>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Field label={t('launch.gpu')} desc={t('launch.gpu.desc')}>
              <input type="text" value={gpu} onChange={e => setGpu(e.target.value)} placeholder="0" className="ninput font-mono text-xs" />
            </Field>
            <Field label={t('launch.gpuRoles')} desc={t('launch.gpuRoles.desc')}>
              <input type="text" value={gpuRoles} onChange={e => setGpuRoles(e.target.value)} placeholder="1=main,0=helper" className="ninput font-mono text-xs" />
            </Field>
            <Field label={t('launch.poolCores')} desc={t('launch.poolCores.desc')}>
              <input type="text" value={poolCores} onChange={e => setPoolCores(e.target.value)} placeholder="2-14:2" className="ninput font-mono text-xs" />
            </Field>
            <Field label={t('launch.dataDir')} desc={t('launch.dataDir.desc')}>
              <input type="text" value={dataDir} onChange={e => setDataDir(e.target.value)} placeholder="D:\strata-models" className="ninput font-mono text-xs" />
            </Field>
            <Field label={t('launch.vramReserve')} desc={t('launch.vramReserve.desc')}>
              <input type="number" min={0} value={vramReserve} onChange={e => setVramReserve(+e.target.value || 0)} className="ninput" />
            </Field>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <Switch checked={openPage} onChange={setOpenPage} label={t('launch.open')} desc={t('launch.open.desc')} />
            <Switch checked={plan} onChange={setPlan} label={t('launch.plan')} desc={t('launch.plan.desc')} />
            <Switch checked={restart} onChange={setRestart} label={t('launch.restartFlag')} desc={t('launch.restartFlag.desc')} />
          </div>

          <div>
            <Field label={t('launch.customSets')} desc={t('launch.customSets.desc')}>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={customSetInput}
                  onChange={e => setCustomSetInput(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && addCustomSet()}
                  placeholder="KEY=VALUE"
                  className="ninput flex-1 font-mono text-xs"
                />
                <button onClick={addCustomSet} className="btn btn-ghost text-xs">{t('launch.add')}</button>
              </div>
            </Field>
            {customSets.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {customSets.map((s, i) => (
                  <button
                    key={`${s}-${i}`}
                    onClick={() => setCustomSets(customSets.filter((_, j) => j !== i))}
                    className="chip chip-gray hover:!border-red-500/60 hover:!text-red-300 transition-colors font-mono"
                    title="×"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
            <div className="text-[11px] text-gray-500 mt-2 space-x-2">
              <span>{t('launch.commonSets')}</span>
              <code className="kv">prefill=65536</code>
              <code className="kv">STRATA_PIN_BY_NEED=1</code>
              <code className="kv">STRATA_PREFILL_CPU_SHARE=0</code>
            </div>
          </div>
        </div>
      </Expandable>

      {/* Output */}
      {(output || error) && <OutputBox text={error || output} error={!!error} />}
    </div>
  );
}
