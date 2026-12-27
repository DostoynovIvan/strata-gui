import { useState } from 'react';
import { Package, Search, RefreshCw } from 'lucide-react';
import { listModels } from '../api';
import { useI18n } from '../i18n';
import { Panel, OutputBox } from '../ui';

export default function Models() {
  const { t } = useI18n();
  const [models, setModels] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [output, setOutput] = useState('');
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await listModels();
      if (res.success) {
        const lines = res.stdout.trim().split('\n').filter(Boolean).map((l: string) => l.trim());
        setModels(lines);
      }
    } catch (e: any) {
      setOutput(String(e));
    }
    setLoading(false);
  };

  return (
    <div className="p-6 space-y-5 animate-slide-in">
      <div className="flex items-center justify-between">
        <h1 className="page-title">{t('models.title')}</h1>
        <button onClick={load} disabled={loading} className="btn btn-ghost text-sm disabled:opacity-50">
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />{t('common.refresh')}
        </button>
      </div>

      <div className="relative">
        <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500" />
        <input type="text" value={search} onChange={e => setSearch(e.target.value)} placeholder={t('models.search')} className="ninput !pl-10" />
      </div>

      <div className="space-y-2">
        {models.filter(m => m.toLowerCase().includes(search.toLowerCase())).map(m => (
          <Panel key={m} className="p-3">
            <div className="flex items-center gap-3">
              <Package size={15} className="text-indigo-400" />
              <span className="text-sm text-gray-200 flex-1 font-mono">{m}</span>
            </div>
          </Panel>
        ))}
      </div>

      {models.length === 0 && !loading && (
        <Panel className="py-12">
          <div className="text-center text-gray-500">
            <Package size={48} className="mx-auto mb-3 opacity-30" />
            <p className="text-sm">{t('models.none')}</p>
          </div>
        </Panel>
      )}

      {output && <OutputBox text={output} error />}
    </div>
  );
}
