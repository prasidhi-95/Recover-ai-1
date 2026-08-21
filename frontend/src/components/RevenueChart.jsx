import { ResponsiveContainer, AreaChart, Area, CartesianGrid, XAxis, YAxis, Tooltip } from 'recharts';

export default function RevenueChart({ data }) {
  return (
    <div className="h-80 w-full rounded-2xl border border-slate-200 bg-white p-4 shadow-soft">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold text-slate-900">Revenue at Risk vs Recovered Revenue</h3>
          <p className="text-sm text-slate-500">Weekly payment recovery analysis</p>
        </div>
      </div>
      <ResponsiveContainer width="100%" height="85%">
        <AreaChart data={data}>
          <defs>
            <linearGradient id="riskGradient" x1="0" x2="0" y1="0" y2="1">
              <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.35} />
              <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.04} />
            </linearGradient>
            <linearGradient id="recoveredGradient" x1="0" x2="0" y1="0" y2="1">
              <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
              <stop offset="95%" stopColor="#10b981" stopOpacity={0.04} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis dataKey="day" stroke="#64748b" />
          <YAxis stroke="#64748b" tickFormatter={(value) => `₹${(value / 1000).toFixed(0)}k`} />
          <Tooltip formatter={(value) => [`₹${Number(value).toLocaleString('en-IN')}`, '']} />
          <Area type="monotone" dataKey="revenue_at_risk" stroke="#2563eb" fill="url(#riskGradient)" strokeWidth={3} />
          <Area type="monotone" dataKey="recovered_revenue" stroke="#10b981" fill="url(#recoveredGradient)" strokeWidth={3} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
