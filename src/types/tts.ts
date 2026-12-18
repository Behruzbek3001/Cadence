export type PrebuiltVoiceName = 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr';

export type TtsModelId = 'gemini-3.8-flash-lite-tts' | 'gemini-3.8-flash-tts';

export interface VoiceProfile {
  id: PrebuiltVoiceName;
  name: string;
  register: string;
  character: string;
  bestFor: string;
}

export interface VoiceStylePreset {
  id: string;
  label: string;
  category: 'Editorial' | 'Expressive' | 'Calm' | 'Custom';
  summary: string;
  stylePrompt: string;
  recommendedVoice: PrebuiltVoiceName;
  preferExpressiveModel?: boolean;
  sampleText: string;
}

export interface SampleScript {
  id: string;
  label: string;
  text: string;
  recommendedVoice: PrebuiltVoiceName;
  recommendedStyleId: string;
}

export interface SynthesizeRequestPayload {
  text: string;
  voiceName: PrebuiltVoiceName;
  styleId: string;
  customStyleNote?: string;
}

export interface SynthesizeResponse {
  audioBase64: string;
  mimeType: string;
  modelUsed: TtsModelId;
  voiceName: PrebuiltVoiceName;
  appliedStyle: string;
}

export interface SpeechTake {
  id: string;
  text: string;
  voiceName: PrebuiltVoiceName;
  styleId: string;
  styleLabel: string;
  appliedStyle: string;
  modelUsed: TtsModelId;
  audioUrl: string;
  createdAt: number;
  durationSeconds: number | null;
  peaks: number[];
}

export type ActiveTab = 'studio' | 'styles' | 'takes';
