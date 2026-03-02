
import React, { useState } from 'react';
import { AppMode } from './types';
import ScriptGenerator from './components/ScriptGenerator';
import LiveSession from './components/LiveSession';
import VoiceGenerator from './components/VoiceGenerator';

const App: React.FC = () => {
  const [mode, setMode] = useState<AppMode>(AppMode.RECAP_GENERATOR);

  return (
    <div className="min-h-screen bg-[#0b0e14] text-white pb-20 px-4 pt-12 font-sans">
      <div className="max-w-[500px] mx-auto">
        {/* Header */}
        <header className="mb-8 text-center">
          <div className="text-4xl mb-3">🎬</div>
          <h1 className="text-3xl font-black tracking-tight mb-2">
            AI Movie <span className="text-[#a371f7]">Recap</span>
          </h1>
          <p className="text-[#8b949e] text-sm font-medium">
            Transform movie clips into viral Myanmar recap scripts.
          </p>
        </header>

        {/* Mode Switcher */}
        <div className="flex bg-[#161b22] p-1 rounded-xl mb-8 border border-[#2d3139] gap-1 overflow-x-auto custom-scrollbar whitespace-nowrap">
          <button
            onClick={() => setMode(AppMode.RECAP_GENERATOR)}
            className={`flex-1 py-2.5 px-3 rounded-lg font-bold text-xs transition-all ${
              mode === AppMode.RECAP_GENERATOR 
                ? 'bg-gradient-to-r from-[#7d32e6] to-[#a371f7] text-white shadow-lg' 
                : 'text-[#8b949e] hover:text-white'
            }`}
          >
            Auto Recap
          </button>
          <button
            onClick={() => setMode(AppMode.VOICE_GENERATOR)}
            className={`flex-1 py-2.5 px-3 rounded-lg font-bold text-xs transition-all ${
              mode === AppMode.VOICE_GENERATOR 
                ? 'bg-gradient-to-r from-[#7d32e6] to-[#a371f7] text-white shadow-lg' 
                : 'text-[#8b949e] hover:text-white'
            }`}
          >
            Voice Gen
          </button>
          <button
            onClick={() => setMode(AppMode.LIVE_SESSION)}
            className={`flex-1 py-2.5 px-3 rounded-lg font-bold text-xs transition-all ${
              mode === AppMode.LIVE_SESSION 
                ? 'bg-gradient-to-r from-[#7d32e6] to-[#a371f7] text-white shadow-lg' 
                : 'text-[#8b949e] hover:text-white'
            }`}
          >
            Live Session
          </button>
        </div>

        {/* Content Area */}
        <main>
          {mode === AppMode.RECAP_GENERATOR && <ScriptGenerator />}
          {mode === AppMode.VOICE_GENERATOR && <VoiceGenerator />}
          {mode === AppMode.LIVE_SESSION && <LiveSession />}
        </main>

        {/* Footer */}
        <footer className="mt-16 pt-8 border-t border-[#161b22] text-center">
          <div className="flex justify-center gap-6 text-[#8b949e] mb-4 text-sm">
             <i className="fab fa-tiktok hover:text-white transition-colors cursor-pointer"></i>
             <i className="fab fa-youtube hover:text-white transition-colors cursor-pointer"></i>
             <i className="fab fa-facebook hover:text-white transition-colors cursor-pointer"></i>
          </div>
          <p className="text-[#8b949e] text-[10px] font-bold uppercase tracking-widest">
            Powered by Gemini 3.0 &bull; Myanmar AI Recapper
          </p>
        </footer>
      </div>
    </div>
  );
};

export default App;