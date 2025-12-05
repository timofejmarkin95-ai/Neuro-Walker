import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Simulator } from './simulation/EvolutionSimulator';
import { NeuralNetwork } from './simulation/NeuralNetwork';
import { SimulationConfig, GenerationStats, ChatMessage } from './types';
import StatsChart from './components/StatsChart';
import NetworkVisualizer from './components/NetworkVisualizer';
import { generateCoachAdvice } from './services/geminiService';

// --- Sidebar Components ---

const SettingsPanel = React.memo(({ config, onConfigChange, onSave, onLoad }: {
  config: SimulationConfig;
  onConfigChange: (key: keyof SimulationConfig, value: number) => void;
  onSave: () => void;
  onLoad: () => void;
}) => (
  <div className="bg-slate-800/40 rounded-xl p-4 border border-slate-700/50">
    <h2 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-4 flex items-center gap-2">
      <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse"></span>
      Параметры симуляции
    </h2>
    
    <div className="space-y-4">
        <div className="space-y-1">
          <div className="flex justify-between text-xs font-mono">
            <span>Скорость</span>
            <span className="text-blue-400">x{config.simulationSpeed}</span>
          </div>
          <input type="range" min="1" max="100" step="1" value={config.simulationSpeed} onChange={(e) => onConfigChange('simulationSpeed', parseInt(e.target.value))} className="w-full h-1.5 bg-slate-700 rounded-full appearance-none accent-blue-500 cursor-pointer"/>
        </div>

        <div className="space-y-1">
          <div className="flex justify-between text-xs font-mono">
            <span>Мутация</span>
            <span className="text-purple-400">{(config.mutationRate * 100).toFixed(0)}%</span>
          </div>
          <input type="range" min="0.01" max="1.0" step="0.01" value={config.mutationRate} onChange={(e) => onConfigChange('mutationRate', parseFloat(e.target.value))} className="w-full h-1.5 bg-slate-700 rounded-full appearance-none accent-purple-500 cursor-pointer"/>
        </div>

        <div className="space-y-1">
          <div className="flex justify-between text-xs font-mono">
            <span>Гравитация</span>
            <span className="text-orange-400">{config.gravity.toFixed(1)}</span>
          </div>
          <input type="range" min="0.1" max="3" step="0.1" value={config.gravity} onChange={(e) => onConfigChange('gravity', parseFloat(e.target.value))} className="w-full h-1.5 bg-slate-700 rounded-full appearance-none accent-orange-500 cursor-pointer"/>
        </div>

        <div className="space-y-1">
          <div className="flex justify-between text-xs font-mono">
            <span>Длительность</span>
            <span className="text-emerald-400">{config.generationDuration}</span>
          </div>
          <input type="range" min="500" max="3000" step="100" value={config.generationDuration} onChange={(e) => onConfigChange('generationDuration', parseInt(e.target.value))} className="w-full h-1.5 bg-slate-700 rounded-full appearance-none accent-emerald-500 cursor-pointer"/>
        </div>

        {/* Advanced Params */}
         <div className="space-y-1">
          <div className="flex justify-between text-xs font-mono">
            <span>Сила мышц</span>
            <span className="text-red-400">x{config.muscleStrength?.toFixed(1) || '1.0'}</span>
          </div>
          <input type="range" min="0.5" max="3.0" step="0.1" value={config.muscleStrength || 1.0} onChange={(e) => onConfigChange('muscleStrength', parseFloat(e.target.value))} className="w-full h-1.5 bg-slate-700 rounded-full appearance-none accent-red-500 cursor-pointer"/>
        </div>

        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-700/50 mt-2">
          <button onClick={onSave} className="py-2 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/50 rounded text-xs font-bold transition-colors text-emerald-400 flex items-center justify-center gap-1">
            <span>💾</span> Сохранить
          </button>
          <button onClick={onLoad} className="py-2 bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/50 rounded text-xs font-bold transition-colors text-blue-400 flex items-center justify-center gap-1">
            <span>📂</span> Загрузить
          </button>
        </div>
    </div>
  </div>
));

const StatsPanel = React.memo(({ stats }: { stats: GenerationStats }) => (
  <div className="grid grid-cols-3 gap-2">
    <div className="bg-slate-800/40 border border-slate-700/50 rounded-xl p-3 shadow-sm text-center">
      <div className="text-slate-500 text-[9px] uppercase font-bold tracking-wider">Поколение</div>
      <div className="text-xl font-mono text-white mt-0.5">{stats.generation}</div>
    </div>
    <div className="bg-slate-800/40 border border-slate-700/50 rounded-xl p-3 shadow-sm text-center">
      <div className="text-slate-500 text-[9px] uppercase font-bold tracking-wider">Рекорд</div>
      <div className="text-xl font-mono text-emerald-400 mt-0.5">{stats.bestFitness.toFixed(1)}m</div>
    </div>
     <div className="bg-slate-800/40 border border-slate-700/50 rounded-xl p-3 shadow-sm text-center">
      <div className="text-slate-500 text-[9px] uppercase font-bold tracking-wider">Живые</div>
      <div className="text-xl font-mono text-blue-400 mt-0.5">{stats.aliveCount}</div>
    </div>
  </div>
));

const ChatPanel = React.memo(({ history, input, isLoading, onInputChange, onSubmit }: {
  history: ChatMessage[];
  input: string;
  isLoading: boolean;
  onInputChange: (val: string) => void;
  onSubmit: (e: React.FormEvent) => void;
}) => (
  <div className="flex flex-col h-[300px] bg-slate-800/40 border border-slate-700/50 rounded-xl overflow-hidden mt-2">
     <div className="p-3 border-b border-slate-700/50 flex justify-between items-center bg-slate-900/30">
        <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2">
          <span className="text-base">🧬</span> Bio-Coach AI
        </h3>
     </div>
     <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {history.length === 0 && (
          <div className="text-center text-slate-500 text-[10px] mt-4 px-4 leading-relaxed">
            Привет! Я ваш AI-ассистент. Я могу управлять параметрами симуляции. Попроси меня изменить гравитацию или мутацию!
          </div>
        )}
        {history.map(msg => (
          <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
             <div className={`max-w-[90%] p-2 rounded-lg text-[10px] leading-relaxed ${
               msg.role === 'user' 
                 ? 'bg-blue-600 text-white rounded-br-none' 
                 : 'bg-slate-700/50 text-slate-200 rounded-bl-none border border-slate-600/50'
             }`}>
               {msg.text}
             </div>
          </div>
        ))}
        {isLoading && (
          <div className="flex justify-start">
             <div className="bg-slate-700/30 p-2 rounded-lg rounded-bl-none flex gap-1">
                <span className="w-1 h-1 bg-slate-400 rounded-full animate-bounce"></span>
                <span className="w-1 h-1 bg-slate-400 rounded-full animate-bounce delay-75"></span>
                <span className="w-1 h-1 bg-slate-400 rounded-full animate-bounce delay-150"></span>
             </div>
          </div>
        )}
     </div>
     <form onSubmit={onSubmit} className="p-2 bg-slate-900/30 border-t border-slate-700/50 flex gap-2">
        <input 
          type="text" 
          value={input}
          onChange={(e) => onInputChange(e.target.value)}
          placeholder="Спросить AI..."
          className="flex-1 bg-slate-900 border border-slate-700 rounded px-2 py-1.5 text-[10px] text-white focus:outline-none focus:border-blue-500"
        />
        <button 
          type="submit" 
          disabled={isLoading || !input.trim()}
          className="bg-blue-600 hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed text-white px-2 py-1.5 rounded transition-colors"
        >
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-3 h-3">
            <path d="M3.105 2.289a.75.75 0 00-.826.95l1.414 4.925A1.5 1.5 0 004.846 9.25h8.038a.75.75 0 010 1.5H4.846a1.5 1.5 0 00-1.153 1.086l-1.414 4.925a.75.75 0 00.826.95 28.89 28.89 0 0015.293-7.154.75.75 0 000-1.115A28.897 28.897 0 003.105 2.289z" />
          </svg>
        </button>
     </form>
  </div>
));

// --- Main App Component ---

const App: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const simulatorRef = useRef<Simulator | null>(null);

  // Simulation State
  const [config, setConfig] = useState<SimulationConfig>({
    populationSize: 40,
    mutationRate: 0.05,
    simulationSpeed: 5,
    gravity: 1.0,
    generationDuration: 1000,
    airFriction: 0.05,
    muscleStrength: 1.0
  });

  const [stats, setStats] = useState<GenerationStats>({
    generation: 1,
    bestFitness: 0,
    avgFitness: 0,
    maxDistance: 0,
    aliveCount: 0,
    bestCreatureId: '',
    muscleForce: 0
  });

  const [historyStats, setHistoryStats] = useState<GenerationStats[]>([]);
  const [bestBrain, setBestBrain] = useState<NeuralNetwork | null>(null);

  // Chat State
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [isChatLoading, setIsChatLoading] = useState(false);

  // Initialize Simulation
  useEffect(() => {
    if (!canvasRef.current || simulatorRef.current) return;

    // Canvas size should track the container now, but initially setting to window for simplicity
    // The resize handler will fix it
    const canvas = canvasRef.current;
    canvas.width = canvas.parentElement?.clientWidth || window.innerWidth;
    canvas.height = canvas.parentElement?.clientHeight || window.innerHeight;

    const sim = new Simulator(canvas, config, (newStats, brain) => {
      setStats(newStats);
      setHistoryStats(prev => {
        const newHistory = [...prev, newStats];
        if (newHistory.length > 50) return newHistory.slice(newHistory.length - 50);
        return newHistory;
      });
      setBestBrain(brain.clone());
    });

    simulatorRef.current = sim;
    sim.start();

    return () => {
      sim.destroy();
      simulatorRef.current = null;
    }
  }, []);

  // Handle Resize for flexible layout
  useEffect(() => {
    const handleResize = () => {
      if (canvasRef.current && simulatorRef.current) {
        const parent = canvasRef.current.parentElement;
        if (parent) {
             simulatorRef.current.resize(parent.clientWidth, parent.clientHeight);
        }
      }
    };
    window.addEventListener('resize', handleResize);
    handleResize(); // Initial sizing
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Sync Config
  useEffect(() => {
    if (simulatorRef.current) {
      simulatorRef.current.updateConfig(config);
    }
  }, [config]);

  const handleConfigChange = useCallback((key: keyof SimulationConfig, value: number) => {
    setConfig(prev => ({ ...prev, [key]: value }));
  }, []);

  const handleSaveBrain = useCallback(() => {
    if (bestBrain) {
        const genKey = `bestCreatureBrain_gen_${stats.generation}`;
        // Save to specific generation key
        bestBrain.save(genKey);
        // Save to default key for easy loading
        bestBrain.save('bestCreatureBrain');
        alert(`Мозг сохранен!\nТекущий: bestCreatureBrain\nАрхив: ${genKey}`);
    }
  }, [bestBrain, stats.generation]);

  const handleLoadBrain = useCallback(() => {
    const brain = NeuralNetwork.load('bestCreatureBrain');
    if (brain && simulatorRef.current) {
        simulatorRef.current.loadBrain(brain);
        alert("Мозг загружен, новая популяция создана!");
    } else {
        alert("Сохранение не найдено.");
    }
  }, []);

  const handleChatSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || isChatLoading) return;

    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      text: chatInput,
      timestamp: Date.now()
    };

    setChatHistory(prev => [...prev, userMsg]);
    setChatInput('');
    setIsChatLoading(true);

    const historyText = chatHistory.slice(-5).map(m => `${m.role}: ${m.text}`).join('\n');
    const response = await generateCoachAdvice(stats, config, userMsg.text, historyText);

    if (response.configUpdates) {
      setConfig(prev => ({ ...prev, ...response.configUpdates }));
    }

    const aiMsg: ChatMessage = {
      id: (Date.now() + 1).toString(),
      role: 'model',
      text: response.text,
      timestamp: Date.now()
    };

    setChatHistory(prev => [...prev, aiMsg]);
    setIsChatLoading(false);
  }, [chatInput, chatHistory, isChatLoading, stats, config]);

  return (
    <div className="flex h-screen w-screen bg-slate-900 text-slate-200 overflow-hidden">
      {/* Main Canvas Area */}
      <div className="flex-1 relative bg-slate-950">
         <canvas ref={canvasRef} className="block w-full h-full cursor-crosshair active:cursor-grabbing" />
         
         <div className="absolute top-4 left-4 pointer-events-none">
            <div className="bg-slate-900/50 backdrop-blur-sm p-2 rounded text-[10px] text-slate-400">
               <div>Камера: <span className="text-white">Мышь (drag)</span></div>
               <div>Вращение: <span className="text-white">Авто (Лидер)</span></div>
            </div>
         </div>
      </div>

      {/* Sidebar */}
      <div className="w-80 flex flex-col h-full bg-slate-900 border-l border-slate-700/50 shadow-2xl z-10">
        <div className="p-4 flex-1 overflow-y-auto space-y-4">
          <h1 className="text-xl font-bold bg-gradient-to-r from-blue-400 to-emerald-400 bg-clip-text text-transparent mb-4">
            NeuroWalker <span className="text-xs font-mono text-slate-500 block">Evolution Sim v2.0</span>
          </h1>

          <StatsPanel stats={stats} />
          
          <div className="h-40 bg-slate-800/40 rounded-xl p-2 border border-slate-700/50">
            <StatsChart data={historyStats} />
          </div>

          <div className="h-48 bg-slate-800/40 rounded-xl p-2 border border-slate-700/50">
            <NetworkVisualizer brain={bestBrain} />
          </div>

          <SettingsPanel 
            config={config} 
            onConfigChange={handleConfigChange} 
            onSave={handleSaveBrain} 
            onLoad={handleLoadBrain}
          />

          <ChatPanel 
            history={chatHistory}
            input={chatInput}
            isLoading={isChatLoading}
            onInputChange={setChatInput}
            onSubmit={handleChatSubmit}
          />
        </div>
      </div>
    </div>
  );
};

export default App;