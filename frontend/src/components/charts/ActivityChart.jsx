import { useMemo } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { BarChart3 } from 'lucide-react';
import { EmptyState } from '@/components/common/EmptyState';
import { CHART_COLORS, formatCompact, hasActivity, toChartData } from '@/utils/chart';
import { formatMoney } from '@/utils/format';

const axisTick = { fontSize: 12, fill: CHART_COLORS.text };

// Deposits and withdrawals per day.
export function ActivityChart({ series }) {
  const data = useMemo(() => toChartData(series), [series]);

  if (!hasActivity(series)) {
    return <EmptyState icon={BarChart3} title="No transactions in this period" description="Deposits and withdrawals will appear here." className="border-0 py-10" />;
  }

  return (
    <div role="img" aria-label="Bar chart of deposits and withdrawals for each day" className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={CHART_COLORS.grid} />
          <XAxis dataKey="label" tick={axisTick} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={18} />
          <YAxis tick={axisTick} tickLine={false} axisLine={false} tickFormatter={formatCompact} width={48} />
          <Tooltip
            cursor={{ fill: '#F1F5F9' }}
            formatter={(value, name) => [formatMoney(Number(value).toFixed(2)), name]}
            contentStyle={{ borderRadius: 12, border: `1px solid ${CHART_COLORS.grid}`, fontSize: 13 }}
          />
          <Legend iconType="circle" wrapperStyle={{ fontSize: 13 }} />
          <Bar dataKey="Deposits" fill={CHART_COLORS.deposits} radius={[4, 4, 0, 0]} maxBarSize={26} />
          <Bar dataKey="Withdrawals" fill={CHART_COLORS.withdrawals} radius={[4, 4, 0, 0]} maxBarSize={26} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
