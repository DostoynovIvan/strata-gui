import { useState, useEffect, useRef } from 'react';
import { RefreshCw, Terminal, Radio } from 'lucide-react';
import { getLogs } from '../api';
import { useI18n } from '../i18n';
import { Panel, Chip } from '../ui';

export default function Logs() {
  const { t } = useI18n();
  const [logs, setLogs] = useState('');
  const [loading, setLoading] = useState(false);
  const [lineCount, setLineCount] = useState(200);
  const [autoScroll, setAutoScroll] = useState(true);
  const [followMode, setFollowMode] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (autoScroll && endRef.current) endRef.current.scrollIntoView({ behavior: 'smooth' });
  }, [logs, autoScroll]);

  const loadLogs = async () => {
    setLoading(true);
    try {
      const res = await getLogs(lineCount);
      setLogs(res.stdout || t('logs.none'));
    } catch (e: any) { setLogs(String(e)); }
    setLoading(false);
  };

  useEffect(() => { loadLogs(); }, [lineCount]);

  useEffect(() => {
    if (!followMode) return;
    const interval = setInterval(loadLogs, 3000);
    return () => clearInterval(interval);
  }, [followMode, lineCount]);

  return (
    <div className="p-6 space-y-4 animate-slide-in flex flex-col h-full">
      <div className="flex items-center justify-between">
        <h1 className="page-title flex items-center gap-3">
          {t('logs.title')}
          {followMode && <Chip color="green"><Radio size={10} className="animate-pulse" />{t('logs.following')}</Chip>}
        </h1>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 bg-strata-panel rounded-lg px-3 py-1.5 border border-strata-border">
            <span className="text-xs text-gray-500">{t('logs.lines')}</span>
            <select value={lineCount} onChange={e => setLineCount(+e.target.value)} className="bg-transparent text-sm focus:outline-none cursor-pointer">
              <option value={50}>50</option>
              <option value={100}>100</option>
              <option value={200}>200</option>
              <option value={500}>500</option>
            </select>
          </div>
          <button onClick={loadLogs} disabled={loading} className="btn btn-ghost text-sm disabled:opacity-50">
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />{t('common.refresh')}
          </button>
          <button
            onClick={() => { setFollowMode(!followMode); setAutoScroll(true); }}
            className={`btn ${followMode ? 'btn-danger' : 'btn-success'} text-sm`}
          >
            {followMode ? t('common.stop') : t('logs.follow')}
          </button>
        </div>
      </div>

      <div className="flex-1 bg-[#04080f] rounded-xl border border-strata-border overflow-hidden flex flex-col shadow-[0_4px_24px_rgba(0,0,0,0.4)] min-h-[300px]">
        <div className="flex items-center justify-between px-4 py-2 bg-strata-panel/70 border-b border-strata-border">
          <div className="flex items-center gap-2">
            <Terminal size={14} className="text-gray-400" />
            <span className="text-xs text-gray-400 font-mono">strata logs</span>
          </div>
          <label className="flex items-center gap-1.5 text-xs text-gray-500 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={autoScroll}
              onChange={e => setAutoScroll(e.target.checked)}
              className="rounded accent-cyan-400"
            />
            {t('logs.autoScroll')}
          </label>
        </div>
        <div className="flex-1 overflow-auto p-4 min-h-0">
          <pre className="text-xs font-mono text-gray-300 whitespace-pre-wrap leading-relaxed">{loading && !logs ? t('common.loading') : logs || t('logs.none')}</pre>
          <div ref={endRef} />
        </div>
      </div>
    </div>
  );
}
