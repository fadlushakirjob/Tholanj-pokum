import React from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { formatCurrency } from '../utils/format';

interface CategorySlice {
  name: string;
  color: string;
  value?: number;
  amount?: number;
}

interface CategoryChartProps {
  data: CategorySlice[];
  currency: string;
  title?: string;
}

export const CategoryChart: React.FC<CategoryChartProps> = ({
  data,
  currency,
  title = 'Category Spending',
}) => {
  const normalized = data.map((d) => ({
    name: d.name,
    color: d.color || '#10b981',
    value: d.value ?? d.amount ?? 0,
  }));

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-charcoal-700/80 bg-white dark:bg-charcoal-900/90 p-5">
      <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{title}</h3>
      {normalized.length === 0 ? (
        <div className="h-64 flex items-center justify-center text-xs text-slate-400">
          No category spending recorded for this period.
        </div>
      ) : (
        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={normalized}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={52}
                  outerRadius={82}
                  paddingAngle={3}
                >
                  {normalized.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} stroke="none" />
                  ))}
                </Pie>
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
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
            {normalized.map((item) => (
              <div key={item.name} className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="h-2.5 w-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="truncate text-slate-700 dark:text-slate-300">{item.name}</span>
                </div>
                <span className="font-semibold tabular-nums text-slate-900 dark:text-white">
                  {formatCurrency(item.value, currency)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
