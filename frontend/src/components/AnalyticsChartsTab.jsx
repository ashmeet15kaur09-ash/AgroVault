import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

export default function AnalyticsChartsTab({ tempHistory, batches, farmers, analytics }) {
  const cropStockData = useMemo(() => {
    const totals = {};
    (batches || []).forEach((b) => {
      if (b.status !== 'DEPLETED' && b.quantityKg > 0) {
        totals[b.cropName] = (totals[b.cropName] || 0) + b.quantityKg;
      }
    });
    return Object.entries(totals).map(([crop, kg]) => ({
      crop,
      kg: Math.round(kg * 10) / 10,
    }));
  }, [batches]);

  const farmerEarningsData = useMemo(() => {
    return (farmers || []).map((f) => {
      const earned = Math.max(
        f.totalEarnings || 0,
        analytics?.farmerEarnings?.[f.id.toUpperCase()] || 0
      );
      return {
        name: f.name.split(' ')[0],
        earnings: Math.round(earned),
      };
    });
  }, [farmers, analytics]);

  return (
    <div className="space-y-4">
      {/* Live Room Temperature Line Chart */}
      <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-sky-300">Live Cold Room Temperatures (°C)</span>
          <span className="text-slate-400">Safe Limit: 6.0°C</span>
        </div>
        <div className="h-44 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={tempHistory} margin={{ top: 6, right: 8, left: -22, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="time" tick={{ fill: '#94a3b8', fontSize: 10 }} />
              <YAxis domain={[0, 12]} tick={{ fill: '#94a3b8', fontSize: 10 }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0f172a',
                  borderColor: '#334155',
                  fontSize: '12px',
                  borderRadius: '8px',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '11px' }} />
              <ReferenceLine y={6.0} stroke="#ef4444" strokeDasharray="4 4" />
              <Line type="monotone" dataKey="R001" stroke="#38bdf8" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="R002" stroke="#10b981" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="R003" stroke="#a855f7" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Stock by Crop Bar Chart */}
      <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
        <div className="text-xs font-semibold text-emerald-300">Available Produce Inventory (kg)</div>
        <div className="h-36 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={cropStockData} margin={{ top: 6, right: 8, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="crop" tick={{ fill: '#94a3b8', fontSize: 11 }} />
              <YAxis tick={{ fill: '#94a3b8', fontSize: 10 }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0f172a',
                  borderColor: '#334155',
                  fontSize: '12px',
                  borderRadius: '8px',
                }}
              />
              <Bar dataKey="kg" fill="#10b981" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Farmer Earnings Bar Chart */}
      <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
        <div className="text-xs font-semibold text-amber-300">Farmer Earnings (₹)</div>
        <div className="h-36 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={farmerEarningsData} margin={{ top: 6, right: 8, left: -8, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="name" tick={{ fill: '#94a3b8', fontSize: 11 }} />
              <YAxis tick={{ fill: '#94a3b8', fontSize: 10 }} />
              <Tooltip
                formatter={(v) => `₹${Number(v).toLocaleString('en-IN')}`}
                contentStyle={{
                  backgroundColor: '#0f172a',
                  borderColor: '#334155',
                  fontSize: '12px',
                  borderRadius: '8px',
                }}
              />
              <Bar dataKey="earnings" fill="#f59e0b" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
