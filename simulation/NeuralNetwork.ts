export class NeuralNetwork {
  inputNodes: number;
  hiddenNodes: number;
  outputNodes: number;
  weightsIH: number[][]; // Input -> Hidden
  weightsHO: number[][]; // Hidden -> Output
  biasH: number[];
  biasO: number[];

  // Visualization state (and memory buffers)
  lastInputs: number[];
  lastHidden: number[];
  lastOutputs: number[];

  constructor(input: number, hidden: number, output: number) {
    this.inputNodes = input;
    this.hiddenNodes = hidden;
    this.outputNodes = output;

    this.weightsIH = Array(this.inputNodes).fill(0).map(() => Array(this.hiddenNodes).fill(0).map(() => Math.random() * 2 - 1));
    this.weightsHO = Array(this.hiddenNodes).fill(0).map(() => Array(this.outputNodes).fill(0).map(() => Math.random() * 2 - 1));
    this.biasH = Array(this.hiddenNodes).fill(0).map(() => Math.random() * 2 - 1);
    this.biasO = Array(this.outputNodes).fill(0).map(() => Math.random() * 2 - 1);
    
    // Pre-allocate state arrays to avoid GC
    this.lastInputs = new Array(input).fill(0);
    this.lastHidden = new Array(hidden).fill(0);
    this.lastOutputs = new Array(output).fill(0);
  }

  // Deep copy
  clone(): NeuralNetwork {
    const nn = new NeuralNetwork(this.inputNodes, this.hiddenNodes, this.outputNodes);
    // Clone weights
    for (let i = 0; i < this.inputNodes; i++) {
        for (let j = 0; j < this.hiddenNodes; j++) {
            nn.weightsIH[i][j] = this.weightsIH[i][j];
        }
    }
    for (let i = 0; i < this.hiddenNodes; i++) {
        for (let j = 0; j < this.outputNodes; j++) {
            nn.weightsHO[i][j] = this.weightsHO[i][j];
        }
    }
    // Clone biases
    for (let i = 0; i < this.hiddenNodes; i++) nn.biasH[i] = this.biasH[i];
    for (let i = 0; i < this.outputNodes; i++) nn.biasO[i] = this.biasO[i];
    
    return nn;
  }

  mutate(rate: number) {
    // Advanced Mutation Strategy
    // 1. We mutate based on rate
    // 2. We mostly do small "nudges" (fine tuning)
    // 3. Rarely we do full replacements (escaping local optima)
    
    const mutateValue = (val: number) => {
        if (Math.random() < rate) {
            // 10% chance to completely replace weight (big jump)
            if (Math.random() < 0.1) {
                return Math.random() * 2 - 1;
            }
            // 90% chance to nudge weight (fine tuning) - Gaussian-ish approximation
            // Using a smaller mutation power for stability
            const mutationPower = 0.2; 
            let offset = (Math.random() * 2 - 1) * mutationPower;
            let newVal = val + offset;
            // Clamp to reasonable bounds to prevent exploding gradients
            if (newVal > 4) newVal = 4;
            if (newVal < -4) newVal = -4;
            return newVal;
        }
        return val;
    };

    for (let i = 0; i < this.inputNodes; i++) {
        for (let j = 0; j < this.hiddenNodes; j++) {
            this.weightsIH[i][j] = mutateValue(this.weightsIH[i][j]);
        }
    }
    for (let i = 0; i < this.hiddenNodes; i++) {
        for (let j = 0; j < this.outputNodes; j++) {
            this.weightsHO[i][j] = mutateValue(this.weightsHO[i][j]);
        }
        this.biasH[i] = mutateValue(this.biasH[i]);
    }
    for (let i = 0; i < this.outputNodes; i++) {
        this.biasO[i] = mutateValue(this.biasO[i]);
    }
  }

  predict(inputs: number[]): number[] {
    if (inputs.length !== this.inputNodes) {
      console.error("Incorrect input size");
      return this.lastOutputs;
    }
    
    // Copy inputs to buffer (no allocation)
    for (let i = 0; i < this.inputNodes; i++) {
        this.lastInputs[i] = inputs[i];
    }

    // Hidden layer
    for (let j = 0; j < this.hiddenNodes; j++) {
      let sum = 0;
      for (let i = 0; i < this.inputNodes; i++) {
        sum += this.lastInputs[i] * this.weightsIH[i][j];
      }
      sum += this.biasH[j];
      // Activation: Tanh
      this.lastHidden[j] = Math.tanh(sum); 
    }

    // Output layer
    for (let j = 0; j < this.outputNodes; j++) {
      let sum = 0;
      for (let i = 0; i < this.hiddenNodes; i++) {
        sum += this.lastHidden[i] * this.weightsHO[i][j];
      }
      sum += this.biasO[j];
      this.lastOutputs[j] = Math.tanh(sum);
    }

    return this.lastOutputs;
  }

  // --- Persistence Methods ---

  save(key: string) {
    const data = {
      inputNodes: this.inputNodes,
      hiddenNodes: this.hiddenNodes,
      outputNodes: this.outputNodes,
      weightsIH: this.weightsIH,
      weightsHO: this.weightsHO,
      biasH: this.biasH,
      biasO: this.biasO
    };
    try {
      localStorage.setItem(key, JSON.stringify(data));
      console.log(`Brain saved to ${key}`);
    } catch (e) {
      console.error("Failed to save brain:", e);
    }
  }

  static load(key: string): NeuralNetwork | null {
    const json = localStorage.getItem(key);
    if (!json) return null;
    try {
      const data = JSON.parse(json);
      if (typeof data.inputNodes !== 'number' || !Array.isArray(data.weightsIH)) {
        console.warn("Invalid brain data format");
        return null;
      }
      
      const nn = new NeuralNetwork(data.inputNodes, data.hiddenNodes, data.outputNodes);
      nn.weightsIH = data.weightsIH;
      nn.weightsHO = data.weightsHO;
      nn.biasH = data.biasH;
      nn.biasO = data.biasO;
      return nn;
    } catch (e) {
      console.error("Error loading brain from localStorage", e);
      return null;
    }
  }
}