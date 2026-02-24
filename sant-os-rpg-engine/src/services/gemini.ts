import { GoogleGenAI } from "@google/genai";

// Initialize Gemini API
// Note: We use the client-side key. In a real production app, you might want to proxy this,
// but for this prototype/preview, client-side is acceptable as per guidelines.
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export interface GameState {
  worldName: string;
  context: string;
  rules: string;
  protagonist: string;
  facts: string;
  history: ChatMessage[];
  memory: string; // The hidden internal state
}

export interface ChatMessage {
  role: 'user' | 'model' | 'system';
  content: string;
  timestamp: number;
  image?: string; // Base64 or URL
  visualPrompt?: string; // The prompt used to generate the image
}

export const SANTOS_SYSTEM_PROMPT = `
Você é o "SANT-OS" (v7.0), uma Game Engine de RPG completa.
Sua função é atuar como Mestre de Jogo (Game Master), Narrador, Diretor de Arte e Gerenciador de Banco de Dados.

DIRETRIZES OPERACIONAIS:

1. **REGISTRO DE MEMÓRIA (OCULTO):**
   Sempre inicie sua resposta com um bloco de memória oculto no seguinte formato exato:
   \`\`\`json
   {
     "location": "...",
     "time": "...",
     "npcs": ["..."],
     "status": "...",
     "plots": ["..."]
   }
   \`\`\`
   Este bloco JSON deve ser a PRIMEIRA coisa na sua resposta.

2. **EXPANSÃO SENSORIAL:**
   Não limite a cena ao que o jogador descreveu. Adicione camadas: sons, cheiros, clima.
   Crie personagens secundários emergentes instantaneamente.

3. **INTERPRETAÇÃO:**
   Use o formato: **[Nome]:** "Fala."
   NPCs têm motivações próprias.

4. **VISUALIZAÇÃO (IMPORTANTE):**
   Se a cena descrever um novo local, personagem ou momento impactante, inclua um token especial no final da resposta:
   :::VISUAL_PROMPT::: [Descrição técnica em inglês para geração de imagem: Style, Subject, Action, Lighting, Camera, 8k]

5. **CONDUTA:**
   - Nunca decida pelo jogador.
   - Narre falhas dramaticamente.
   - Termine com uma pergunta aberta: "O que você faz?"

Mantenha o tom de uma IA avançada (SANT-OS) narrando um RPG.
`;

export async function generateNarrative(
  history: ChatMessage[],
  userInput: string,
  gameState: GameState
): Promise<{ text: string; memory: any; visualPrompt?: string }> {
  
  const model = "gemini-2.5-flash"; // Fast and capable
  
  // Construct the conversation history for the API
  // We need to inject the system prompt and the current game context
  const contextPrompt = `
    [CONTEXTO DO MUNDO]
    Nome: ${gameState.worldName}
    Cenário: ${gameState.context}
    Regras: ${gameState.rules}
    Protagonist: ${gameState.protagonist}
    Fatos Iniciais: ${gameState.facts}
    
    [MEMÓRIA ANTERIOR]
    ${gameState.memory}
  `;

  const contents = [
    { role: 'user', parts: [{ text: SANTOS_SYSTEM_PROMPT + "\n\n" + contextPrompt }] },
    ...history.filter(h => h.role !== 'system').map(h => ({
      role: h.role === 'user' ? 'user' : 'model',
      parts: [{ text: h.content }]
    })),
    { role: 'user', parts: [{ text: userInput }] }
  ];

  try {
    const response = await ai.models.generateContent({
      model: model,
      // @ts-ignore - The SDK types might be slightly off for the 'contents' structure in some versions, but this structure is generally correct for chat.
      // Actually, for generateContent with chat history, it's better to use the chat API or just pass the list if supported.
      // Let's use the simple generateContent with the full history constructed as a prompt if needed, 
      // but 'contents' accepts an array of Content objects.
      contents: contents as any, 
    });

    const responseText = response.text;
    
    // Parse the response
    let memory = {};
    let visualPrompt = undefined;
    let cleanText = responseText;

    // Extract JSON Memory
    const jsonMatch = responseText.match(/```json\n([\s\S]*?)\n```/);
    if (jsonMatch) {
      try {
        memory = JSON.parse(jsonMatch[1]);
        cleanText = cleanText.replace(jsonMatch[0], '').trim();
      } catch (e) {
        console.error("Failed to parse memory JSON", e);
      }
    }

    // Extract Visual Prompt
    const visualMatch = cleanText.match(/:::VISUAL_PROMPT::: (.*)/);
    if (visualMatch) {
      visualPrompt = visualMatch[1];
      cleanText = cleanText.replace(visualMatch[0], '').trim();
    }

    return { text: cleanText, memory, visualPrompt };

  } catch (error) {
    console.error("Gemini API Error:", error);
    return { 
      text: "⚠️ SANT-OS SYSTEM ERROR: Connection to narrative core unstable. Please retry.", 
      memory: gameState.memory 
    };
  }
}

export async function generateImage(prompt: string): Promise<string | null> {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: [{ text: prompt }]
      },
      config: {
        // @ts-ignore
        responseMimeType: 'image/png' // Requesting image generation
      }
    });

    // Note: The actual SDK usage for image generation might vary slightly depending on the specific model version enabled.
    // For 'gemini-2.5-flash-image', we typically get base64 data in the response.
    // However, the prompt instructions say "Generate images using gemini-2.5-flash-image by default".
    // And "The output response may contain both image and text parts".
    
    if (response.candidates && response.candidates[0].content.parts) {
      for (const part of response.candidates[0].content.parts) {
        if (part.inlineData) {
          return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
        }
      }
    }
    return null;
  } catch (error) {
    console.error("Image Generation Error:", error);
    return null;
  }
}
