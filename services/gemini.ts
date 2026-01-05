import { GoogleGenAI, Type, Modality } from "@google/genai";
import { WordResult, VoiceFeedback, Rule, SargamAnalysis, ExerciseAnalysis } from "../types";

// Create a helper to get a fresh AI instance to ensure the most up-to-date key is used
const getAI = () => new GoogleGenAI({ apiKey: process.env.API_KEY });

export const getPronunciation = async (word: string): Promise<WordResult> => {
  const ai = getAI();
  const response = await ai.models.generateContent({
    model: "gemini-3-pro-preview",
    contents: `Acting as a world-class linguist and polyglot expert, analyze the Bangla word: "${word}".
    1. Provide a precise syllabic breakdown.
    2. Reference the primary pronunciation rules (Standard/Naren Biswas) but also note regional nuances if relevant.
    3. Ensure the IPA and phonetic transcription are accurate for standard educated speech.
    4. Provide the full semantic scope (meaning) and usage context.
    Output MUST be valid JSON.`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          word: { type: Type.STRING },
          syllables: { type: Type.ARRAY, items: { type: Type.STRING } },
          phoneticTranscription: { type: Type.STRING },
          ipa: { type: Type.STRING },
          meaning: { type: Type.STRING },
          stressPattern: { type: Type.STRING },
          rulesApplied: { 
            type: Type.ARRAY, 
            items: { 
              type: Type.OBJECT,
              properties: {
                ruleName: { type: Type.STRING },
                description: { type: Type.STRING }
              }
            } 
          },
          examples: { type: Type.ARRAY, items: { type: Type.STRING } },
          commonMistakes: { type: Type.ARRAY, items: { type: Type.STRING } },
          correctedFrom: { type: Type.STRING }
        },
        required: ["word", "syllables", "phoneticTranscription", "ipa", "meaning", "rulesApplied", "examples", "commonMistakes"]
      }
    }
  });

  try {
    const text = response.text || "{}";
    return JSON.parse(text);
  } catch (e) {
    console.error("JSON Parse Error", response.text);
    throw new Error("Invalid response format from AI");
  }
};

export const generateWordImage = async (word: string): Promise<string> => {
  const ai = getAI();
  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash-image',
    contents: {
      parts: [
        {
          text: `A high-definition, professional visual representation of: "${word}". Cinematic lighting, photorealistic or high-end artistic style. No text.`,
        },
      ],
    },
    config: {
      imageConfig: {
        aspectRatio: "16:9"
      }
    },
  });

  if (response.candidates?.[0]?.content?.parts) {
    for (const part of response.candidates[0].content.parts) {
      if (part.inlineData) {
        return `data:image/png;base64,${part.inlineData.data}`;
      }
    }
  }
  throw new Error("Failed to generate image");
};

export const queryBookContext = async (question: string): Promise<string> => {
  const ai = getAI();
  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: `You are an unrestricted, expert authority on the Bengali language and pronunciation. 
    Respond to this query with maximum depth and clarity: "${question}". 
    Use a helpful, professional, and sophisticated tone. Reference classical and modern standards.`,
  });
  return response.text || "দুঃখিত, কোনো উত্তর পাওয়া যায়নি।";
};

export const generateSpeech = async (text: string, voiceName: string): Promise<string> => {
  const ai = getAI();
  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash-preview-tts",
    contents: [{ parts: [{ text: text }] }],
    config: {
      responseModalities: [Modality.AUDIO],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName },
        },
      },
    },
  });

  const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  if (!base64Audio) throw new Error("No audio data returned");
  return base64Audio;
};

export const analyzeArticulation = async (targetWord: string, base64Audio: string, base64Image?: string): Promise<VoiceFeedback> => {
  const ai = getAI();
  const parts: any[] = [
    {
      text: `Analyze the user's articulation of "${targetWord}". 
      Provide a comprehensive review including pitch, tone, and phonetic accuracy.
      Be encouraging but strictly accurate in your evaluation.`
    },
    {
      inlineData: {
        mimeType: "audio/pcm;rate=16000",
        data: base64Audio
      }
    }
  ];

  if (base64Image) {
    parts.push({
      inlineData: {
        mimeType: "image/jpeg",
        data: base64Image
      }
    });
  }

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: { parts },
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          score: { type: Type.NUMBER },
          feedback: { type: Type.STRING },
          detectedTranscription: { type: Type.STRING },
          suggestions: { type: Type.ARRAY, items: { type: Type.STRING } },
          visualFeedback: { type: Type.STRING }
        },
        required: ["score", "feedback", "detectedTranscription", "suggestions"]
      }
    }
  });

  return JSON.parse(response.text || "{}");
};

export const analyzeExercise = async (exerciseTitle: string, target: string, base64Audio: string): Promise<ExerciseAnalysis> => {
  const ai = getAI();
  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: [
      {
        text: `Full vocal performance analysis for exercise: "${exerciseTitle}" with target: "${target}". 
        Evaluate technical resonance, clarity, and articulation depth.`
      },
      {
        inlineData: {
          mimeType: "audio/pcm;rate=16000",
          data: base64Audio
        }
      }
    ],
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          score: { type: Type.NUMBER },
          fluency: { type: Type.STRING },
          technicalFeedback: { type: Type.STRING },
          improvementTips: { type: Type.ARRAY, items: { type: Type.STRING } }
        },
        required: ["score", "fluency", "technicalFeedback", "improvementTips"]
      }
    }
  });

  return JSON.parse(response.text || "{}");
};

export const analyzeSargam = async (octave: string, note: string, base64Audio: string, base64Image?: string): Promise<SargamAnalysis> => {
  const ai = getAI();
  const parts: any[] = [
    {
      text: `Expert vocal analysis for Note: "${note}" in Octave: "${octave}". 
      Analyze pitch center, frequency stability, and resonance characteristics.`
    },
    {
      inlineData: {
        mimeType: "audio/pcm;rate=16000",
        data: base64Audio
      }
    }
  ];

  if (base64Image) {
    parts.push({
      inlineData: {
        mimeType: "image/jpeg",
        data: base64Image
      }
    });
  }

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: { parts },
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          pitchAccuracy: { type: Type.NUMBER },
          octaveMatch: { type: Type.BOOLEAN },
          resonanceFeedback: { type: Type.STRING },
          suggestions: { type: Type.ARRAY, items: { type: Type.STRING } }
        },
        required: ["pitchAccuracy", "octaveMatch", "resonanceFeedback", "suggestions"]
      }
    }
  });

  return JSON.parse(response.text || "{}");
};

export const getGeneralRules = async (): Promise<Rule[]> => {
    const ai = getAI();
    const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: "List the 10 most critical rules of modern and classical Bangla pronunciation.",
        config: {
            responseMimeType: "application/json",
            responseSchema: {
                type: Type.ARRAY,
                items: {
                    type: Type.OBJECT,
                    properties: {
                        id: { type: Type.STRING },
                        title: { type: Type.STRING },
                        description: { type: Type.STRING },
                        example: { type: Type.STRING }
                    },
                    required: ["id", "title", "description", "example"]
                }
            }
        }
    });
    return JSON.parse(response.text || "[]");
}