
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality } from '@google/genai';
import { decodeBase64, decodeAudioData, createPcmBlob } from '../utils/audioUtils';

const LiveSession: React.FC = () => {
  const [isActive, setIsActive] = useState(false);
  const [transcriptions, setTranscriptions] = useState<{ type: 'user' | 'model', text: string }[]>([]);
  
  const audioContextRef = useRef<AudioContext | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const sessionRef = useRef<any>(null);
  const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const streamRef = useRef<MediaStream | null>(null);

  // Buffer for transcriptions to avoid rapid state updates
  const userTranscriptionRef = useRef('');
  const modelTranscriptionRef = useRef('');

  const stopSession = useCallback(() => {
    if (sessionRef.current) {
      sessionRef.current.close?.();
      sessionRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    sourcesRef.current.forEach(source => source.stop());
    sourcesRef.current.clear();
    setIsActive(false);
  }, []);

  const startSession = async () => {
    try {
      // Re-initialize AI client right before use
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });
      const inputCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      const outputCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      audioContextRef.current = outputCtx;

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const sessionPromise = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-12-2025',
        callbacks: {
          onopen: () => {
            console.log('Live session opened');
            const source = inputCtx.createMediaStreamSource(stream);
            const scriptProcessor = inputCtx.createScriptProcessor(4096, 1, 1);
            
            scriptProcessor.onaudioprocess = (e) => {
              const inputData = e.inputBuffer.getChannelData(0);
              const pcmData = createPcmBlob(inputData);
              sessionPromise.then(session => {
                session.sendRealtimeInput({ media: { data: pcmData, mimeType: 'audio/pcm;rate=16000' } });
              });
            };

            source.connect(scriptProcessor);
            scriptProcessor.connect(inputCtx.destination);
          },
          onmessage: async (msg: LiveServerMessage) => {
            // Handle Transcriptions
            if (msg.serverContent?.outputTranscription) {
              modelTranscriptionRef.current += msg.serverContent.outputTranscription.text;
            } else if (msg.serverContent?.inputTranscription) {
              userTranscriptionRef.current += msg.serverContent.inputTranscription.text;
            }

            if (msg.serverContent?.turnComplete) {
              const u = userTranscriptionRef.current;
              const m = modelTranscriptionRef.current;
              if (u || m) {
                setTranscriptions(prev => [
                  ...prev, 
                  ...(u ? [{ type: 'user' as const, text: u }] : []),
                  ...(m ? [{ type: 'model' as const, text: m }] : [])
                ]);
              }
              userTranscriptionRef.current = '';
              modelTranscriptionRef.current = '';
            }

            // Handle Audio
            const audioBase64 = msg.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
            if (audioBase64) {
              const bytes = decodeBase64(audioBase64);
              const buffer = await decodeAudioData(bytes, outputCtx, 24000, 1);
              
              nextStartTimeRef.current = Math.max(nextStartTimeRef.current, outputCtx.currentTime);
              const source = outputCtx.createBufferSource();
              source.buffer = buffer;
              source.connect(outputCtx.destination);
              source.onended = () => sourcesRef.current.delete(source);
              
              source.start(nextStartTimeRef.current);
              nextStartTimeRef.current += buffer.duration;
              sourcesRef.current.add(source);
            }

            if (msg.serverContent?.interrupted) {
              sourcesRef.current.forEach(s => s.stop());
              sourcesRef.current.clear();
              nextStartTimeRef.current = 0;
            }
          },
          onclose: () => setIsActive(false),
          onerror: (e) => {
            console.error('Live error:', e);
            stopSession();
          }
        },
        config: {
          responseModalities: [Modality.AUDIO],
          systemInstruction: "You are a friendly AI movie critic and recap host. Speak naturally and enthusiastically about movies.",
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } }
          }
        }
      });

      sessionRef.current = await sessionPromise;
      setIsActive(true);
    } catch (err) {
      console.error('Failed to start session:', err);
      alert('Microphone access denied or API error.');
    }
  };

  useEffect(() => {
    return () => stopSession();
  }, [stopSession]);

  return (
    <div className="glass p-8 rounded-2xl flex flex-col items-center justify-center space-y-8">
      <div className="relative">
        <div className={`w-32 h-32 rounded-full flex items-center justify-center transition-all duration-500 ${isActive ? 'bg-purple-500 shadow-[0_0_50px_rgba(168,85,247,0.4)] animate-pulse' : 'bg-gray-800'}`}>
          <i className={`fas ${isActive ? 'fa-microphone' : 'fa-microphone-slash'} text-4xl text-white`}></i>
        </div>
        {isActive && (
          <div className="absolute -inset-4 border-2 border-purple-500/30 rounded-full animate-ping"></div>
        )}
      </div>

      <div className="text-center">
        <h3 className="text-xl font-bold mb-2">
          {isActive ? 'AI is Listening...' : 'Live Voice Session'}
        </h3>
        <p className="text-gray-400 max-w-sm mx-auto">
          {isActive 
            ? 'Speak to the AI about movies or ask for a recap idea.' 
            : 'Click start to begin a real-time conversation with your AI movie host.'}
        </p>
      </div>

      <button
        onClick={isActive ? stopSession : startSession}
        className={`px-8 py-3 rounded-full font-bold transition-all transform active:scale-95 ${isActive ? 'bg-red-500 hover:bg-red-600' : 'accent-gradient shadow-lg shadow-purple-500/20'}`}
      >
        {isActive ? 'End Conversation' : 'Start Live Session'}
      </button>

      {transcriptions.length > 0 && (
        <div className="w-full max-h-64 overflow-y-auto space-y-3 pt-6 border-t border-gray-800 scroll-smooth">
          {transcriptions.map((t, i) => (
            <div key={i} className={`flex ${t.type === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[80%] p-3 rounded-2xl text-sm ${t.type === 'user' ? 'bg-purple-600 rounded-tr-none' : 'bg-gray-700 rounded-tl-none'}`}>
                <p className="font-bold text-[10px] uppercase tracking-widest mb-1 opacity-50">
                  {t.type === 'user' ? 'You' : 'AI Host'}
                </p>
                {t.text}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default LiveSession;
