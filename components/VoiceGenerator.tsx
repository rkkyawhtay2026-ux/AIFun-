
import React, { useState } from 'react';
import { GoogleGenAI, Modality } from "@google/genai";
import { VOICE_OPTIONS } from '../constants';
import { decodeBase64 } from '../utils/audioUtils';

const VoiceGenerator: React.FC = () => {
  const [text, setText] = useState('');
  const [selectedVoice, setSelectedVoice] = useState(VOICE_OPTIONS[0]);
  const [isLoading, setIsLoading] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchWithRetry = async (fn: () => Promise<any>, retries = 3, delay = 1000) => {
    for (let i = 0; i < retries; i++) {
      try {
        return await fn();
      } catch (err: any) {
        const isTransient = err.message?.includes('500') || err.message?.includes('INTERNAL') || err.message?.includes('xhr error');
        if (i === retries - 1 || !isTransient) throw err;
        console.warn(`Voice Gen Retry ${i + 1}/${retries}:`, err.message);
        await new Promise(resolve => setTimeout(resolve, delay * Math.pow(2, i)));
      }
    }
  };

  const generateVoice = async () => {
    if (!text.trim()) {
      setError("Please paste some Myanmar text first.");
      return;
    }

    setIsLoading(true);
    setError(null);
    setAudioUrl(null);

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });
      
      const response = await fetchWithRetry(() => 
        ai.models.generateContent({
          model: "gemini-2.5-flash-preview-tts",
          contents: [{ parts: [{ text }] }],
          config: {
            responseModalities: [Modality.AUDIO],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: selectedVoice.geminiVoice },
              },
            },
          },
        })
      );

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      
      if (base64Audio) {
        const audioBytes = decodeBase64(base64Audio);
        const wavBlob = createWavBlob(audioBytes, 24000);
        const url = URL.createObjectURL(wavBlob);
        setAudioUrl(url);
      } else {
        throw new Error("No audio data returned from Gemini.");
      }
    } catch (err: any) {
      console.error(err);
      setError(err.message || "An error occurred during voice generation. Please try again or use shorter text.");
    } finally {
      setIsLoading(false);
    }
  };

  const createWavBlob = (pcmData: Uint8Array, sampleRate: number) => {
    const header = new ArrayBuffer(44);
    const view = new DataView(header);
    const writeString = (offset: number, string: string) => {
      for (let i = 0; i < string.length; i++) {
        view.setUint8(offset + i, string.charCodeAt(i));
      }
    };
    writeString(0, 'RIFF');
    view.setUint32(4, 32 + pcmData.length, true);
    writeString(8, 'WAVE');
    writeString(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true); 
    view.setUint16(22, 1, true); 
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeString(36, 'data');
    view.setUint32(40, pcmData.length, true);
    return new Blob([header, pcmData], { type: 'audio/wav' });
  };

  return (
    <div className="space-y-6">
      <div className="text-center mb-8">
        <h2 className="text-2xl font-black text-white mb-2 tracking-tight">🔊 Myanmar AI Voice Generator</h2>
        <p className="text-[#8b949e] text-sm font-medium">Convert your Myanmar script into MP3 audio.</p>
      </div>

      <div className="space-y-1.5">
        <label className="text-sm font-medium text-white/90 block ml-0.5">Paste Myanmar Script here:</label>
        <textarea
          placeholder="Example: ဒီနေ့ တင်ဆက်ပေးမယ့် ဇာတ်ကားလေးကတော့..."
          className="w-full bg-[#161b22] border border-[#2d3139] rounded-lg p-4 h-44 text-white placeholder-gray-600 focus:outline-none focus:border-[#a371f7] transition-all resize-none custom-scrollbar shadow-inner text-sm font-medium"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </div>

      <div className="space-y-5">
        <div className="space-y-1.5">
          <label className="text-sm font-medium text-white/90 block ml-0.5">Select Voice Type:</label>
          <div className="relative">
            <select 
              className="w-full bg-[#161b22] border border-[#2d3139] rounded-lg px-4 h-11 text-white focus:outline-none focus:border-[#a371f7] transition-all appearance-none cursor-pointer text-sm shadow-sm"
              value={selectedVoice.id}
              onChange={(e) => setSelectedVoice(VOICE_OPTIONS.find(v => v.id === e.target.value) || VOICE_OPTIONS[0])}
            >
              {VOICE_OPTIONS.map(v => (
                <option key={v.id} value={v.id}>{v.name}</option>
              ))}
            </select>
            <i className="fas fa-chevron-down absolute right-4 top-1/2 -translate-y-1/2 text-[#8b949e] pointer-events-none text-[10px]"></i>
          </div>
        </div>
        
        <button
          onClick={generateVoice}
          disabled={isLoading}
          className="w-full h-14 bg-gradient-to-r from-[#7d32e6] to-[#a371f7] rounded-xl font-black text-white text-base shadow-xl hover:brightness-110 active:scale-[0.98] transition-all disabled:opacity-50 disabled:cursor-not-allowed uppercase tracking-wider flex items-center justify-center gap-3"
        >
          {isLoading ? (
            <>
              <i className="fas fa-spinner fa-spin"></i> Converting to Speech...
            </>
          ) : (
            "Generate MP3"
          )}
        </button>
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/30 p-4 rounded-xl text-red-400 text-xs flex items-start gap-3 animate-in fade-in slide-in-from-top-2">
          <i className="fas fa-exclamation-triangle mt-0.5"></i>
          <span className="font-medium leading-tight">{error}</span>
        </div>
      )}

      {audioUrl && (
        <div className="bg-[#161b22] p-6 rounded-[15px] border border-green-500/20 animate-in fade-in zoom-in duration-500 shadow-2xl">
           <div className="flex flex-col items-center gap-5">
             <div className="text-green-500 font-black flex items-center gap-2 text-xs uppercase tracking-widest">
               <i className="fas fa-check-circle text-base"></i> MP3 Voice Created Successfully!
             </div>
             
             <audio controls src={audioUrl} className="w-full h-10" />
             
             <a 
               href={audioUrl} 
               download="ai_voice_recap.wav"
               className="flex items-center justify-center gap-2 bg-[#0b0e14] hover:bg-[#1f242d] text-white w-full py-4 rounded-xl font-black transition-all text-xs border border-[#2d3139] shadow-md uppercase tracking-widest"
             >
               <i className="fas fa-download"></i> Download MP3 Audio
             </a>
           </div>
        </div>
      )}
    </div>
  );
};

export default VoiceGenerator;
