import { useState } from 'react';
import { SlidersHorizontal, Play, Trash2, Download, Eye, RefreshCw } from 'lucide-react';
import { listPresets, presetShow, presetDelete, presetExport, presetRename, launchStrata } from '../api';
import { useI18n } from '../i18n';
import { Panel, OutputBox } from '../ui';

interface Props {
  onRefresh: () => void;
}

export default function Presets({ onRefresh }: Props) {
  const { t } = useI18n();
  const [presets, setPresets] = useState<string[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [output, setOutput] = useState('');
  const [loading, setLoading] = useState(false);
  const [renameInput, setRenameInput] = useState('');
  const [isRenaming, setIsRenaming] = useState(false);

  const load = async () => {
    try {
      const res = await listPresets();
      if (res.success) {
        const lines = res.stdout.trim().split('\n').filter(Boolean).map((l: string) => l.trim());
        setPresets(lines);
      }
    } catch { /* ignore */ }
  };

  useState(() => { load(); });

  const handleShow = async (name: string) => {
    setLoading(true);
    try {
      const res = await presetShow(name);
      setOutput(res.stdout || t('presets.noDetails'));
    } catch (e: any) {
      setOutput(String(e));
    }
    setLoading(false);
  };

  const handleDelete = async (name: string) => {
    if (!confirm(t('presets.deleteQ', { name }))) return;
    try {
      await presetDelete(name);
      setOutput(t('presets.deleted', { name }));
      load();
      onRefresh();
    } catch (e: any) {
      setOutput(String(e));
    }
  };

  const handleExport = async (name: string) => {
    try {
      const res = await presetExport(name);
      if (res.stdout) {
        const blob = new Blob([res.stdout], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${name}.json`;
        a.click();
        URL.revokeObjectURL(url);
      }
    } catch (e: any) {
      setOutput(String(e));
    }
  };

  const handleRename = async (oldName: string) => {
    if (!renameInput.trim()) return;
    try {
      await presetRename(oldName, renameInput.trim());
      setSelected(renameInput.trim());
      setIsRenaming(false);
      setRenameInput('');
      load();
      onRefresh();
    } catch (e: any) {
      setOutput(String(e));
    }
  };

  const handleLaunch = async (name: string) => {
    try {
      const res = await launchStrata({ preset: name, no_tui: true, yes: true });
      setOutput(res.success ? res.stdout : res.stderr);
    } catch (e: any) {
      setOutput(String(e));
    }
  };

  return (
    <div className="p-6 space-y-5 animate-slide-in">
      <div className="flex items-center justify-between">
        <h1 className="page-title">{t('presets.title')}</h1>
        <button onClick={load} className="btn btn-ghost text-sm">
          <RefreshCw size={14} />{t('common.refresh')}
        </button>
      </div>

      <div className="space-y-2">
        {presets.map(name => (
          <Panel key={name} className={`p-4 ${selected === name ? 'npanel-accent' : ''}`}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <SlidersHorizontal size={16} className="text-indigo-400" />
                <span className="text-sm text-gray-200 font-medium">{name}</span>
              </div>
              <div className="flex gap-1">
                <button onClick={() => handleLaunch(name)} className="p-1.5 text-gray-400 hover:text-emerald-400 transition-colors" title={t('presets.launch')}><Play size={13} /></button>
                <button onClick={() => { setSelected(name); handleShow(name); }} className="p-1.5 text-gray-400 hover:text-sky-400 transition-colors" title={t('presets.show')}><Eye size={13} /></button>
                <button onClick={() => { setIsRenaming(true); setRenameInput(name); setSelected(name); }} className="p-1.5 text-gray-400 hover:text-amber-400 transition-colors text-xs" title={t('presets.rename')}>✏</button>
                <button onClick={() => handleExport(name)} className="p-1.5 text-gray-400 hover:text-purple-400 transition-colors" title={t('presets.export')}><Download size={13} /></button>
                <button onClick={() => handleDelete(name)} className="p-1.5 text-gray-400 hover:text-red-400 transition-colors" title={t('common.delete')}><Trash2 size={13} /></button>
              </div>
            </div>
            {isRenaming && selected === name && (
              <div className="mt-3 flex gap-2">
                <input value={renameInput} onChange={e => setRenameInput(e.target.value)} className="ninput flex-1" autoFocus />
                <button onClick={() => handleRename(name)} className="btn btn-primary text-xs">{t('common.save')}</button>
                <button onClick={() => { setIsRenaming(false); setRenameInput(''); }} className="btn btn-ghost text-xs">{t('common.cancel')}</button>
              </div>
            )}
          </Panel>
        ))}
      </div>

      {presets.length === 0 && (
        <Panel className="py-12">
          <div className="text-center text-gray-500">
            <SlidersHorizontal size={48} className="mx-auto mb-3 opacity-30" />
            <p className="text-sm">{t('presets.none')}</p>
          </div>
        </Panel>
      )}

      {output && <OutputBox text={output} />}
    </div>
  );
}
