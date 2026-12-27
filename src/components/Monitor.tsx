import { useState, useEffect } from 'react';
import { BarChart3, Download, Activity, TrendingUp, Layers, Zap, Radio } from 'lucide-react';
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
} from 'recharts';
import { startMonitor, stopMonitor } from '../api';
import { useI18n } from '../i18n';
import { Panel, StatCard, Expandable, Chip } from '../ui';
import { KEYS, pick, fmtTps, fmtPct, fmtMiB, fmtTime } from '../metrics';

interface Props {
  monitorData: any;
}

interface Point {
  t: string;
  decode: number | null;
  experts: number | null;
  reuse: number | null;
  draft: number | null;
  vram: number | null;
  raw: any;
}

export default function MonitorView({ monitorData: initialData }: Props) {
  const { t } = useI18n();
  const [isMonitoring, setIsMonitoring] = useState(false);
  const [history, setHistory] = useState<Point[]>([]);
  const [showRaw, setShowRaw] = useState(false);

  useEffect(() => {
    if (!initialData) return;
    const point: Point = {
      t: new Date().toLocaleTimeString(),
      decode: pick(initialData, KEYS.decode),
      experts: pick(initialData, KEYS.experts),
      reuse: pick(initialData, KEYS.reuse),
      draft: pick(initialData, KEYS.draft),
      vram: pick(initialData, KEYS.vramUsed),
      raw: initialData,
    };
    setHistory(prev => [...prev.slice(-299), point]);
  }, [initialData]);

  const toggleMonitor = async () => {
    try {
      if (isMonitoring) {
        await stopMonitor();
      } else {
        await startMonitor();
      }
      setIsMonitoring(!isMonitoring);
    } catch { /* ignore */ }
  };

  const exportData = () => {
    const blob = new Blob([JSON.stringify(history.map(h => ({ time: h.t, ...h.raw })), null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `strata-monitor-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const last = history[history.length - 1] || {};
  const uptime = pick(initialData, KEYS.uptime);
  const hasData = history.length >= 2;

  return (
    <div className="p-6 space-y-5 animate-slide-in">
      <div className="flex items-center justify-between">
        <h1 className="page-title flex items-center gap-3">
          {t('monitor.title')}
          {isMonitoring && (
            <Chip color="green"><Radio size={10} className="animate-pulse" />{t('monitor.live')}</Chip>
          )}
        </h1>
        <div className="flex items-center gap-2">
          <button onClick={exportData} disabled={history.length === 0} className="btn btn-ghost text-sm">
            <Download size={14} />{t('common.export')}
          </button>
          <button
            onClick={toggleMonitor}
            className={`btn ${isMonitoring ? 'btn-danger' : 'btn-success'}`}
          >
            {isMonitoring ? <>{t('monitor.stopBtn')}</> : <>{t('monitor.startBtn')}</>}
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard icon={<Activity size={14} />} label={t('monitor.decode')} value={fmtTps(last.decode)} unit="tok/s" colorVar="#818cf8" />
        <StatCard icon={<Layers size={14} />} label={t('monitor.experts')} value={fmtPct(last.experts)} unit="%" colorVar="#34d399" />
        <StatCard icon={<TrendingUp size={14} />} label={t('monitor.reuse')} value={fmtPct(last.reuse)} unit="%" colorVar="#38bdf8" />
        <StatCard icon={<Zap size={14} />} label={t('monitor.draft')} value={fmtPct(last.draft)} unit="%" colorVar="#fbbf24" />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <MetricChart title={t('monitor.chart.decode')} data={history} field="decode" color="#818cf8" id="gradDecode" emptyText={t('common.collecting')} />
        <MetricChart title={t('monitor.chart.experts')} data={history} field="experts" color="#34d399" id="gradExperts" emptyText={t('common.collecting')} />
        <MetricChart title={t('monitor.chart.reuse')} data={history} field="reuse" color="#38bdf8" id="gradReuse" emptyText={t('common.collecting')} />
        <MetricChart title={t('monitor.chart.vram')} data={history} field="vram" color="#fbbf24" id="gradVram" fmt={(v: number) => `${(v / 1024).toFixed(1)} GB`} emptyText={t('common.collecting')} />
      </div>

      {!hasData && (
        <Panel className="py-14">
          <div className="text-center text-gray-500">
            <BarChart3 size={48} className="mx-auto mb-3 opacity-30" />
            <p className="text-sm">{t('monitor.startHint')}</p>
            {uptime != null && <p className="text-xs mt-2 text-gray-600 font-mono">{t('monitor.uptime')}: {fmtTime(uptime)}</p>}
          </div>
        </Panel>
      )}

      {/* Raw metrics */}
      {last.raw && (
        <Expandable title={t('monitor.raw')} desc={t('monitor.raw.desc')} open={showRaw} onToggle={() => setShowRaw(!showRaw)}>
          <pre className="text-[11px] font-mono text-gray-400 whitespace-pre-wrap bg-[#050a14]/80 rounded-lg p-3 border border-strata-border max-h-64 overflow-auto">
            {JSON.stringify(last.raw, null, 2)}
          </pre>
        </Expandable>
      )}
    </div>
  );
}

function MetricChart({ title, data, field, color, id, emptyText, fmt }: {
  title: string;
  data: Point[];
  field: 'decode' | 'experts' | 'reuse' | 'vram';
  color: string;
  id: string;
  emptyText: string;
  fmt?: (v: number) => string;
}) {
  const points = data.map(d => ({ t: d.t, v: d[field] ?? 0, has: d[field] != null }));
  const hasAny = points.some(p => p.has);

  return (
    <Panel className="p-4">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm text-gray-300 font-medium">{title}</h3>
        {hasAny && (
          <span className="text-xs font-mono" style={{ color, textShadow: `0 0 10px ${color}55` }}>
            {fmt ? fmt(data[data.length - 1][field] as number) : (data[data.length - 1][field] as number)?.toFixed(1)}
          </span>
        )}
      </div>
      {points.length < 2 || !hasAny ? (
        <div className="h-[180px] flex items-center justify-center text-gray-600 text-sm">
          {emptyText}
        </div>
      ) : (
        <ResponsiveContainer width="100%" height={180}>
          <AreaChart data={points} margin={{ top: 5, right: 5, bottom: 0, left: 0 }}>
            <defs>
              <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={color} stopOpacity={0.35} />
                <stop offset="100%" stopColor={color} stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="t"
              tick={{ fill: '#475569', fontSize: 10 }}
              tickLine={false}
              axisLine={{ stroke: '#1e293b' }}
              minTickGap={48}
            />
            <YAxis
              tick={{ fill: '#475569', fontSize: 10 }}
              tickLine={false}
              axisLine={false}
              width={44}
              domain={['auto', 'auto']}
              tickFormatter={fmt}
            />
            <Tooltip
              contentStyle={{
                background: 'rgba(10, 15, 28, 0.95)',
                border: '1px solid rgba(99, 102, 241, 0.3)',
                borderRadius: 8,
                fontSize: 11,
                boxShadow: '0 4px 16px rgba(0,0,0,0.4)',
              }}
              labelStyle={{ color: '#94a3b8' }}
              itemStyle={{ color, border: 'none' }}
              formatter={(v: any) => [fmt ? fmt(Number(v)) : Number(v).toFixed(1), '']}
            />
            <Area
              type="monotone"
              dataKey="v"
              stroke={color}
              strokeWidth={2}
              fill={`url(#${id})`}
              className="chart-line"
              isAnimationActive={false}
              dot={false}
              activeDot={{ r: 3, fill: color, stroke: '#0f172a' }}
            />
          </AreaChart>
        </ResponsiveContainer>
      )}
    </Panel>
  );
}
