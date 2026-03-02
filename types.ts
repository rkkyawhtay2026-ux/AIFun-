
export enum AppMode {
  RECAP_GENERATOR = 'RECAP_GENERATOR',
  LIVE_SESSION = 'LIVE_SESSION',
  VOICE_GENERATOR = 'VOICE_GENERATOR'
}

export interface VoiceOption {
  id: string;
  name: string;
  description: string;
  geminiVoice: string;
}

export interface ScriptState {
  originalText?: string;
  myanmarScript?: string;
  audioUrl?: string;
  sourceAudioUrl?: string;
  isLoading: boolean;
  error?: string;
}