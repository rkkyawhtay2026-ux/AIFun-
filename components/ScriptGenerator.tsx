
import React, { useState } from 'react';
import { GoogleGenAI, Modality } from "@google/genai";
import { VOICE_OPTIONS, SYSTEM_INSTRUCTIONS } from '../constants';
import { ScriptState } from '../types';
import { decodeBase64, decodeAudioData } from '../utils/audioUtils';

const ScriptGenerator: React.FC = () => {
  const [file, setFile] = useState<File | null>(null);
  const [videoUrl, setVideoUrl] = useState('');
  const [selectedVoice, setSelectedVoice] = useState(VOICE_OPTIONS[0]);
  const [state, setState] = useState<ScriptState>({ isLoading: false });

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const selectedFile = e.target.files[0];
      // Basic check for file size (Unary RPC calls often fail > 10MB)
      if (selectedFile.size > 15 * 1024 * 1024) {
        alert("ဖိုင်ဆိုဒ်အရမ်းကြီးနေပါတယ်။ 15MB အောက်ဖိုင်ကိုသာ အသုံးပြုပေးပါ။ (File too large, please use < 15MB for better stability)");
      }
      setFile(selectedFile);
      if (videoUrl) setVideoUrl('');
    }
  };

  const fetchWithRetry = async (fn: () => Promise<any>, retries = 3, delay = 1000) => {
    for (let i = 0; i < retries; i++) {
      try {
        return await fn();
      } catch (err: any) {
        const isTransient = err.message?.includes('500') || err.message?.includes('INTERNAL') || err.message?.includes('xhr error');
        if (i === retries - 1 || !isTransient) throw err;
        console.warn(`Retry ${i + 1}/${retries} after error:`, err.message);
        await new Promise(resolve => setTimeout(resolve, delay * Math.pow(2, i)));
      }
    }
  };

  const generateRecap = async () => {
    if (!videoUrl.trim() && !file) {
      setState({ ...state, error: "TikTok Link သို့မဟုတ် File တစ်ခုခု ထည့်ပေးရပါမယ်။" });
      return;
    }

    setState({ isLoading: true, error: undefined });
    try {
      // Re-initialize AI client right before use to ensure updated API key
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });
      
      let base64Data = '';
      let mimeType = '';

      if (file) {
        const reader = new FileReader();
        const base64Promise = new Promise<string>((resolve) => {
          reader.onload = () => resolve((reader.result as string).split(',')[1]);
          reader.readAsDataURL(file);
        });
        base64Data = await base64Promise;
        mimeType = file.type;
      } else if (videoUrl) {
        // Call our backend to extract audio from link
        const extractResponse = await fetch('/api/extract', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: videoUrl })
        });

        if (!extractResponse.ok) {
          const errorData = await extractResponse.json();
          throw new Error(errorData.error || "Failed to extract audio from link.");
        }

        const data = await extractResponse.json();
        base64Data = data.base64Data;
        mimeType = data.mimeType;
        
        // Create a URL for the original audio
        const sourceAudioBytes = decodeBase64(base64Data);
        const sourceAudioUrl = URL.createObjectURL(new Blob([sourceAudioBytes], { type: 'audio/mpeg' }));
        setState(prev => ({ ...prev, sourceAudioUrl }));
      }

      // 1. Generate Script with Retry Logic
      const scriptResponse = await fetchWithRetry(() => 
        ai.models.generateContent({
          model: 'gemini-3-flash-preview',
          contents: [
            {
              parts: [
                { inlineData: { data: base64Data, mimeType: mimeType } },
                { text: SYSTEM_INSTRUCTIONS }
              ]
            }
          ]
        })
      );

      const scriptText = scriptResponse.text || "Failed to generate script.";

      // 2. Generate Speech with Retry Logic
      const speechResponse = await fetchWithRetry(() => 
        ai.models.generateContent({
          model: "gemini-2.5-flash-preview-tts",
          contents: [{ parts: [{ text: scriptText }] }],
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

      const base64Audio = speechResponse.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      
      if (base64Audio) {
        const audioBytes = decodeBase64(base64Audio);
        const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
        const decodedBuffer = await decodeAudioData(audioBytes, audioContext, 24000, 1);
        
        setState({
          isLoading: false,
          myanmarScript: scriptText,
          audioUrl: URL.createObjectURL(new Blob([audioBytes], { type: 'audio/wav' })),
          sourceAudioUrl: state.sourceAudioUrl // Preserve source audio URL
        });
        
        const source = audioContext.createBufferSource();
        source.buffer = decodedBuffer;
        source.connect(audioContext.destination);
        source.start();
      } else {
        setState({
          isLoading: false,
          myanmarScript: scriptText,
          error: "Script generated but voice generation failed."
        });
      }

    } catch (err: any) {
      console.error(err);
      let errorMsg = err.message || "An unexpected error occurred.";
      if (errorMsg.includes('xhr error') || errorMsg.includes('code: 6')) {
        errorMsg = "Network error (500/Rpc). This usually happens if the file is too large for the API. Please try a smaller or shorter clip (< 10MB).";
      }
      setState({ isLoading: false, error: errorMsg });
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. API SETUP - Streamlit Aesthetic */}
      <div className="space-y-1.5">
        <label className="text-sm font-medium text-white/90 block ml-0.5">Gemini API Key</label>
        <div className="relative">
          <input 
            type="password" 
            readOnly
            value="••••••••••••••••••••••••••••"
            placeholder="Paste Gemini API Key..."
            className="w-full bg-[#161b22] border border-[#2d3139] rounded-lg px-4 h-11 text-gray-500 cursor-not-allowed focus:outline-none transition-all shadow-inner font-mono text-sm"
          />
          <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
            <span className="flex h-1.5 w-1.5 relative">
               <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
               <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-green-500"></span>
            </span>
            <span className="text-[9px] font-bold text-green-500/70 uppercase tracking-tighter">Ready</span>
          </div>
        </div>
      </div>

      {/* 2. VIDEO SOURCE */}
      <div className="space-y-5 pt-2">
        <div className="space-y-1.5">
          <label className="text-sm font-medium text-white/90 block ml-0.5">VIDEO SOURCE</label>
          <input 
            type="text"
            placeholder="Paste TikTok Link here..."
            className="w-full bg-[#161b22] border border-[#2d3139] rounded-lg px-4 h-11 text-white placeholder-gray-600 focus:outline-none focus:border-[#a371f7] transition-all text-sm shadow-sm"
            value={videoUrl}
            onChange={(e) => setVideoUrl(e.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-bold text-[#8b949e] block ml-0.5 uppercase tracking-widest">OR UPLOAD CLIP</label>
          <label className="flex flex-col items-center justify-center w-full h-24 border-2 border-dashed border-[#2d3139] rounded-xl cursor-pointer hover:border-[#a371f7]/40 transition-all bg-[#161b22]/50 hover:bg-[#161b22] group shadow-sm">
            <div className="flex flex-col items-center justify-center">
              <i className={`fas ${file ? 'fa-file-audio text-[#2ea043]' : 'fa-cloud-upload-alt text-[#8b949e]'} text-xl mb-1.5 transition-colors`}></i>
              <p className="text-[11px] text-[#8b949e] group-hover:text-gray-300 font-medium px-4 text-center">
                {file ? file.name : "Choose mp3, mp4, wav, m4a (< 15MB)"}
              </p>
            </div>
            <input type="file" className="hidden" accept="audio/*,video/*" onChange={handleFileChange} />
          </label>
        </div>
      </div>

      {/* 3. AI PERSONA */}
      <div className="space-y-5 pt-2 border-t border-[#161b22] mt-6">
        <div className="space-y-1.5">
          <label className="text-sm font-medium text-white/90 block ml-0.5">Voice Character</label>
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
          onClick={generateRecap}
          disabled={state.isLoading}
          className="w-full h-14 bg-gradient-to-r from-[#7d32e6] to-[#a371f7] rounded-xl font-black text-white text-base shadow-xl hover:brightness-110 active:scale-[0.98] transition-all disabled:opacity-50 disabled:cursor-not-allowed uppercase tracking-wider flex items-center justify-center gap-3"
        >
          {state.isLoading ? (
            <>
              <i className="fas fa-spinner fa-spin"></i> Analyzing Content...
            </>
          ) : (
            "▶️ START LIVE AI SESSION"
          )}
        </button>
      </div>

      {state.error && (
        <div className="bg-red-500/10 border border-red-500/30 p-4 rounded-xl text-red-400 text-xs flex items-start gap-3 animate-in fade-in slide-in-from-top-2">
          <i className="fas fa-exclamation-triangle mt-0.5"></i>
          <span className="font-medium leading-tight">{state.error}</span>
        </div>
      )}

      {state.myanmarScript && (
        <div className="space-y-4 animate-in fade-in zoom-in duration-500 pt-4 border-t border-[#161b22]">
           <div className="space-y-1.5">
             <label className="text-sm font-medium text-white/90 block ml-0.5">Script:</label>
             <div className="bg-[#161b22] border border-[#2d3139] rounded-xl overflow-hidden shadow-lg">
               <textarea
                 readOnly
                 className="w-full bg-[#0b0e14]/50 p-4 text-gray-200 text-sm leading-relaxed whitespace-pre-wrap h-40 focus:outline-none resize-none custom-scrollbar font-medium"
                 value={state.myanmarScript}
               />
                <div className="p-3 bg-[#161b22] border-t border-[#2d3139] flex flex-col gap-3">
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-[#8b949e] uppercase tracking-widest ml-1">AI Voice Recap</label>
                    <audio controls src={state.audioUrl} className="w-full h-8" />
                  </div>
                  
                  {state.sourceAudioUrl && (
                    <div className="space-y-1 pt-2 border-t border-[#2d3139]/50">
                      <label className="text-[10px] font-bold text-[#8b949e] uppercase tracking-widest ml-1">Original Audio (from Link)</label>
                      <audio controls src={state.sourceAudioUrl} className="w-full h-8 opacity-70" />
                    </div>
                  )}

                  <div className="flex justify-end gap-3 pt-2">
                    {state.sourceAudioUrl && (
                      <a 
                        href={state.sourceAudioUrl} 
                        download="original_source.mp3"
                        className="text-[11px] text-[#8b949e] hover:text-white transition-colors flex items-center gap-2 font-bold bg-[#0b0e14] px-3 py-1.5 rounded-md border border-[#2d3139]"
                      >
                        <i className="fas fa-download"></i> Original
                      </a>
                    )}
                    <button 
                      onClick={() => navigator.clipboard.writeText(state.myanmarScript!)}
                      className="text-[11px] text-[#a371f7] hover:text-white transition-colors flex items-center gap-2 font-bold bg-[#0b0e14] px-3 py-1.5 rounded-md border border-[#2d3139]"
                    >
                      <i className="fas fa-copy"></i> Copy Script
                    </button>
                    {state.audioUrl && (
                      <a 
                        href={state.audioUrl} 
                        download="ai_movie_recap.wav"
                        className="text-[11px] text-[#2ea043] hover:text-white transition-colors flex items-center gap-2 font-bold bg-[#0b0e14] px-3 py-1.5 rounded-md border border-[#2d3139]"
                      >
                        <i className="fas fa-download"></i> Download Audio
                      </a>
                    )}
                  </div>
               </div>
             </div>
           </div>
        </div>
      )}
    </div>
  );
};

export default ScriptGenerator;
