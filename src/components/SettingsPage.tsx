import { useState, useEffect } from 'react';
import { Save, Eye, Key, AlertTriangle, Download, CheckCircle, Loader2, Settings as SettingsIcon, Globe, Languages, Search } from 'lucide-react';
import { getStrataPath, setStrataPath, installStrata, findStrataCandidates } from '../api';
import { useI18n, Lang } from '../i18n';
import { Panel, Section, Field, OutputBox } from '../ui';

export default function SettingsPage() {
  const { t, lang, setLang } = useI18n();
  const [strataPath, setStrataPath] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [port, setPort] = useState(8080);
  const [showApiKey, setShowApiKey] = useState(false);
  const [saved, setSaved] = useState(false);
  const [output, setOutput] = useState('');
  const [outputErr, setOutputErr] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [installResult, setInstallResult] = useState('');
  const [strataFound, setStrataFound] = useState(true);
  const [candidates, setCandidates] = useState<string[]>([]);
  const [searching, setSearching] = useState(false);

  const [defaultContext, setDefaultContext] = useState('128k');
  const [defaultKv, setDefaultKv] = useState('int8');
  const [defaultVision, setDefaultVision] = useState('gpu');
  const [defaultDrafting, setDefaultDrafting] = useState('auto');
  const [defaultMtp, setDefaultMtp] = useState('on');
  const [defaultSpec, setDefaultSpec] = useState(8);
  const [defaultParallel, setDefaultParallel] = useState(1);
  const [defaultVramReserve, setDefaultVramReserve] = useState(700);

  useEffect(() => {
    getStrataPath().then(p => {
      setStrataPath(p);
      setStrataFound(p !== 'strata.exe' && p !== 'strata');
    }).catch(() => {});
    const s = localStorage.getItem('strata-gui-settings');
    if (s) {
      try {
        const cfg = JSON.parse(s);
        setApiKey(cfg.apiKey || '');
        setPort(cfg.port || 8080);
        setDefaultContext(cfg.defaultContext || '128k');
        setDefaultKv(cfg.defaultKv || 'int8');
        setDefaultVision(cfg.defaultVision || 'gpu');
        setDefaultDrafting(cfg.defaultDrafting || 'auto');
        setDefaultMtp(cfg.defaultMtp || 'on');
        setDefaultSpec(cfg.defaultSpec ?? 8);
        setDefaultParallel(cfg.defaultParallel || 1);
        setDefaultVramReserve(cfg.defaultVramReserve || 700);
      } catch { /* ignore */ }
    }
  }, []);

  const flash = (msg: string, err = false) => {
    setOutput(msg);
    setOutputErr(err);
    setTimeout(() => setOutput(''), 4000);
  };

  const handleSave = () => {
    const cfg = {
      apiKey, port, defaultContext, defaultKv, defaultVision,
      defaultDrafting, defaultMtp, defaultSpec,
      defaultParallel, defaultVramReserve,
    };
    localStorage.setItem('strata-gui-settings', JSON.stringify(cfg));
    setSaved(true);
    flash(t('common.saved'));
    setTimeout(() => setSaved(false), 2000);
  };

  const handleSearch = async () => {
    setSearching(true);
    try {
      const list = await findStrataCandidates();
      setCandidates(list);
      if (list.length > 0) {
        const current = (await getStrataPath()) || '';
        const best = list.find(p => p === current) || list[0];
        setStrataPath(best);
        flash(`${t('settings.foundCount')}: ${best}`);
      } else {
        flash(t('settings.noCandidates'), true);
      }
    } catch (e: any) {
      flash(String(e), true);
    }
    setSearching(false);
  };

  const handleSetPath = async () => {
    try {
      await setStrataPath(strataPath);
      flash(t('settings.pathUpdated'));
    } catch (e: any) {
      flash(String(e), true);
    }
  };

  const handleInstall = async () => {
    setInstalling(true);
    setInstallResult('');
    try {
      const result = await installStrata();
      if (result.startsWith('Strata already found')) {
        setInstallResult(result);
        setStrataFound(true);
      } else if (result.startsWith('Strata installed successfully')) {
        setInstallResult(result);
        setStrataFound(true);
        getStrataPath().then(p => {
          setStrataPath(p);
          setStrataFound(p !== 'strata.exe' && p !== 'strata');
        });
      } else {
        setInstallResult(result);
      }
    } catch (e: any) {
      setInstallResult(String(e));
    } finally {
      setInstalling(false);
    }
  };

  const installOk = installResult.startsWith('Strata already found') || installResult.startsWith('Strata installed successfully');

  return (
    <div className="p-6 space-y-5 animate-slide-in">
      <div className="flex items-center justify-between">
        <h1 className="page-title">{t('settings.title')}</h1>
        <button onClick={handleSave} className={`btn ${saved ? 'btn-success' : 'btn-primary'}`}>
          <Save size={14} />{saved ? t('common.saved') : t('common.save')}
        </button>
      </div>

      {output && <OutputBox text={output} error={outputErr} className="!max-h-24" />}

      {/* Language */}
      <Section title={t('settings.lang')} icon={<Languages size={12} />}>
        <Field label={t('settings.lang')} desc={t('settings.lang.desc')}>
          <select value={lang} onChange={e => setLang(e.target.value as Lang)} className="ninput">
            <option value="ru">Русский</option>
            <option value="en">English</option>
          </select>
        </Field>
      </Section>

      {/* Strata */}
      <Section title={t('settings.strata')} icon={<SettingsIcon size={12} />}>
        {!strataFound && (
          <div className="bg-blue-950/30 rounded-xl p-4 border border-blue-900/50 shadow-[0_0_20px_rgba(56,189,248,0.08)]">
            <p className="text-xs text-blue-300 mb-1">{t('settings.notFound')}</p>
            <p className="text-[11px] text-blue-400/70 mb-3">{t('settings.installHint')}</p>
            <button
              onClick={handleInstall}
              disabled={installing}
              className="btn btn-cyan"
            >
              {installing ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
              {installing ? t('settings.installing') : t('settings.install')}
            </button>
          </div>
        )}
        {installResult && (
          <div className={`rounded-lg p-3 border text-xs font-mono whitespace-pre-wrap ${installOk ? 'bg-green-950/30 border-green-900/50 text-green-300' : 'bg-red-950/30 border-red-900/50 text-red-300'}`}>
            {installOk && <CheckCircle size={12} className="inline mr-1.5" />}
            {installResult}
          </div>
        )}

        <Field label={t('settings.find')} desc={t('settings.find.desc')}>
          <div className="flex gap-2">
            <button onClick={handleSearch} disabled={searching} className="btn btn-cyan text-xs">
              {searching ? <Loader2 size={13} className="animate-spin" /> : <Search size={13} />}
              {t('settings.find')}
            </button>
            <button onClick={handleInstall} disabled={installing} className="btn btn-ghost text-xs">
              {installing ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />}
              {t('settings.install')}
            </button>
          </div>
        </Field>
        {candidates.length > 0 && (
          <div className="mt-2 space-y-1">
            {candidates.map((c, i) => (
              <button key={i} onClick={() => setStrataPath(c)} className="block w-full text-left px-3 py-1.5 rounded-lg text-[11px] font-mono text-gray-400 hover:text-cyan-300 hover:bg-cyan-500/5 border border-strata-border/60 transition-colors">
                {c}
              </button>
            ))}
          </div>
        )}

        <Field label={t('settings.cliPath')} desc={t('settings.cliPath.desc')}>
          <div className="flex gap-2">
            <input type="text" value={strataPath} onChange={e => setStrataPath(e.target.value)} placeholder="C:\Users\...\Strata\strata.exe" className="ninput flex-1 font-mono text-xs" />
            <button onClick={handleSetPath} className="btn btn-ghost text-xs">{t('common.apply')}</button>
          </div>
        </Field>
      </Section>

      {/* Server */}
      <Section title={t('settings.server')} icon={<Key size={12} />}>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field label={t('settings.apiKey')} desc={t('settings.apiKey.desc')}>
            <div className="relative">
              <input type={showApiKey ? 'text' : 'password'} value={apiKey} onChange={e => setApiKey(e.target.value)} placeholder="sk-strata-..." className="ninput pr-10 font-mono text-xs" />
              <button onClick={() => setShowApiKey(!showApiKey)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-cyan-300 transition-colors">
                <Eye size={14} />
              </button>
            </div>
          </Field>
          <Field label={t('settings.port')} desc={t('settings.port.desc')}>
            <input type="number" value={port} onChange={e => setPort(+e.target.value || 8080)} className="ninput" />
          </Field>
        </div>
      </Section>

      {/* Default launch settings */}
      <Section title={t('settings.defaults')} icon={<Globe size={12} />}>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Field label={t('launch.context')}>
            <select value={defaultContext} onChange={e => setDefaultContext(e.target.value)} className="ninput">
              <option value="32k">32K</option><option value="64k">64K</option><option value="128k">128K</option><option value="256k">256K</option><option value="512k">512K</option>
            </select>
          </Field>
          <Field label={t('launch.kv')}>
            <select value={defaultKv} onChange={e => setDefaultKv(e.target.value)} className="ninput">
              <option value="int8">int8</option><option value="q4_0">q4_0</option><option value="k8v4">k8v4</option><option value="fp16">fp16</option><option value="fp8">fp8</option><option value="fp32">fp32</option>
            </select>
          </Field>
          <Field label={t('launch.vision')}>
            <select value={defaultVision} onChange={e => setDefaultVision(e.target.value)} className="ninput">
              <option value="gpu">GPU</option><option value="on">{t('common.auto')}</option><option value="cpu">CPU</option><option value="off">{t('common.off')}</option>
            </select>
          </Field>
          <Field label={t('launch.drafting')}>
            <select value={defaultDrafting} onChange={e => setDefaultDrafting(e.target.value)} className="ninput">
              <option value="auto">{t('common.auto')}</option><option value="mtp">MTP</option><option value="dflash2">DFlash2</option><option value="off">{t('common.off')}</option>
            </select>
          </Field>
          <Field label={t('launch.mtp')}>
            <select value={defaultMtp} onChange={e => setDefaultMtp(e.target.value)} className="ninput">
              <option value="on">{t('common.on')}</option><option value="off">{t('common.off')}</option>
            </select>
          </Field>
          <Field label={t('launch.spec')}>
            <input type="number" min={0} value={defaultSpec} onChange={e => setDefaultSpec(Math.max(0, +e.target.value || 0))} className="ninput" />
          </Field>
          <Field label={t('launch.parallel')}>
            <input type="number" min={1} max={64} value={defaultParallel} onChange={e => setDefaultParallel(Math.min(64, Math.max(1, +e.target.value || 1)))} className="ninput" />
          </Field>
          <Field label={t('launch.vramReserve')}>
            <input type="number" min={0} value={defaultVramReserve} onChange={e => setDefaultVramReserve(+e.target.value || 0)} className="ninput" />
          </Field>
        </div>
      </Section>

      {/* Warning */}
      <Panel className="p-4 border-yellow-900/40">
        <div className="flex items-start gap-3">
          <AlertTriangle size={18} className="text-yellow-500 mt-0.5 flex-shrink-0 drop-shadow-[0_0_6px_rgba(245,158,11,0.5)]" />
          <div className="text-xs text-yellow-400/80 space-y-1">
            <p className="font-semibold text-yellow-400">{t('common.notes')}</p>
            <p>• {t('settings.notes.1')}</p>
            <p>• {t('settings.notes.2')}</p>
            <p>• {t('settings.notes.3')}</p>
          </div>
        </div>
      </Panel>
    </div>
  );
}
