import { GoogleGenAI, FunctionDeclaration, Type } from "@google/genai";
import { GenerationStats, SimulationConfig } from '../types';

const getClient = () => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) {
    console.warn("API_KEY is not set.");
    return null;
  }
  return new GoogleGenAI({ apiKey });
};

// Define the tool for updating simulation config
const updateConfigTool: FunctionDeclaration = {
  name: 'updateSimulationConfig',
  description: 'Updates the parameters of the evolutionary simulation.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      mutationRate: {
        type: Type.NUMBER,
        description: 'Mutation rate (probability from 0.01 to 1.0). Higher means more randomness.',
      },
      gravity: {
        type: Type.NUMBER,
        description: 'Gravity force (from 0.1 to 3.0). Standard is 1.0. Low gravity helps jumping, high gravity requires strength.',
      },
      simulationSpeed: {
        type: Type.INTEGER,
        description: 'Simulation playback speed (from 1 to 100).',
      },
      generationDuration: {
        type: Type.INTEGER,
        description: 'Duration of one generation in frames (from 500 to 3000).',
      },
      populationSize: {
        type: Type.INTEGER,
        description: 'Number of creatures in population (from 10 to 100). Changes apply on next generation.',
      },
      airFriction: {
        type: Type.NUMBER,
        description: 'Air resistance (0.0 to 0.5). Default 0.05. Higher values make movement like being underwater.',
      },
      muscleStrength: {
        type: Type.NUMBER,
        description: 'Global muscle strength multiplier (0.5 to 3.0). Default 1.0. Higher makes creatures stronger.',
      }
    },
  },
};

export interface CoachResponse {
  text: string;
  configUpdates?: Partial<SimulationConfig>;
}

export const generateCoachAdvice = async (
  stats: GenerationStats,
  config: SimulationConfig,
  userQuery: string,
  history: string
): Promise<CoachResponse> => {
  const client = getClient();
  if (!client) return { text: "API Key отсутствует. Проверьте настройки окружения." };

  const context = `
    Ты - эксперт по эволюционной биологии, физике и нейронным сетям. Ты помогаешь пользователю управлять симуляцией.
    
    Текущее состояние симуляции:
    - Поколение: ${stats.generation}
    - Лучшая приспособленность (дистанция): ${stats.bestFitness.toFixed(2)} метров
    - Средняя приспособленность: ${stats.avgFitness.toFixed(2)}
    - Размер популяции: ${config.populationSize}
    - Текущие настройки:
      - Скорость мутации: ${(config.mutationRate * 100).toFixed(1)}%
      - Гравитация: ${config.gravity}
      - Сопротивление среды (Friction): ${config.airFriction}
      - Сила мышц: ${config.muscleStrength}x
      - Скорость симуляции: ${config.simulationSpeed}

    У тебя есть полный контроль над физикой мира через инструмент 'updateSimulationConfig'. 
    Используй его, чтобы помочь эволюции или создать интересные условия (например, "мир на луне", "под водой", "супер-силачи").
    
    Если пользователь просит "сделать что-нибудь интересное" или "помочь", предложи изменить параметры или сделай это сам, объяснив почему.
    
    История чата:
    ${history}

    Ответь на вопрос пользователя.
  `;

  try {
    const response = await client.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: [
        { role: 'user', parts: [{ text: context }] },
        { role: 'user', parts: [{ text: userQuery }] }
      ],
      config: {
        tools: [{ functionDeclarations: [updateConfigTool] }],
        systemInstruction: "Отвечай на русском языке. Будь креативным и полезным научным ассистентом.",
      }
    });

    let text = response.text || "";
    let configUpdates: Partial<SimulationConfig> | undefined;

    // Check for function calls
    if (response.functionCalls && response.functionCalls.length > 0) {
      const call = response.functionCalls[0];
      if (call.name === 'updateSimulationConfig') {
        configUpdates = call.args as Partial<SimulationConfig>;
        
        if (!text) {
            text = "Применяю новые параметры физики...";
        }
      }
    }

    return { text, configUpdates };
  } catch (error) {
    console.error("Gemini API Error:", error);
    return { text: "Произошла ошибка при связи с AI." };
  }
};