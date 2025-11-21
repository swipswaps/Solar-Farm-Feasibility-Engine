import React from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  Legend
} from 'recharts';
import { IrradianceDataPoint } from '../types';

interface IrradianceChartProps {
  data: IrradianceDataPoint[];
}

export const IrradianceChart: React.FC<IrradianceChartProps> = ({ data }) => {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
          <XAxis dataKey="month" stroke="#94a3b8" tick={{ fontSize: 12 }} />
          <YAxis stroke="#94a3b8" tick={{ fontSize: 12 }} label={{ value: 'kWh/m²/day', angle: -90, position: 'insideLeft', fill: '#94a3b8' }} />
          <Tooltip 
            contentStyle={{ backgroundColor: '#1e293b', borderColor: '#475569', color: '#f1f5f9' }}
            itemStyle={{ color: '#fbbf24' }}
          />
          <Line type="monotone" dataKey="kwh" stroke="#fbbf24" strokeWidth={3} dot={{ fill: '#fbbf24' }} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
};

interface OutputChartProps {
  data: IrradianceDataPoint[];
}

export const OutputChart: React.FC<OutputChartProps> = ({ data }) => {
    // Simulate energy production based on irradiance (simplified calculation)
    const productionData = data.map(d => ({
        month: d.month,
        production: Math.round(d.kwh * 30 * 0.75 * 100) // arbitrary scale factor for visualization
    }));

    return (
        <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
            <BarChart data={productionData} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
            <XAxis dataKey="month" stroke="#94a3b8" tick={{ fontSize: 12 }} />
            <YAxis stroke="#94a3b8" tick={{ fontSize: 12 }} />
            <Tooltip 
                contentStyle={{ backgroundColor: '#1e293b', borderColor: '#475569', color: '#f1f5f9' }}
                cursor={{ fill: '#334155', opacity: 0.4 }}
            />
            <Legend />
            <Bar dataKey="production" name="Est. Output (MWh)" fill="#3b82f6" radius={[4, 4, 0, 0]} />
            </BarChart>
        </ResponsiveContainer>
        </div>
    );
};
