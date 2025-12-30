'use client';

import { useState, useEffect, useCallback } from 'react';
import ScheduleCard from '@/components/ScheduleCard';
import { ParsedSchedule, TimeInterval } from '@/lib/parser';

interface ApiResponse {
  success: boolean;
  subgroup: string;
  schedules: ParsedSchedule[];
  todaySchedule: ParsedSchedule | null;
  tomorrowSchedule: ParsedSchedule | null;
  channels: { username: string; title: string; status: 'ok' | 'error' }[];
  updatedAt: string;
  error?: string;
}

// Default channels
const DEFAULT_CHANNELS = [
  'svaborodin',
  'daborodin',
  'SvitloKyworBotInfo',
];

export default function Home() {
  const [subgroup, setSubgroup] = useState('3.1');
  const [channels, setChannels] = useState<string[]>(DEFAULT_CHANNELS);
  const [newChannel, setNewChannel] = useState('');
  const [data, setData] = useState<ApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null);
  const [showSettings, setShowSettings] = useState(false);

  // Load settings from localStorage
  useEffect(() => {
    const savedSubgroup = localStorage.getItem('subgroup');
    const savedChannels = localStorage.getItem('channels');
    
    if (savedSubgroup) setSubgroup(savedSubgroup);
    if (savedChannels) {
      try {
        setChannels(JSON.parse(savedChannels));
      } catch {}
    }
  }, []);

  // Save settings to localStorage
  useEffect(() => {
    localStorage.setItem('subgroup', subgroup);
    localStorage.setItem('channels', JSON.stringify(channels));
  }, [subgroup, channels]);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams({
        subgroup,
        channels: channels.join(','),
      });
      
      const response = await fetch(`/api/schedules?${params}`);
      const result: ApiResponse = await response.json();

      if (result.success) {
        setData(result);
        setLastUpdate(new Date());
      } else {
        setError(result.error || 'Failed to fetch data');
      }
    } catch (err) {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [subgroup, channels]);

  // Initial fetch
  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Auto-refresh every 2 minutes
  useEffect(() => {
    const interval = setInterval(fetchData, 2 * 60 * 1000);
    return () => clearInterval(interval);
  }, [fetchData]);

  const addChannel = () => {
    const ch = newChannel.trim().replace('@', '');
    if (ch && !channels.includes(ch)) {
      setChannels([...channels, ch]);
      setNewChannel('');
    }
  };

  const removeChannel = (ch: string) => {
    setChannels(channels.filter(c => c !== ch));
  };

  const formatLastUpdate = () => {
    if (!lastUpdate) return '';
    return lastUpdate.toLocaleTimeString('uk-UA', {
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <main className="min-h-screen p-4 md:p-8">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <header className="mb-8 text-center">
          <h1 className="text-4xl md:text-5xl font-bold mb-2 bg-gradient-to-r from-blue-400 to-purple-500 bg-clip-text text-transparent">
            💡 Графіки відключень
          </h1>
          <p className="text-gray-400 text-lg">
            Київ • Підгрупа <span className="text-white font-semibold">{subgroup}</span>
          </p>
        </header>

        {/* Controls */}
        <div className="flex flex-wrap items-center justify-center gap-4 mb-8">
          <button
            onClick={fetchData}
            disabled={loading}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-800 disabled:cursor-not-allowed rounded-lg transition-colors flex items-center gap-2"
          >
            {loading ? (
              <>
                <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                Оновлення...
              </>
            ) : (
              <>
                🔄 Оновити
              </>
            )}
          </button>
          
          <button
            onClick={() => setShowSettings(!showSettings)}
            className="px-4 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg transition-colors"
          >
            ⚙️ Налаштування
          </button>

          {lastUpdate && (
            <span className="text-gray-500 text-sm">
              Оновлено о {formatLastUpdate()}
            </span>
          )}
        </div>

        {/* Settings Panel */}
        {showSettings && (
          <div className="mb-8 p-6 bg-slate-800/50 rounded-xl border border-slate-700 fade-in">
            <h2 className="text-xl font-bold mb-4">⚙️ Налаштування</h2>
            
            {/* Subgroup */}
            <div className="mb-6">
              <label className="block text-sm text-gray-400 mb-2">
                Моя підгрупа
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={subgroup}
                  onChange={(e) => setSubgroup(e.target.value)}
                  placeholder="3.1"
                  className="px-4 py-2 bg-slate-900 border border-slate-600 rounded-lg focus:outline-none focus:border-blue-500 w-24"
                />
                <button
                  onClick={fetchData}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors"
                >
                  Застосувати
                </button>
              </div>
            </div>

            {/* Channels */}
            <div>
              <label className="block text-sm text-gray-400 mb-2">
                Канали для моніторингу
              </label>
              <div className="flex flex-wrap gap-2 mb-3">
                {channels.map(ch => (
                  <span
                    key={ch}
                    className="px-3 py-1 bg-slate-700 rounded-full flex items-center gap-2"
                  >
                    @{ch}
                    <button
                      onClick={() => removeChannel(ch)}
                      className="text-red-400 hover:text-red-300"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newChannel}
                  onChange={(e) => setNewChannel(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && addChannel()}
                  placeholder="@channel_name"
                  className="flex-1 px-4 py-2 bg-slate-900 border border-slate-600 rounded-lg focus:outline-none focus:border-blue-500"
                />
                <button
                  onClick={addChannel}
                  className="px-4 py-2 bg-green-600 hover:bg-green-700 rounded-lg transition-colors"
                >
                  + Додати
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Error */}
        {error && (
          <div className="mb-8 p-4 bg-red-900/30 border border-red-500/30 rounded-xl text-red-400">
            ❌ {error}
          </div>
        )}

        {/* Loading skeleton */}
        {loading && !data && (
          <div className="space-y-6">
            {[1, 2].map(i => (
              <div key={i} className="rounded-xl bg-slate-800/50 border border-slate-700 p-6 animate-pulse">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-12 h-12 bg-slate-700 rounded-lg" />
                  <div>
                    <div className="h-6 w-40 bg-slate-700 rounded mb-2" />
                    <div className="h-4 w-24 bg-slate-700 rounded" />
                  </div>
                </div>
                <div className="h-6 bg-slate-700 rounded mb-4" />
                <div className="flex gap-2">
                  <div className="h-10 w-32 bg-slate-700 rounded" />
                  <div className="h-10 w-32 bg-slate-700 rounded" />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Main content */}
        {data && !loading && (
          <div className="space-y-6">
            {/* Today */}
            {data.todaySchedule ? (
              <ScheduleCard
                title="Графік на сьогодні"
                dateStr={data.todaySchedule.dateStr}
                intervals={data.todaySchedule.intervals}
                isUpdate={data.todaySchedule.isUpdate}
                oldIntervals={data.todaySchedule.oldIntervals}
                source={data.todaySchedule.source}
                sourceUrl={data.todaySchedule.sourceUrl}
                type="today"
              />
            ) : (
              <div className="rounded-xl bg-slate-800/50 border border-slate-700 p-6 text-center">
                <p className="text-gray-400">
                  📅 Графік на сьогодні не знайдено
                </p>
              </div>
            )}

            {/* Tomorrow */}
            {data.tomorrowSchedule ? (
              <ScheduleCard
                title="Графік на завтра"
                dateStr={data.tomorrowSchedule.dateStr}
                intervals={data.tomorrowSchedule.intervals}
                isUpdate={data.tomorrowSchedule.isUpdate}
                oldIntervals={data.tomorrowSchedule.oldIntervals}
                source={data.tomorrowSchedule.source}
                sourceUrl={data.tomorrowSchedule.sourceUrl}
                type="tomorrow"
              />
            ) : (
              <div className="rounded-xl bg-slate-800/50 border border-slate-700 p-6 text-center">
                <p className="text-gray-400">
                  🔮 Графік на завтра ще не опубліковано
                </p>
              </div>
            )}

            {/* Other schedules */}
            {data.schedules.filter(s => 
              s !== data.todaySchedule && s !== data.tomorrowSchedule
            ).slice(0, 3).map((schedule, idx) => (
              <ScheduleCard
                key={idx}
                title={`Графік на ${schedule.dateStr}`}
                dateStr={schedule.dateStr}
                intervals={schedule.intervals}
                isUpdate={schedule.isUpdate}
                oldIntervals={schedule.oldIntervals}
                source={schedule.source}
                sourceUrl={schedule.sourceUrl}
                type="other"
              />
            ))}
          </div>
        )}

        {/* Channel status */}
        {data && (
          <div className="mt-8 p-4 bg-slate-800/30 rounded-xl">
            <h3 className="text-sm text-gray-400 uppercase tracking-wider mb-3">
              📺 Статус каналів
            </h3>
            <div className="flex flex-wrap gap-2">
              {data.channels.map(ch => (
                <span
                  key={ch.username}
                  className={`px-3 py-1 rounded-full text-sm ${
                    ch.status === 'ok'
                      ? 'bg-green-500/20 text-green-400 border border-green-500/30'
                      : 'bg-red-500/20 text-red-400 border border-red-500/30'
                  }`}
                >
                  {ch.status === 'ok' ? '✓' : '✗'} @{ch.username}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Footer */}
        <footer className="mt-12 text-center text-gray-500 text-sm">
          <p>
            Дані з публічних Telegram-каналів • Оновлюється автоматично
          </p>
          <p className="mt-1">
            Тільки Київ (місто) • Підгрупа {subgroup}
          </p>
        </footer>
      </div>
    </main>
  );
}
