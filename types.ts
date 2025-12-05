export interface NeuralNetworkConfig {
  inputNodes: number;
  hiddenNodes: number;
  outputNodes: number;
}

export interface SimulationConfig {
  populationSize: number;
  mutationRate: number;
  simulationSpeed: number;
  gravity: number;
  generationDuration: number; // in frames
  airFriction: number; // 0.0 - 1.0 (default 0.05)
  muscleStrength: number; // Multiplier (default 1.0)
}

export interface GenerationStats {
  generation: number;
  bestFitness: number;
  avgFitness: number;
  maxDistance: number; // New field for raw distance
  aliveCount: number;
  bestCreatureId: string;
  muscleForce: number; // Average muscle effort (0-4)
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: number;
}