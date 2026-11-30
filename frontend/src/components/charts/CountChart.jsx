import { useMemo } from 'react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Activity } from 'lucide-react';
import { EmptyState } from '@/components/common/EmptyState';
import { CHART_COLORS, hasActivity, toChartData } from '@/utils/chart';

const axisTick = { fontSize: 12, fill: CHART_COLORS.text };

// Number of transactions per day.
export function CountChart({ series }) {
  const data = useMemo(() => toChartData(series), [series]);

  if (!hasActivity(series)) {
    return <EmptyState icon={Activity} title="No activity in this period" description="The number of transactions per day will appear here." className="border-0 py-10" />;
  }

  return (
    <div role="img" aria-label="Line chart of the number of transactions for each day" className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={CHART_COLORS.grid} />
          <XAxis dataKey="label" tick={axisTick} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={18} />
          <YAxis tick={axisTick} tickLine={false} axisLine={false} allowDecimals={false} width={32} />
          <Tooltip contentStyle={{ borderRadius: 12, border: `1px solid ${CHART_COLORS.grid}`, fontSize: 13 }} />
          <Line type="monotone" dataKey="Transactions" stroke={CHART_COLORS.count} strokeWidth={2.5} dot={{ r: 3, fill: CHART_COLORS.count }} activeDot={{ r: 5 }} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
