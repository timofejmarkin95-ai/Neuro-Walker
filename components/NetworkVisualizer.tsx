import React, { useState, useEffect } from 'react';
import { NeuralNetwork } from '../simulation/NeuralNetwork';

interface NetworkVisualizerProps {
  brain: NeuralNetwork | null;
}

const inputLabels = [
  "Torso ∠", "Torso ω", "L Leg ∠", "R Leg ∠", "L Shin ∠", "R Shin ∠", "Height", "Osc Sin", "Osc Cos",
  "Vel X", "Vel Y", "L Shin ω", "R Shin ω", "Tgt Dist X", "Tgt Dist Y", 
  "L Arm ∠", "R Arm ∠", "L Farm ∠", "R Farm ∠", "L Touch", "R Touch"
];
const outputLabels = [
  "L Hip Len", "R Hip Len", "L Knee Len", "R Knee Len",
  "L Hip Stiff", "R Hip Stiff", "L Knee Stiff", "R Knee Stiff",
  "L Shld Len", "R Shld Len", "L Elb Len", "R Elb Len",
  "L Shld Stf", "R Shld Stf", "L Elb Stf", "R Elb Stf"
];

const NetworkVisualizer: React.FC<NetworkVisualizerProps> = ({ brain }) => {
  const [activeTab, setActiveTab] = useState<'view' | 'edit'>('view');
  const [editLayer, setEditLayer] = useState<'IH' | 'HO'>('IH');
  
  // Local state for editing weights
  const [localWeightsIH, setLocalWeightsIH] = useState<number[][]>([]);
  const [localWeightsHO, setLocalWeightsHO] = useState<number[][]>([]);

  // Sync local state when entering edit mode or brain changes (if not editing)
  useEffect(() => {
    if (brain && activeTab === 'view') {
        // Only update local state from brain when in view mode
    }
  }, [brain, activeTab]);

  // Init edit state
  const handleStartEdit = () => {
    if (brain) {
        setLocalWeightsIH(brain.weightsIH.map(row => [...row]));
        setLocalWeightsHO(brain.weightsHO.map(row => [...row]));
        setActiveTab('edit');
    }
  };

  const handleApply = () => {
    if (brain) {
        // Apply local weights to the actual brain object (mutation)
        for(let i=0; i<localWeightsIH.length; i++) {
            for(let j=0; j<localWeightsIH[i].length; j++) {
                brain.weightsIH[i][j] = localWeightsIH[i][j];
            }
        }
        for(let i=0; i<localWeightsHO.length; i++) {
            for(let j=0; j<localWeightsHO[i].length; j++) {
                brain.weightsHO[i][j] = localWeightsHO[i][j];
            }
        }
        setActiveTab('view');
    }
  };

  const updateWeight = (layer: 'IH' | 'HO', i: number, j: number, val: number) => {
      if (layer === 'IH') {
          const newWeights = [...localWeightsIH];
          newWeights[i] = [...newWeights[i]];
          newWeights[i][j] = val;
          setLocalWeightsIH(newWeights);
      } else {
          const newWeights = [...localWeightsHO];
          newWeights[i] = [...newWeights[i]];
          newWeights[i][j] = val;
          setLocalWeightsHO(newWeights);
      }
  };

  if (!brain) return <div className="text-slate-500 text-[10px] p-2 text-center">Нет данных</div>;

  // --- VIEW MODE ---
  const width = 240; 
  const height = 150;
  const padding = 15;
  const layerGap = (width - 2 * padding) / 2; 

  const getNodes = (count: number, colIndex: number, values: number[]) => {
    const x = padding + colIndex * layerGap;
    const availableHeight = height - 2 * padding;
    const step = count > 1 ? availableHeight / (count - 1) : 0;
    const startY = count > 1 ? padding : height / 2;
    
    return Array.from({ length: count }).map((_, i) => ({
      x,
      y: startY + (count > 1 ? i * step : 0),
      id: `${colIndex}-${i}`,
      colIndex,
      value: values[i] || 0
    }));
  };

  const inputNodes = getNodes(brain.inputNodes, 0, brain.lastInputs);
  const hiddenNodes = getNodes(brain.hiddenNodes, 1, brain.lastHidden);
  const outputNodes = getNodes(brain.outputNodes, 2, brain.lastOutputs);

  const getNodeColor = (val: number) => {
    const intensity = Math.min(Math.abs(val), 1);
    if (val > 0) return `rgba(16, 185, 129, ${0.4 + intensity * 0.6})`; // Green
    return `rgba(244, 63, 94, ${0.4 + intensity * 0.6})`; // Red
  };

  return (
    <div className="w-full flex flex-col h-full max-h-[400px]">
      <div className="flex justify-between items-center mb-2">
          <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest">Мозг</h3>
          <div className="flex bg-slate-800 rounded p-0.5">
              <button 
                onClick={() => setActiveTab('view')}
                className={`px-2 py-0.5 text-[10px] rounded transition-colors ${activeTab === 'view' ? 'bg-slate-600 text-white' : 'text-slate-400 hover:text-white'}`}
              >
                  Обзор
              </button>
              <button 
                onClick={handleStartEdit}
                className={`px-2 py-0.5 text-[10px] rounded transition-colors ${activeTab === 'edit' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'}`}
              >
                  Редактор
              </button>
          </div>
      </div>

      {activeTab === 'view' ? (
          <div className="flex-1 flex justify-center items-center min-h-0">
            {/* SVG width/height 100% + viewBox makes it responsive within flex container */}
            <svg width="100%" height="100%" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="xMidYMid meet" className="overflow-visible">
                {/* Connections Input -> Hidden */}
                {brain.weightsIH.map((row, i) => 
                row.map((weight, j) => {
                    const opacity = Math.min(Math.abs(weight), 1) * 0.6 + 0.1;
                    const color = weight > 0 ? '#10b981' : '#f43f5e';
                    const thickness = Math.abs(weight) * 2;
                    if (thickness < 0.1) return null;
                    return (
                    <line key={`ih-${i}-${j}`} x1={inputNodes[i].x} y1={inputNodes[i].y} x2={hiddenNodes[j].x} y2={hiddenNodes[j].y} stroke={color} strokeWidth={thickness} opacity={opacity} />
                    );
                })
                )}
                {/* Connections Hidden -> Output */}
                {brain.weightsHO.map((row, i) => 
                row.map((weight, j) => {
                    const opacity = Math.min(Math.abs(weight), 1) * 0.6 + 0.1;
                    const color = weight > 0 ? '#10b981' : '#f43f5e';
                    const thickness = Math.abs(weight) * 2;
                    if (thickness < 0.1) return null;
                    return (
                    <line key={`ho-${i}-${j}`} x1={hiddenNodes[i].x} y1={hiddenNodes[i].y} x2={outputNodes[j].x} y2={outputNodes[j].y} stroke={color} strokeWidth={thickness} opacity={opacity} />
                    );
                })
                )}
                {/* Nodes and Labels */}
                {[...inputNodes, ...hiddenNodes, ...outputNodes].map(node => {
                    const radius = 2 + Math.abs(node.value) * 6; // Radius between 2 and 8
                    const color = getNodeColor(node.value);
                    const isPositive = node.value > 0;
                    
                    // Label positioning logic
                    let textX = node.x;
                    let textY = node.y;
                    let anchor: "start" | "middle" | "end" | "inherit" = "middle";
                    
                    if (node.colIndex === 0) {
                      textX -= 10;
                      textY += 2;
                      anchor = "end";
                    } else if (node.colIndex === 2) {
                      textX += 10;
                      textY += 2;
                      anchor = "start";
                    } else {
                      textY -= (radius + 4);
                    }

                    return (
                        <g key={node.id}>
                            {/* Glow for positive activation */}
                            {isPositive && (
                                <circle cx={node.x} cy={node.y} r={radius + 4} fill={color} stroke="none" filter="blur(4px)" opacity={0.6} />
                            )}
                            {/* Main Circle */}
                            <circle cx={node.x} cy={node.y} r={radius} fill={color} stroke="#1e293b" strokeWidth={0.5} />
                            
                            {/* Value Label */}
                            <text 
                              x={textX} 
                              y={textY} 
                              fontSize="6" 
                              fill="#94a3b8" 
                              textAnchor={anchor}
                              style={{ pointerEvents: 'none' }}
                            >
                              {node.value.toFixed(2)}
                            </text>

                            <title>{node.value.toFixed(3)}</title>
                        </g>
                    );
                })}
                {/* Text Labels */}
                <text x={padding} y={height + 15} fill="#64748b" fontSize="9" textAnchor="middle">Вход</text>
                <text x={width/2} y={height + 15} fill="#64748b" fontSize="9" textAnchor="middle">Скрытые</text>
                <text x={width - padding} y={height + 15} fill="#64748b" fontSize="9" textAnchor="middle">Выход</text>
            </svg>
          </div>
      ) : (
          <div className="flex flex-col flex-1 min-h-0">
             {/* Editor Subtabs */}
             <div className="flex gap-2 mb-2 border-b border-slate-700/50 pb-1">
                 <button 
                    onClick={() => setEditLayer('IH')}
                    className={`text-[10px] font-mono px-2 py-1 rounded ${editLayer === 'IH' ? 'bg-slate-700 text-white' : 'text-slate-500 hover:text-slate-300'}`}
                 >
                     Входы ({localWeightsIH.length}x{localWeightsIH[0]?.length})
                 </button>
                 <button 
                    onClick={() => setEditLayer('HO')}
                    className={`text-[10px] font-mono px-2 py-1 rounded ${editLayer === 'HO' ? 'bg-slate-700 text-white' : 'text-slate-500 hover:text-slate-300'}`}
                 >
                     Выходы ({localWeightsHO.length}x{localWeightsHO[0]?.length})
                 </button>
             </div>

             {/* Scrollable Inputs */}
             <div className="flex-1 overflow-y-auto pr-1 space-y-2 bg-slate-900/50 p-2 rounded border border-slate-700/30">
                 {editLayer === 'IH' && localWeightsIH.map((row, i) => (
                     <div key={`input-row-${i}`} className="mb-3">
                         <div className="text-[10px] font-bold text-blue-400 mb-1 sticky top-0 bg-slate-900/90 py-1 z-10">
                             {inputLabels[i] || `Input ${i}`} → Hidden
                         </div>
                         {row.map((val, j) => (
                             <div key={`w-ih-${i}-${j}`} className="flex items-center gap-2 mb-1">
                                 <span className="text-[9px] text-slate-500 w-4 font-mono">H{j}</span>
                                 <input 
                                    type="range" min="-2" max="2" step="0.05" 
                                    value={val}
                                    onChange={(e) => updateWeight('IH', i, j, parseFloat(e.target.value))}
                                    className="flex-1 h-1 bg-slate-700 rounded-full appearance-none accent-blue-500"
                                 />
                                 <input 
                                    type="number" 
                                    value={val.toFixed(2)}
                                    onChange={(e) => updateWeight('IH', i, j, parseFloat(e.target.value))}
                                    className="w-10 bg-slate-800 border border-slate-700 text-[9px] text-right rounded px-1 text-slate-200"
                                 />
                             </div>
                         ))}
                     </div>
                 ))}

                 {editLayer === 'HO' && localWeightsHO.map((row, i) => (
                     <div key={`hidden-row-${i}`} className="mb-3">
                        <div className="text-[10px] font-bold text-emerald-400 mb-1 sticky top-0 bg-slate-900/90 py-1 z-10">
                             Hidden {i} → Output
                         </div>
                         {row.map((val, j) => (
                             <div key={`w-ho-${i}-${j}`} className="flex items-center gap-2 mb-1">
                                 <span className="text-[9px] text-slate-500 w-12 truncate font-mono" title={outputLabels[j]}>{outputLabels[j] || `Out ${j}`}</span>
                                 <input 
                                    type="range" min="-2" max="2" step="0.05" 
                                    value={val}
                                    onChange={(e) => updateWeight('HO', i, j, parseFloat(e.target.value))}
                                    className="flex-1 h-1 bg-slate-700 rounded-full appearance-none accent-emerald-500"
                                 />
                                 <input 
                                    type="number" 
                                    value={val.toFixed(2)}
                                    onChange={(e) => updateWeight('HO', i, j, parseFloat(e.target.value))}
                                    className="w-10 bg-slate-800 border border-slate-700 text-[9px] text-right rounded px-1 text-slate-200"
                                 />
                             </div>
                         ))}
                     </div>
                 ))}
             </div>

             <button 
                onClick={handleApply}
                className="mt-2 w-full py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded shadow-lg transition-colors"
             >
                 Применить изменения
             </button>
          </div>
      )}
    </div>
  );
};

export default NetworkVisualizer;