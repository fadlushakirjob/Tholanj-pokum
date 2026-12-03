import React from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatCurrency } from '../utils/format';

interface MonthlyPoint {
  date: string;
  spent: number;
  cumulative?: number;
}

interface MonthlyChartProps {
  data: MonthlyPoint[];
  currency: string;
  title?: string;
}

export const MonthlyChart: React.FC<MonthlyChartProps> = ({
  data,
  currency,
  title = 'Monthly Spending Trend',
}) => {
  return (
    <div className="rounded-2xl border border-slate-200 dark:border-charcoal-700/80 bg-white dark:bg-charcoal-900/90 p-5">
      <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{title}</h3>
      {data.length === 0 ? (
        <div className="h-64 flex items-center justify-center text-xs text-slate-400">
          Add expenses to see your spending curve.
        </div>
      ) : (
        <div className="mt-4 h-64">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data}>
              <defs>
                <linearGradient id="tpEmeraldGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#242c33" opacity={0.4} />
              <XAxis dataKey="date" tick={{ fill: '#94a3b8', fontSize: 11 }} />
              <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} />
              <Tooltip
                formatter={(value: number) => formatCurrency(value, currency)}
                contentStyle={{
                  backgroundColor: '#14191d',
                  border: '1px solid #242c33',
                  borderRadius: '12px',
                  color: '#f8fafc',
                  fontSize: '12px',
                }}
              />
              <Area
                type="monotone"
                dataKey="cumulative"
                name="Cumulative Spent"
                stroke="#10b981"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#tpEmeraldGrad)"
              />
              <Area
                type="monotone"
                dataKey="spent"
                name="Daily Spent"
                stroke="#a3e635"
                strokeWidth={1.5}
                fillOpacity={0}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
};
