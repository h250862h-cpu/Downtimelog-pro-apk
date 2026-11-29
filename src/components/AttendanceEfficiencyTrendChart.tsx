import React, { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ParsedAttendanceMessage } from '../types/attendance';
import { ymd } from '../services/downtimeCalc';

interface AttendanceEfficiencyTrendChartProps {
  attendanceBatch: ParsedAttendanceMessage[];
}

interface DailyEfficiencyPoint {
  date: string;
  shortDate: string;
  efficiency: number | null;
  present: number;
  absent: number;
  total: number;
  shiftsCount: number;
}

const TARGET_EFFICIENCY_PCT = 90;

function formatShortDate(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const monthNames = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];
  const m = Number(parts[1]) - 1;
  const d = Number(parts[2]);
  return `${d} ${monthNames[m] || parts[1]}`;
}

export const AttendanceEfficiencyTrendChart: React.FC<AttendanceEfficiencyTrendChartProps> = ({
  attendanceBatch,
}) => {
  const [shiftFilter, setShiftFilter] = useState<'ALL' | 'Day' | 'Night'>('ALL');
  const [windowMode, setWindowMode] = useState<'calendar30' | 'recorded30'>('calendar30');

  const { chartData, summary } = useMemo(() => {
    const byDate = new Map<
      string,
      { present: number; absent: number; shifts: Set<string> }
    >();

    for (const batch of attendanceBatch) {
      if (!batch?.date) continue;
      if (shiftFilter !== 'ALL' && batch.shift !== shiftFilter) continue;

      let bucket = byDate.get(batch.date);
      if (!bucket) {
        bucket = { present: 0, absent: 0, shifts: new Set<string>() };
        byDate.set(batch.date, bucket);
      }
      if (batch.shift) bucket.shifts.add(batch.shift);

      for (const row of batch.rows || []) {
        const count =
          typeof row.count === 'number' && Number.isFinite(row.count) && row.count > 0
            ? row.count
            : 1;
        if (row.status === 'Present') {
          bucket.present += count;
        } else if (row.status === 'Absent') {
          bucket.absent += count;
        }
      }
    }

    const points: DailyEfficiencyPoint[] = [];

    if (windowMode === 'calendar30') {
      const today = new Date();
      for (let offset = 29; offset >= 0; offset--) {
        const dt = new Date(today.getFullYear(), today.getMonth(), today.getDate() - offset);
        const iso = ymd(dt);
        const rec = byDate.get(iso);
        if (rec && rec.present + rec.absent > 0) {
          const total = rec.present + rec.absent;
          points.push({
            date: iso,
            shortDate: formatShortDate(iso),
            efficiency: Number(((rec.present / total) * 100).toFixed(1)),
            present: rec.present,
            absent: rec.absent,
            total,
            shiftsCount: rec.shifts.size,
          });
        } else {
          points.push({
            date: iso,
            shortDate: formatShortDate(iso),
            efficiency: null,
            present: 0,
            absent: 0,
            total: 0,
            shiftsCount: 0,
          });
        }
      }
    } else {
      const sortedDates = Array.from(byDate.keys()).sort().slice(-30);
      for (const iso of sortedDates) {
        const rec = byDate.get(iso)!;
        const total = rec.present + rec.absent;
        if (total > 0) {
          points.push({
            date: iso,
            shortDate: formatShortDate(iso),
            efficiency: Number(((rec.present / total) * 100).toFixed(1)),
            present: rec.present,
            absent: rec.absent,
            total,
            shiftsCount: rec.shifts.size,
          });
        }
      }
    }

    const activePoints = points.filter((p) => p.efficiency !== null);
    const totalPresent = activePoints.reduce((acc, p) => acc + p.present, 0);
    const totalStaffSlots = activePoints.reduce((acc, p) => acc + p.total, 0);
    const avgEfficiency =
      totalStaffSlots > 0 ? Number(((totalPresent / totalStaffSlots) * 100).toFixed(1)) : 0;
    const latestPoint = activePoints[activePoints.length - 1] || null;
    const peakPoint = activePoints.reduce<DailyEfficiencyPoint | null>(
      (best, p) => (!best || (p.efficiency ?? 0) > (best.efficiency ?? 0) ? p : best),
      null
    );

    return {
      chartData: points,
      summary: {
        loggedDays: activePoints.length,
        avgEfficiency,
        latestEfficiency: latestPoint?.efficiency ?? null,
        latestDate: latestPoint?.shortDate ?? null,
        peakEfficiency: peakPoint?.efficiency ?? null,
        totalPresent,
        totalStaffSlots,
      },
    };
  }, [attendanceBatch, shiftFilter, windowMode]);

  return (
    <section
      aria-label="Daily Attendance Efficiency Trend"
      className="rounded-xl border border-slate-800 bg-slate-950 p-4 space-y-4"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-800/80 pb-3">
        <div className="space-y-1">
          <h4 className="text-sm font-semibold text-white">
            Daily Attendance Efficiency Trend
          </h4>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 tabular-nums">
            <span>
              {windowMode === 'calendar30' ? 'Last 30 Calendar Days' : 'Latest 30 Logged Days'}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {summary.loggedDays} day{summary.loggedDays === 1 ? '' : 's'} logged
            </span>
            {summary.loggedDays > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-emerald-400 font-semibold">
                  Avg {summary.avgEfficiency.toFixed(1)}% ({summary.totalPresent}/{summary.totalStaffSlots} present)
                </span>
                {summary.latestEfficiency !== null && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-sky-300 font-semibold">
                      Latest ({summary.latestDate}): {summary.latestEfficiency.toFixed(1)}%
                    </span>
                  </>
                )}
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Date window selection"
            className="flex items-center gap-1 rounded-lg bg-slate-900 p-1 border border-slate-800"
          >
            <button
              type="button"
              onClick={() => setWindowMode('calendar30')}
              className={`whitespace-nowrap shrink-0 rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                windowMode === 'calendar30'
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Last 30 Days
            </button>
            <button
              type="button"
              onClick={() => setWindowMode('recorded30')}
              className={`whitespace-nowrap shrink-0 rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                windowMode === 'recorded30'
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Last 30 Recorded
            </button>
          </div>

          <div
            role="group"
            aria-label="Shift filter"
            className="flex items-center gap-1 rounded-lg bg-slate-900 p-1 border border-slate-800"
          >
            {(['ALL', 'Day', 'Night'] as const).map((shift) => (
              <button
                key={shift}
                type="button"
                onClick={() => setShiftFilter(shift)}
                className={`whitespace-nowrap shrink-0 rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  shiftFilter === shift
                    ? 'bg-sky-500/20 text-sky-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {shift === 'ALL' ? 'All Shifts' : `${shift} Shift`}
              </button>
            ))}
          </div>
        </div>
      </div>

      {summary.loggedDays === 0 ? (
        <div className="flex flex-col items-center justify-center py-10 text-center space-y-2">
          <p className="text-xs font-medium text-slate-300">
            No attendance batches recorded in the last 30 calendar days
            {shiftFilter !== 'ALL' ? ` for ${shiftFilter} Shift` : ''}.
          </p>
          <p className="text-[11px] text-slate-500">
            Log shift attendance in Attendance Logger or switch to Last 30 Recorded Days to inspect earlier shifts.
          </p>
          {windowMode === 'calendar30' && attendanceBatch.length > 0 && (
            <button
              type="button"
              onClick={() => setWindowMode('recorded30')}
              className="mt-1 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-sky-300 transition-colors"
            >
              View Last 30 Recorded Days
            </button>
          )}
        </div>
      ) : (
        <div className="w-full min-w-0 h-[260px]">
          <ResponsiveContainer
            width="100%"
            height="100%"
            minWidth={0}
            minHeight={240}
            initialDimension={{ width: 640, height: 260 }}
          >
            <LineChart
              data={chartData}
              margin={{ top: 10, right: 16, left: -12, bottom: 4 }}
            >
              <CartesianGrid stroke="#1E293B" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="shortDate"
                stroke="#64748B"
                tick={{ fill: '#94A3B8', fontSize: 11 }}
                tickLine={false}
                axisLine={{ stroke: '#334155' }}
                minTickGap={18}
              />
              <YAxis
                domain={[0, 100]}
                ticks={[0, 25, 50, 75, 90, 100]}
                stroke="#64748B"
                tick={{ fill: '#94A3B8', fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                tickFormatter={(v) => `${v}%`}
              />
              <ReferenceLine
                y={TARGET_EFFICIENCY_PCT}
                stroke="#10B981"
                strokeDasharray="4 4"
                strokeOpacity={0.65}
                label={{
                  value: 'Target 90%',
                  position: 'insideTopRight',
                  fill: '#10B981',
                  fontSize: 10,
                }}
              />
              <Tooltip
                cursor={{ stroke: '#38BDF8', strokeWidth: 1, strokeDasharray: '3 3' }}
                content={({ active, payload }) => {
                  if (!active || !payload || !payload.length) return null;
                  const pt = payload[0].payload as DailyEfficiencyPoint;
                  if (pt.efficiency === null) {
                    return (
                      <div className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-300 shadow-lg">
                        <div className="font-semibold text-white">{pt.date}</div>
                        <div className="text-slate-400">No shift attendance logged</div>
                      </div>
                    );
                  }
                  const effColor =
                    pt.efficiency >= 90
                      ? 'text-emerald-400'
                      : pt.efficiency >= 75
                      ? 'text-amber-400'
                      : 'text-rose-400';
                  return (
                    <div className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-200 shadow-lg space-y-1 tabular-nums">
                      <div className="font-semibold text-white">
                        {pt.date} · {pt.shiftsCount} shift{pt.shiftsCount === 1 ? '' : 's'}
                      </div>
                      <div className={`font-mono font-bold text-sm ${effColor}`}>
                        Efficiency: {pt.efficiency.toFixed(1)}%
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Present: <span className="text-emerald-300 font-semibold">{pt.present}</span> · Absent:{' '}
                        <span className="text-rose-300 font-semibold">{pt.absent}</span> · Total: {pt.total}
                      </div>
                    </div>
                  );
                }}
              />
              <Line
                type="monotone"
                dataKey="efficiency"
                name="Attendance Efficiency"
                stroke="#38BDF8"
                strokeWidth={2.5}
                connectNulls
                dot={{ r: 3.5, fill: '#38BDF8', stroke: '#0F172A', strokeWidth: 1.5 }}
                activeDot={{ r: 5.5, fill: '#10B981', stroke: '#FFFFFF', strokeWidth: 2 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
};
