import { useState, useEffect, useCallback } from 'react';
import {
  LayoutDashboard, Play, BarChart3, Package, SlidersHorizontal,
  FileText, Cpu, Settings, Languages
} from 'lucide-react';
import { I18nProvider, useI18n, Lang } from './i18n';
import Dashboard from './components/Dashboard';
import Launch from './components/Launch';
import MonitorView from './components/Monitor';
import Models from './components/Models';
import Presets from './components/Presets';
import Components from './components/Components';
import Logs from './components/Logs';
import SettingsPage from './components/SettingsPage';
import { startMonitor, stopMonitor, onMonitorUpdate, getStatus, getStrataPath } from './api';

type Tab = 'dashboard' | 'launch' | 'monitor' | 'models' | 'presets' | 'components' | 'logs' | 'settings';

const tabs: { id: Tab; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', icon: LayoutDashboard },
  { id: 'launch', icon: Play },
  { id: 'monitor', icon: BarChart3 },
  { id: 'models', icon: Package },
  { id: 'presets', icon: SlidersHorizontal },
  { id: 'components', icon: Cpu },
  { id: 'logs', icon: FileText },
  { id: 'settings', icon: Settings },
];

function Shell() {
  const { t, lang, setLang } = useI18n();
  const [activeTab, setActiveTab] = useState<Tab>('dashboard');
  const [statusText, setStatusText] = useState<string>('');
  const [statusState, setStatusState] = useState<'online' | 'offline' | 'loading'>('loading');
  const [monitorData, setMonitorData] = useState<any>(null);
  const [strataPath, setStrataPath] = useState<string>('');
  const [refreshKey, setRefreshKey] = useState(0);

  // Resolve real strata.exe path for the status footer
  useEffect(() => {
    getStrataPath().then(setStrataPath).catch(() => setStrataPath(''));
  }, []);

  // Periodic status check
  useEffect(() => {
    const check = async () => {
      try {
        const res = await getStatus();
        if (res.success) {
          if (res.stdout.includes('ready') || res.stdout.includes('running')) {
            setStatusState('online');
            setStatusText(res.stdout.trim().split('\n')[0]);
          } else if (res.stdout.includes('loading') || res.stdout.includes('starting')) {
            setStatusState('loading');
            setStatusText(t('app.starting'));
          } else {
            setStatusState('offline');
            setStatusText(t('app.notRunning'));
          }
        } else {
          setStatusState('offline');
          setStatusText(t('app.notRunning'));
        }
      } catch {
        setStatusState('offline');
        setStatusText(t('app.strataNotFound'));
      }
    };
    check();
    const interval = setInterval(check, 5000);
    return () => clearInterval(interval);
  }, [t]);

  // Monitor updates
  useEffect(() => {
    let cleanup: (() => void) | undefined;
    const setup = async () => {
      try {
        await startMonitor();
        cleanup = await onMonitorUpdate((data) => setMonitorData(data));
      } catch {
        // Strata may not be running yet
      }
    };
    setup();
    return () => {
      cleanup?.();
      stopMonitor().catch(() => {});
    };
  }, []);

  const triggerRefresh = useCallback(() => setRefreshKey(k => k + 1), []);

  return (
    <div className="h-screen flex flex-col bg-strata-bg">
      {/* Title bar */}
      <div
        className="h-[38px] bg-strata-panel/80 border-b border-strata-border flex items-center justify-between select-none flex-shrink-0"
        style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}
      >
        <div className="flex items-center gap-2 px-3">
          <div className="w-5 h-5 rounded-md flex items-center justify-center bg-gradient-to-br from-indigo-500 to-cyan-400 shadow-[0_0_10px_rgba(99,102,241,0.6)]">
            <span className="text-[10px] font-bold text-white">S</span>
          </div>
          <span className="text-sm font-semibold text-gray-200 tracking-wide">{t('app.name')}</span>
        </div>
        <div className="flex items-center gap-1" style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}>
          <button
            onClick={() => setLang(lang === 'ru' ? 'en' : 'ru')}
            className="flex items-center gap-1.5 px-2 py-1 text-[11px] font-semibold text-gray-400 hover:text-cyan-300 rounded-md hover:bg-white/5 transition-colors mr-1"
            title={t('settings.lang')}
          >
            <Languages size={12} />
            {lang.toUpperCase()}
          </button>
        </div>
      </div>

      <div className="flex-1 flex overflow-hidden">
        {/* Sidebar */}
        <div className="w-52 bg-strata-panel/60 border-r border-strata-border flex flex-col flex-shrink-0 backdrop-blur-sm">
          <div className="flex-1 py-3">
            {tabs.map(({ id, icon: Icon }) => (
              <button
                key={id}
                onClick={() => setActiveTab(id)}
                className={`nav-item ${activeTab === id ? 'active' : ''}`}
              >
                <Icon size={17} strokeWidth={activeTab === id ? 2.2 : 1.6} />
                {t(`tab.${id}`)}
              </button>
            ))}
          </div>

          {/* Status footer */}
          <div className="p-3 border-t border-strata-border">
            <div className="flex items-center gap-2 mb-1.5">
              <span className={`status-dot ${statusState}`} />
              <span className="text-[11px] text-gray-400 truncate">{statusText}</span>
            </div>
            <div className="text-[10px] text-gray-600 space-y-0.5 font-mono">
              <div className="truncate" title={strataPath}>{strataPath || 'strata.exe'}</div>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-auto bg-strata-bg">
          {activeTab === 'dashboard' && <Dashboard key={refreshKey} monitorData={monitorData} statusState={statusState} />}
          {activeTab === 'launch' && <Launch key={refreshKey} onLaunched={triggerRefresh} />}
          {activeTab === 'monitor' && <MonitorView key={refreshKey} monitorData={monitorData} />}
          {activeTab === 'models' && <Models key={refreshKey} />}
          {activeTab === 'presets' && <Presets key={refreshKey} onRefresh={triggerRefresh} />}
          {activeTab === 'components' && <Components key={refreshKey} />}
          {activeTab === 'logs' && <Logs />}
          {activeTab === 'settings' && <SettingsPage />}
        </div>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <I18nProvider>
      <Shell />
    </I18nProvider>
  );
}
