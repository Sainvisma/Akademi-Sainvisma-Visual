
import { GoogleGenAI, Type, Modality } from "@google/genai";
import { BrandingData, ScriptData } from "../types";

export const getAI = () => new GoogleGenAI({ apiKey: process.env.API_KEY as string });

export function decodeBase64(base64: string) {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

export async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number = 24000,
  numChannels: number = 1,
): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}

export const analyzeProductDescription = async (base64Images: string[], mimeTypes: string[]) => {
  const ai = getAI();
  const parts: any[] = [
    { text: "Tulis deskripsi produk yang singkat, menarik, dan SEO-friendly dalam Bahasa Indonesia berdasarkan gambar-gambar ini. Maksimal 500 karakter." },
    ...base64Images.map((data, i) => ({ inlineData: { mimeType: mimeTypes[i], data } }))
  ];

  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: { parts },
  });

  return response.text?.trim() || "Gagal membuat deskripsi.";
};

export const generateBrandingKit = async (name: string, description: string): Promise<BrandingData> => {
  const ai = getAI();
  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: { 
      parts: [{ 
        text: `Nama Bisnis: ${name}\nDeskripsi: ${description}` 
      }] 
    },
    config: {
      systemInstruction: "Anda adalah Spesialis Identitas Brand tingkat dunia. Hasilkan branding kit lengkap dalam Bahasa Indonesia.",
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          slogans: { type: Type.ARRAY, items: { type: Type.STRING } },
          colors: { 
            type: Type.ARRAY, 
            items: { 
              type: Type.OBJECT, 
              properties: {
                hex: { type: Type.STRING },
                name: { type: Type.STRING },
                usage: { type: Type.STRING }
              },
              required: ["hex", "name", "usage"]
            } 
          },
          visualStyle: { type: Type.STRING },
          contentPillars: { 
            type: Type.ARRAY, 
            items: { 
              type: Type.OBJECT, 
              properties: {
                title: { type: Type.STRING },
                idea: { type: Type.STRING }
              },
              required: ["title", "idea"]
            }
          }
        },
        required: ["slogans", "colors", "visualStyle", "contentPillars"]
      }
    }
  });

  return JSON.parse(response.text?.trim() || '{}');
};

export const generateVideoScript = async (topic: string, platform: string, tone: string): Promise<ScriptData> => {
  const ai = getAI();
  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: { 
      parts: [{ 
        text: `Topik: ${topic}\nPlatform: ${platform}\nTone: ${tone}` 
      }] 
    },
    config: {
      systemInstruction: "Anda adalah penulis skrip media sosial viral. Hasilkan skrip video dalam Bahasa Indonesia yang terdiri dari visual dan audio/narasi.",
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          scenes: { 
            type: Type.ARRAY, 
            items: { 
              type: Type.OBJECT, 
              properties: {
                visual: { type: Type.STRING },
                audio: { type: Type.STRING }
              },
              required: ["visual", "audio"]
            } 
          }
        },
        required: ["title", "scenes"]
      }
    }
  });

  return JSON.parse(response.text?.trim() || '{}');
};

export const generateTTS = async (text: string, voiceId: string): Promise<string> => {
  const ai = getAI();
  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash-preview-tts",
    contents: { parts: [{ text }] },
    config: {
      responseModalities: [Modality.AUDIO],
      speechConfig: {
        voiceConfig: { prebuiltVoiceConfig: { voiceName: voiceId } },
      },
    },
  });

  const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  if (!base64Audio) throw new Error("Audio generation failed");
  
  return base64Audio; 
};

export const generateImage = async (prompt: string, images?: { base64: string, mimeType: string }[]) => {
  const ai = getAI();
  const parts: any[] = [{ text: prompt }];
  if (images) {
    images.forEach(img => parts.push({ inlineData: { mimeType: img.mimeType, data: img.base64 } }));
  }

  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash-image',
    contents: { parts },
  });

  const candidate = response.candidates?.[0];
  if (candidate?.content?.parts) {
    for (const part of candidate.content.parts) {
      if (part.inlineData) {
        return `data:image/png;base64,${part.inlineData.data}`;
      }
    }
  }
  return null;
};
