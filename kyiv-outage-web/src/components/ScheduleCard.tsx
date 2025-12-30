'use client';

import { TimeInterval } from '@/lib/parser';

interface ScheduleCardProps {
  title: string;
  dateStr: string;
  intervals: TimeInterval[];
  isUpdate?: boolean;
  oldIntervals?: TimeInterval[];
  source: string;
  sourceUrl: string;
  type: 'today' | 'tomorrow' | 'other';
}

function formatIntervals(intervals: TimeInterval[]): string {
  if (intervals.length === 0) return 'немає відключень';
  return intervals.map(i => `${i.start}–${i.end}`).join('; ');
}

function TimelineBar({ intervals }: { intervals: TimeInterval[] }) {
  // Create 24-hour timeline
  const hours = Array.from({ length: 24 }, (_, i) => i);
  
  // Check if hour is in outage
  const isOutage = (hour: number): boolean => {
    for (const interval of intervals) {
      const [startH] = interval.start.split(':').map(Number);
      let [endH] = interval.end.split(':').map(Number);
      
      // Handle 24:00 as end of day
      if (interval.end === '24:00') endH = 24;
      
      if (hour >= startH && hour < endH) {
        return true;
      }
    }
    return false;
  };

  return (
    <div className="mt-4">
      <div className="flex gap-0.5">
        {hours.map(hour => (
          <div
            key={hour}
            className={`flex-1 h-6 rounded-sm transition-all ${
              isOutage(hour)
                ? 'bg-red-500/80 shadow-[0_0_8px_rgba(239,68,68,0.5)]'
                : 'bg-green-500/60'
            }`}
            title={`${hour}:00 - ${hour + 1}:00: ${isOutage(hour) ? 'відключення' : 'є світло'}`}
          />
        ))}
      </div>
      <div className="flex justify-between mt-1 text-xs text-gray-400">
        <span>00:00</span>
        <span>06:00</span>
        <span>12:00</span>
        <span>18:00</span>
        <span>24:00</span>
      </div>
    </div>
  );
}

export default function ScheduleCard({
  title,
  dateStr,
  intervals,
  isUpdate,
  oldIntervals,
  source,
  sourceUrl,
  type,
}: ScheduleCardProps) {
  const bgColor = type === 'today' 
    ? 'from-blue-900/50 to-blue-800/30 border-blue-500/30' 
    : type === 'tomorrow'
    ? 'from-purple-900/50 to-purple-800/30 border-purple-500/30'
    : 'from-slate-800/50 to-slate-700/30 border-slate-600/30';

  const iconBg = type === 'today' 
    ? 'bg-blue-500' 
    : type === 'tomorrow'
    ? 'bg-purple-500'
    : 'bg-slate-500';

  return (
    <div className={`rounded-xl bg-gradient-to-br ${bgColor} border p-6 fade-in`}>
      {/* Header */}
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className={`w-12 h-12 ${iconBg} rounded-lg flex items-center justify-center text-2xl shadow-lg`}>
            {type === 'today' ? '📅' : type === 'tomorrow' ? '🔮' : '📆'}
          </div>
          <div>
            <h2 className="text-xl font-bold">{title}</h2>
            <p className="text-gray-400">{dateStr}</p>
          </div>
        </div>
        {isUpdate && (
          <span className="px-3 py-1 bg-orange-500/20 text-orange-400 text-sm rounded-full border border-orange-500/30">
            Оновлено
          </span>
        )}
      </div>

      {/* Timeline visualization */}
      <TimelineBar intervals={intervals} />

      {/* Intervals */}
      <div className="mt-6">
        <h3 className="text-sm text-gray-400 uppercase tracking-wider mb-2">
          ⚡ Відключення
        </h3>
        {intervals.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {intervals.map((interval, idx) => (
              <span
                key={idx}
                className="px-3 py-2 bg-red-500/20 text-red-300 rounded-lg border border-red-500/30 font-mono"
              >
                {interval.start} – {interval.end}
              </span>
            ))}
          </div>
        ) : (
          <p className="text-green-400 font-medium">✨ Немає запланованих відключень</p>
        )}
      </div>

      {/* Old intervals if update */}
      {isUpdate && oldIntervals && oldIntervals.length > 0 && (
        <div className="mt-4 pt-4 border-t border-white/10">
          <h3 className="text-sm text-gray-400 uppercase tracking-wider mb-2">
            ❌ Було
          </h3>
          <p className="text-gray-500 line-through">
            {formatIntervals(oldIntervals)}
          </p>
        </div>
      )}

      {/* Source */}
      <div className="mt-6 pt-4 border-t border-white/10 flex items-center justify-between text-sm">
        <span className="text-gray-500">
          Джерело: @{source}
        </span>
        <a
          href={sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-blue-400 hover:text-blue-300 transition-colors"
        >
          Відкрити в Telegram →
        </a>
      </div>
    </div>
  );
}
