import { useState, useEffect } from 'react';
import { Cpu, RotateCcw, Terminal, Download, Play, Trash2 } from 'lucide-react';
import { listEngines, checkUpdate, engineRollback, engineUse, engineRemove, getTopo, getDoctor } from '../api';
import { useI18n } from '../i18n';
import { Panel, Section, OutputBox, Chip } from '../ui';

export default function Components() {
  const { t } = useI18n();
  const [engines, setEngines] = useState<string[]>([]);
  const [topo, setTopo] = useState('');
  const [doctor, setDoctor] = useState('');
  const [output, setOutput] = useState('');
  const [loading, setLoading] = useState(false);

  const load = async () => {
    try {
      const res = await listEngines();
      if (res.success) {
        // Only version lines like "0.1.94   829 MB  cuda-cuda13   in use, newest"
        setEngines(res.stdout.trim().split('\n').filter((l: string) => /^\s*\d+\.\d+/.test(l)).map((l: string) => l.trim()));
      }
    } catch { /* ignore */ }
  };

  useEffect(() => { load(); }, []);

  const handleUpdate = async () => {
    setLoading(true);
    try {
      const res = await checkUpdate();
      setOutput(res.success ? res.stdout : res.stderr);
      load();
    } catch (e: any) { setOutput(String(e)); }
    setLoading(false);
  };

  const handleRollback = async () => {
    if (!confirm(t('components.rollbackQ'))) return;
    try {
      const res = await engineRollback();
      setOutput(res.success ? res.stdout : res.stderr);
      load();
    } catch (e: any) { setOutput(String(e)); }
  };

  const handleTopo = async () => {
    try {
      const res = await getTopo();
      setTopo(res.stdout || t('common.noData'));
    } catch (e: any) { setTopo(String(e)); }
  };

  const handleDoctor = async () => {
    try {
      const res = await getDoctor(true);
      setDoctor(res.stdout || t('common.noData'));
    } catch (e: any) { setDoctor(String(e)); }
  };

  return (
    <div className="p-6 space-y-5 animate-slide-in">
      <div className="flex items-center justify-between">
        <h1 className="page-title">{t('components.title')}</h1>
        <div className="flex gap-2">
          <button onClick={handleUpdate} disabled={loading} className="btn btn-primary">
            <Download size={14} className={loading ? 'animate-spin' : ''} />{t('components.update')}
          </button>
          <button onClick={handleRollback} className="btn btn-ghost">
            <RotateCcw size={14} />{t('components.rollback')}
          </button>
        </div>
      </div>

      {/* Engines */}
      <Section title={t('components.engines')} icon={<Cpu size={12} />}>
        <div className="space-y-2">
          {engines.map((e, i) => (
            <div key={i} className="flex items-center justify-between p-3 rounded-lg border border-strata-border bg-[#0a1120]/70">
              <div className="flex items-center gap-3 min-w-0">
                <Cpu size={14} className={e.toLowerCase().includes('in use') ? 'text-emerald-400' : 'text-gray-500'} />
                <span className="text-sm text-gray-200 font-mono truncate">{e}</span>
                {e.toLowerCase().includes('in use') && <Chip color="green">{t('components.inUse')}</Chip>}
                {e.toLowerCase().includes('newest') && <Chip color="blue">{t('components.newest')}</Chip>}
              </div>
              {!e.toLowerCase().includes('in use') && (
                <div className="flex gap-1 flex-shrink-0">
                  <button onClick={() => { engineUse(e.split(/\s/)[0]).then(r => setOutput(r.stdout || r.stderr)); load(); }} className="p-1.5 text-gray-400 hover:text-emerald-400 transition-colors" title={t('common.use')}><Play size={12} /></button>
                  <button onClick={() => { engineRemove(e.split(/\s/)[0]).then(r => setOutput(r.stdout || r.stderr)); load(); }} className="p-1.5 text-gray-400 hover:text-red-400 transition-colors" title={t('common.remove')}><Trash2 size={12} /></button>
                </div>
              )}
            </div>
          ))}
          {engines.length === 0 && (
            <div className="text-center py-6 text-gray-500">
              <Cpu size={32} className="mx-auto mb-2 opacity-30" />
              <p className="text-sm">{t('components.none')}</p>
            </div>
          )}
        </div>
      </Section>

      {/* Topology */}
      <Panel className="p-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="ntitle flex items-center gap-2">{t('components.topo')}</h2>
          <button onClick={handleTopo} className="btn btn-ghost text-xs"><Terminal size={12} />{t('common.check')}</button>
        </div>
        {topo
          ? <pre className="text-xs font-mono text-gray-300 whitespace-pre-wrap max-h-44 overflow-auto bg-[#050a14]/80 rounded-lg p-3 border border-strata-border">{topo}</pre>
          : <p className="text-xs text-gray-600">{t('common.clickCheck')}</p>}
      </Panel>

      {/* Doctor */}
      <Panel className="p-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="ntitle flex items-center gap-2">{t('components.doctor')}</h2>
          <button onClick={handleDoctor} className="btn btn-ghost text-xs"><Terminal size={12} />{t('common.check')}</button>
        </div>
        {doctor
          ? <pre className="text-xs font-mono text-gray-300 whitespace-pre-wrap max-h-44 overflow-auto bg-[#050a14]/80 rounded-lg p-3 border border-strata-border">{doctor}</pre>
          : <p className="text-xs text-gray-600">{t('common.clickCheck')}</p>}
      </Panel>

      {output && <OutputBox text={loading ? t('common.processing') : output} />}
    </div>
  );
}
