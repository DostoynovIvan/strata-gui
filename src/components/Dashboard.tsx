import { useState, useEffect } from 'react';
import { Activity, Cpu, HardDrive, Zap, Clock, Gauge as GaugeIcon, Layers, TrendingUp, Server } from 'lucide-react';
import { getStatus, getHealth } from '../api';
import { useI18n } from '../i18n';
import { Panel, StatCard, Gauge } from '../ui';
import { KEYS, pick, fmtTps, fmtPct, fmtMiB, fmtTime } from '../metrics';

interface Props {
  monitorData: any;
  statusState: 'online' | 'offline' | 'loading';
}

export default function Dashboard({ monitorData, statusState }: Props) {
  const { t } = useI18n();
  const [statusText, setStatusText] = useState('');
  const [health, setHealth] = useState<any>(null);

  useEffect(() => {
    const check = async () => {
      try {
        const [status, h] = await Promise.all([getStatus(), getHealth()]);
        setHealth(h);
        if (status.success) {
          const lines = status.stdout.trim().split('\n');
          setStatusText(lines[0] || '');
        }
      } catch {
        setStatusText(t('dashboard.unable'));
      }
    };
    check();
    const interval = setInterval(check, 5000);
    return () => clearInterval(interval);
  }, [t]);

  const m = monitorData || {};
  const vramUsed = pick(m, KEYS.vramUsed);
  const vramTotal = pick(m, KEYS.vramTotal);
  const ramUsed = pick(m, KEYS.ramUsed);
  const ramTotal = pick(m, KEYS.ramTotal);
  const decode = pick(m, KEYS.decode);
  const experts = pick(m, KEYS.experts);
  const reuse = pick(m, KEYS.reuse);
  const uptime = pick(m, KEYS.uptime);
  const ctxUsed = pick(m, KEYS.contextUsed);
  const ctxMax = pick(m, KEYS.contextMax);

  return (
    <div className="p-6 space-y-6 animate-slide-in">
      <div className="flex items-center justify-between">
        <h1 className="page-title">{t('dashboard.title')}</h1>
        <div className="flex items-center gap-2">
          <span className={`status-dot ${statusState}`} />
          <span className="text-sm text-gray-400">{statusText || (statusState === 'loading' ? t('app.checking') : t('app.notRunning'))}</span>
        </div>
      </div>

      {/* Key metrics */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard icon={<GaugeIcon size={14} />} label={t('dashboard.decode')} value={fmtTps(decode)} unit="tok/s" colorVar="#818cf8" />
        <StatCard icon={<Layers size={14} />} label={t('dashboard.experts')} value={fmtPct(experts)} unit="%" colorVar="#34d399" />
        <StatCard icon={<TrendingUp size={14} />} label={t('dashboard.reuse')} value={fmtPct(reuse)} unit="%" colorVar="#38bdf8" />
        <StatCard icon={<Clock size={14} />} label={t('dashboard.uptime')} value={uptime != null ? fmtTime(uptime) : '—'} unit="" colorVar="#fbbf24" />
      </div>

      {/* Memory */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Gauge icon={<Cpu size={15} />} label={t('dashboard.vram')} used={fmtMiB(vramUsed)} total={fmtMiB(vramTotal)} color="#818cf8" />
        <Gauge icon={<HardDrive size={15} />} label={t('dashboard.ram')} used={fmtMiB(ramUsed)} total={fmtMiB(ramTotal)} color="#34d399" />
      </div>

      {/* Context */}
      {ctxUsed != null && ctxMax != null && ctxMax > 0 && (
        <Panel className="p-4">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-sm text-gray-300 font-medium">{t('dashboard.context')}</span>
            <span className="text-xs text-gray-500 font-mono">
              {(ctxUsed / 1000).toFixed(1)}K / {(ctxMax / 1000).toFixed(0)}K
            </span>
          </div>
          <div className="w-full bg-[#050a14] rounded-full h-2.5 border border-white/5 shadow-[inset_0_1px_3px_rgba(0,0,0,0.5)]">
            <div
              className="h-2.5 rounded-full transition-all duration-500"
              style={{
                width: `${Math.min((ctxUsed / ctxMax) * 100, 100)}%`,
                background: 'linear-gradient(90deg, rgba(59,130,246,0.7), #3b82f6)',
                boxShadow: '0 0 10px rgba(59, 130, 246, 0.4)',
              }}
            />
          </div>
        </Panel>
      )}

      {/* Server info */}
      {health && health.connected && (
        <Panel className="p-4">
          <h2 className="ntitle flex items-center gap-2 mb-3"><Server size={12} />{t('dashboard.server')}</h2>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3 text-sm">
            {health.engine_version && (
              <div className="text-gray-400">{t('dashboard.engine')}: <span className="text-gray-200 font-mono text-xs ml-1">{health.engine_version}</span></div>
            )}
            {health.max_context != null && (
              <div className="text-gray-400">{t('dashboard.maxContext')}: <span className="text-gray-200 font-mono text-xs ml-1">{health.max_context}</span></div>
            )}
            {health.images !== undefined && (
              <div className="text-gray-400">{t('dashboard.vision')}: <span className="text-gray-200 ml-1">{health.images ? t('dashboard.yes') : t('dashboard.no')}</span></div>
            )}
          </div>
        </Panel>
      )}
    </div>
  );
}
