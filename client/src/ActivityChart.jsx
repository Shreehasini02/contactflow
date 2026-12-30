import React from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

export default function ActivityChart({ dailyCounts }) {
  return (
    <div className="chart-area" aria-hidden="true">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={dailyCounts} margin={{ top: 12, right: 12, bottom: 4, left: 0 }}>
          <CartesianGrid vertical={false} stroke="#e5e5e5" />
          <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#525252' }} />
          <YAxis allowDecimals={false} width={32} tick={{ fill: '#525252' }} />
          <Tooltip />
          <Bar dataKey="count" name="Submissions" fill="#171717" radius={[6, 6, 0, 0]} maxBarSize={44} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
