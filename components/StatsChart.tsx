import React from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { GenerationStats } from '../types';

interface StatsChartProps {
  data: GenerationStats[];
}

const StatsChart: React.FC<StatsChartProps> = ({ data }) => {
  return (
    <div className="w-full h-full flex flex-col">
      <h3 className="text-xs font-bold text-slate-400 mb-2 uppercase tracking-widest">Прогресс</h3>
      <div className="flex-1 min-h-0">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="#334155" vertical={false} />
            <XAxis dataKey="generation" stroke="#64748b" fontSize={9} tickLine={false} axisLine={false} />
            <YAxis yAxisId="left" stroke="#64748b" fontSize={9} tickLine={false} axisLine={false} width={25} />
            <YAxis yAxisId="right" orientation="right" stroke="#f43f5e" fontSize={9} tickLine={false} axisLine={false} domain={[0, 4]} width={25} />
            <Tooltip 
              contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #334155', borderRadius: '6px', fontSize: '11px', padding: '8px' }}
            />
            <Legend wrapperStyle={{ fontSize: '10px', paddingTop: '5px' }} iconSize={8}/>
            
            <Line yAxisId="left" type="monotone" dataKey="bestFitness" stroke="#10b981" strokeWidth={2} dot={false} name="Фитнес" />
            <Line yAxisId="left" type="monotone" dataKey="maxDistance" stroke="#fbbf24" strokeWidth={2} strokeDasharray="2 2" dot={false} name="Дистанция (м)" />
            <Line yAxisId="left" type="monotone" dataKey="avgFitness" stroke="#3b82f6" strokeWidth={2} dot={false} name="Средний" />
            <Line yAxisId="right" type="monotone" dataKey="muscleForce" stroke="#f43f5e" strokeWidth={1} strokeDasharray="4 4" dot={false} name="Усилие" />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

export default StatsChart;