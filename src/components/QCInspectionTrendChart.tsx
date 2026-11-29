import React, { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ymd } from '../services/downtimeCalc';
import { QCInspectionRecord } from '../types/attendance';

interface QCInspectionTrendChartProps {
  logs: QCInspectionRecord[];
  onSwitchToManual?: () => void;
}

interface DailyQCTrendPoint {
  date: string;
  shortDate: string;
  passedInspections: number;
  rejectedInspections: number;
  holdInspections: number;
  totalInspections: number;
  passedSamples: number;
  defectSamples: number;
  samplesTested: number;
  stabilityPct: number | null;
}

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

export const QCInspectionTrendChart: React.FC<QCInspectionTrendChartProps> = ({
  logs,
  onSwitchToManual,
}) => {
  const [metricMode, setMetricMode] = useState<'inspections' | 'samples'>('inspections');
  const [shiftFilter, setShiftFilter] = useState<'ALL' | 'Day' | 'Night'>('ALL');
  const [windowMode, setWindowMode] = useState<'calendar30' | 'recorded30'>('calendar30');

  const { chartData, summary } = useMemo(() => {
    const byDate = new Map<
      string,
      {
        passedInspections: number;
        rejectedInspections: number;
        holdInspections: number;
        passedSamples: number;
        defectSamples: number;
        samplesTested: number;
      }
    >();

    for (const log of logs) {
      if (!log?.date) continue;
      if (shiftFilter !== 'ALL' && log.shift !== shiftFilter) continue;

      let bucket = byDate.get(log.date);
      if (!bucket) {
        bucket = {
          passedInspections: 0,
          rejectedInspections: 0,
          holdInspections: 0,
          passedSamples: 0,
          defectSamples: 0,
          samplesTested: 0,
        };
        byDate.set(log.date, bucket);
      }

      if (log.status === 'Passed') {
        bucket.passedInspections += 1;
      } else if (log.status === 'Rejected') {
        bucket.rejectedInspections += 1;
      } else {
        bucket.holdInspections += 1;
      }

      bucket.passedSamples += Number(log.passedCount) || 0;
      bucket.defectSamples += Number(log.defectsCount) || 0;
      bucket.samplesTested += Number(log.samplesTested) || 0;
    }

    const points: DailyQCTrendPoint[] = [];

    if (windowMode === 'calendar30') {
      const today = new Date();
      for (let offset = 29; offset >= 0; offset--) {
        const dt = new Date(today.getFullYear(), today.getMonth(), today.getDate() - offset);
        const iso = ymd(dt);
        const rec = byDate.get(iso);
        if (rec) {
          const totalInsp =
            rec.passedInspections + rec.rejectedInspections + rec.holdInspections;
          points.push({
            date: iso,
            shortDate: formatShortDate(iso),
            passedInspections: rec.passedInspections,
            rejectedInspections: rec.rejectedInspections,
            holdInspections: rec.holdInspections,
            totalInspections: totalInsp,
            passedSamples: rec.passedSamples,
            defectSamples: rec.defectSamples,
            samplesTested: rec.samplesTested,
            stabilityPct:
              totalInsp > 0
                ? Number(((rec.passedInspections / totalInsp) * 100).toFixed(1))
                : null,
          });
        } else {
          points.push({
            date: iso,
            shortDate: formatShortDate(iso),
            passedInspections: 0,
            rejectedInspections: 0,
            holdInspections: 0,
            totalInspections: 0,
            passedSamples: 0,
            defectSamples: 0,
            samplesTested: 0,
            stabilityPct: null,
          });
        }
      }
    } else {
      const sortedDates = Array.from(byDate.keys()).sort().slice(-30);
      for (const iso of sortedDates) {
        const rec = byDate.get(iso)!;
        const totalInsp =
          rec.passedInspections + rec.rejectedInspections + rec.holdInspections;
        points.push({
          date: iso,
          shortDate: formatShortDate(iso),
          passedInspections: rec.passedInspections,
          rejectedInspections: rec.rejectedInspections,
          holdInspections: rec.holdInspections,
          totalInspections: totalInsp,
          passedSamples: rec.passedSamples,
          defectSamples: rec.defectSamples,
          samplesTested: rec.samplesTested,
          stabilityPct:
            totalInsp > 0
              ? Number(((rec.passedInspections / totalInsp) * 100).toFixed(1))
              : null,
        });
      }
    }

    const activeDays = points.filter((p) => p.totalInspections > 0).length;
    const totalPassedInsp = points.reduce((acc, p) => acc + p.passedInspections, 0);
    const totalRejectedInsp = points.reduce((acc, p) => acc + p.rejectedInspections, 0);
    const totalHoldInsp = points.reduce((acc, p) => acc + p.holdInspections, 0);
    const totalInsp = totalPassedInsp + totalRejectedInsp + totalHoldInsp;
    const totalPassedSamples = points.reduce((acc, p) => acc + p.passedSamples, 0);
    const totalDefectSamples = points.reduce((acc, p) => acc + p.defectSamples, 0);
    const totalTestedSamples = points.reduce((acc, p) => acc + p.samplesTested, 0);

    const stabilityPct =
      metricMode === 'inspections'
        ? totalInsp > 0
          ? Number(((totalPassedInsp / totalInsp) * 100).toFixed(1))
          : 0
        : totalTestedSamples > 0
        ? Number(((totalPassedSamples / totalTestedSamples) * 100).toFixed(1))
        : 0;

    return {
      chartData: points,
      summary: {
        activeDays,
        totalPassedInsp,
        totalRejectedInsp,
        totalHoldInsp,
        totalInsp,
        totalPassedSamples,
        totalDefectSamples,
        totalTestedSamples,
        stabilityPct,
      },
    };
  }, [logs, metricMode, shiftFilter, windowMode]);

  const passedDataKey =
    metricMode === 'inspections' ? 'passedInspections' : 'passedSamples';
  const rejectedDataKey =
    metricMode === 'inspections' ? 'rejectedInspections' : 'defectSamples';

  return (
    <section
      aria-label="Passed vs Rejected QC Inspections Trend"
      className="rounded-xl border border-slate-800 bg-slate-950 p-4 space-y-4"
    >
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 border-b border-slate-800/80 pb-3">
        <div className="space-y-1">
          <h3 className="text-sm font-semibold text-white">
            Passed vs. Rejected Quality Inspections Trend
          </h3>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 tabular-nums">
            <span>
              {windowMode === 'calendar30' ? 'Last 30 Calendar Days' : 'Latest 30 Logged Days'}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {summary.activeDays} day{summary.activeDays === 1 ? '' : 's'} inspected
            </span>
            {summary.totalInsp > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-emerald-400 font-semibold">
                  Passed:{' '}
                  {metricMode === 'inspections'
                    ? summary.totalPassedInsp
                    : summary.totalPassedSamples}
                </span>
                <span aria-hidden="true">·</span>
                <span className="text-rose-400 font-semibold">
                  {metricMode === 'inspections'
                    ? `Rejected: ${summary.totalRejectedInsp}`
                    : `Defects: ${summary.totalDefectSamples}`}
                </span>
                <span aria-hidden="true">·</span>
                <span className="text-slate-200 font-semibold">
                  Stability: {summary.stabilityPct.toFixed(1)}%
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Metric view mode"
            className="flex items-center gap-1 rounded-lg bg-slate-900 p-1 border border-slate-800"
          >
            <button
              type="button"
              onClick={() => setMetricMode('inspections')}
              className={`whitespace-nowrap shrink-0 rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                metricMode === 'inspections'
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Inspections
            </button>
            <button
              type="button"
              onClick={() => setMetricMode('samples')}
              className={`whitespace-nowrap shrink-0 rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                metricMode === 'samples'
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Samples
            </button>
          </div>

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
              Last 30 Logged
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
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {shift === 'ALL' ? 'All Shifts' : `${shift} Shift`}
              </button>
            ))}
          </div>
        </div>
      </div>

      {summary.totalInsp === 0 ? (
        <div className="flex flex-col items-center justify-center py-10 text-center space-y-2">
          <p className="text-xs font-medium text-slate-300">
            No QC inspections recorded in the last 30 calendar days
            {shiftFilter !== 'ALL' ? ` for ${shiftFilter} Shift` : ''}.
          </p>
          <p className="text-[11px] text-slate-500">
            Log an inspection or switch to Last 30 Logged days to review earlier quality stability history.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            {windowMode === 'calendar30' && logs.length > 0 && (
              <button
                type="button"
                onClick={() => setWindowMode('recorded30')}
                className="rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-emerald-300 transition-colors"
              >
                View Last 30 Logged Days
              </button>
            )}
            {onSwitchToManual && (
              <button
                type="button"
                onClick={onSwitchToManual}
                className="rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-white transition-colors"
              >
                Log First Inspection
              </button>
            )}
          </div>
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
                allowDecimals={false}
                stroke="#64748B"
                tick={{ fill: '#94A3B8', fontSize: 11 }}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip
                cursor={{ stroke: '#475569', strokeWidth: 1, strokeDasharray: '3 3' }}
                content={({ active, payload }) => {
                  if (!active || !payload || !payload.length) return null;
                  const pt = payload[0].payload as DailyQCTrendPoint;
                  return (
                    <div className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-200 shadow-lg space-y-1 tabular-nums">
                      <div className="font-semibold text-white">
                        {pt.date} · {pt.totalInspections} inspection
                        {pt.totalInspections === 1 ? '' : 's'}
                      </div>
                      {pt.totalInspections === 0 ? (
                        <div className="text-slate-400">No QC inspections logged</div>
                      ) : (
                        <>
                          <div className="flex items-center justify-between gap-4">
                            <span className="text-emerald-400 font-semibold">
                              Passed Inspections:
                            </span>
                            <span className="font-mono font-bold text-emerald-300">
                              {pt.passedInspections}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-4">
                            <span className="text-rose-400 font-semibold">
                              Rejected Inspections:
                            </span>
                            <span className="font-mono font-bold text-rose-300">
                              {pt.rejectedInspections}
                            </span>
                          </div>
                          {pt.holdInspections > 0 && (
                            <div className="flex items-center justify-between gap-4">
                              <span className="text-amber-400 font-semibold">
                                On Hold:
                              </span>
                              <span className="font-mono font-bold text-amber-300">
                                {pt.holdInspections}
                              </span>
                            </div>
                          )}
                          <div className="pt-1 border-t border-slate-800 text-[11px] text-slate-400">
                            Samples: <span className="text-emerald-300">{pt.passedSamples}</span>{' '}
                            passed · <span className="text-rose-300">{pt.defectSamples}</span>{' '}
                            defects ({pt.samplesTested} tested)
                          </div>
                        </>
                      )}
                    </div>
                  );
                }}
              />
              <Legend
                wrapperStyle={{ fontSize: '11px', color: '#CBD5E1', paddingTop: '6px' }}
              />
              <Line
                type="monotone"
                dataKey={passedDataKey}
                name={metricMode === 'inspections' ? 'Passed Inspections' : 'Passed Samples'}
                stroke="#10B981"
                strokeWidth={2.5}
                dot={{ r: 3, fill: '#10B981', stroke: '#0F172A', strokeWidth: 1.5 }}
                activeDot={{ r: 5.5, fill: '#10B981', stroke: '#FFFFFF', strokeWidth: 2 }}
              />
              <Line
                type="monotone"
                dataKey={rejectedDataKey}
                name={metricMode === 'inspections' ? 'Rejected Inspections' : 'Defect Samples'}
                stroke="#F43F5E"
                strokeWidth={2.5}
                dot={{ r: 3, fill: '#F43F5E', stroke: '#0F172A', strokeWidth: 1.5 }}
                activeDot={{ r: 5.5, fill: '#F43F5E', stroke: '#FFFFFF', strokeWidth: 2 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
};
