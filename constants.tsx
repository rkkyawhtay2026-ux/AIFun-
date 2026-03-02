
import { VoiceOption } from './types';

export const VOICE_OPTIONS: VoiceOption[] = [
  { id: 'bright', name: 'Bright & Clear (Female)', description: 'my-MM-NilarNeural', geminiVoice: 'Kore' },
  { id: 'thiha', name: 'Thiha (Male)', description: 'my-MM-ThihaNeural', geminiVoice: 'Charon' },
  { id: 'kore', name: 'Kore (Calm & Soothing)', description: 'my-MM-NilarNeural', geminiVoice: 'Puck' },
  { id: 'pro', name: 'Professional News Anchor (Male)', description: 'my-MM-ThihaNeural', geminiVoice: 'Zephyr' }
];

export const SYSTEM_INSTRUCTIONS = `Write a viral Myanmar movie recap script from this audio. Output ONLY Myanmar text. Make the script engaging, dramatic, and suitable for social media like TikTok.`;
