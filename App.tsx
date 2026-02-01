import React from 'react';
import { Mic, MicOff, AlertCircle, Play, Square, User, Bot, Github, Layers, Zap } from 'lucide-react';
import { useLiveApi } from './hooks/use-live-api';
import { Visualizer } from './components/Visualizer';
import { Transcript } from './components/Transcript';
import { ConnectionState } from './types';
import { WELCOME_MESSAGE } from './constants';

const App: React.FC = () => {
  const { 
    connect, 
    disconnect, 
    connectionState, 
    transcripts, 
    volume, 
    error 
  } = useLiveApi();

  const isConnected = connectionState === ConnectionState.CONNECTED;
  const isConnecting = connectionState === ConnectionState.CONNECTING;

  return (
    <div className="min-h-screen bg-slate-900 text-slate-200 flex flex-col md:flex-row overflow-hidden">
      
      {/* Sidebar / Info Panel */}
      <div className="w-full md:w-80 lg:w-96 bg-slate-950 border-r border-slate-800 flex flex-col p-6 z-10 shrink-0 h-auto md:h-screen overflow-y-auto">
        <div className="mb-8">
          <div className="flex items-center gap-2 mb-2">
            <div className="p-2 bg-indigo-500 rounded-lg">
              <Bot size={24} className="text-white" />
            </div>
            <h1 className="text-xl font-bold text-white">Interview Bot</h1>
          </div>
          <p className="text-sm text-slate-400">
            A conversational AI simulating a senior engineer candidate named "Alex". Powered by Gemini Live API.
          </p>
        </div>

        <div className="flex-1 space-y-6">
           <div className="bg-slate-900 p-4 rounded-xl border border-slate-800">
             <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">Sample Questions</h3>
             <ul className="space-y-3 text-sm text-slate-300">
               <li className="flex items-start gap-2 hover:text-indigo-400 cursor-pointer transition-colors">
                 <span className="mt-1"><User size={14} /></span>
                 "Tell me your life story."
               </li>
               <li className="flex items-start gap-2 hover:text-indigo-400 cursor-pointer transition-colors">
                 <span className="mt-1"><Zap size={14} /></span>
                 "What's your #1 superpower?"
               </li>
               <li className="flex items-start gap-2 hover:text-indigo-400 cursor-pointer transition-colors">
                 <span className="mt-1"><Layers size={14} /></span>
                 "What are your top growth areas?"
               </li>
               <li className="flex items-start gap-2 hover:text-indigo-400 cursor-pointer transition-colors">
                 <span className="mt-1"><AlertCircle size={14} /></span>
                 "How do you push your limits?"
               </li>
             </ul>
           </div>

           <div className="bg-slate-900 p-4 rounded-xl border border-slate-800">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">Status</h3>
              <div className="flex items-center gap-2">
                 <div className={`w-2.5 h-2.5 rounded-full ${isConnected ? 'bg-green-500 animate-pulse' : 'bg-red-500'}`} />
                 <span className="text-sm font-medium">
                   {connectionState === ConnectionState.CONNECTED && 'Live & Listening'}
                   {connectionState === ConnectionState.CONNECTING && 'Connecting...'}
                   {connectionState === ConnectionState.DISCONNECTED && 'Offline'}
                   {connectionState === ConnectionState.ERROR && 'Error'}
                 </span>
              </div>
           </div>
        </div>
        
        <div className="mt-8 pt-6 border-t border-slate-800 flex items-center gap-4 text-xs text-slate-500">
           <span>Built with React + Gemini</span>
           <Github size={14} />
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col h-screen relative">
        
        {/* Visualizer Area */}
        <div className="flex-1 flex flex-col items-center justify-center bg-slate-900 relative">
          
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-indigo-900/20 via-slate-900 to-slate-900 pointer-events-none" />
          
          <div className="relative z-10 flex flex-col items-center justify-center p-8 w-full">
            <div className="w-64 h-64 md:w-80 md:h-80 relative flex items-center justify-center">
               <Visualizer volume={volume} isActive={isConnected} />
               {!isConnected && !isConnecting && (
                 <div className="absolute inset-0 flex items-center justify-center">
                    <button 
                      onClick={connect}
                      className="group bg-indigo-600 hover:bg-indigo-500 text-white rounded-full p-6 transition-all shadow-[0_0_40px_-10px_rgba(79,70,229,0.5)] hover:scale-105"
                    >
                      <Play size={32} className="ml-1 fill-current" />
                    </button>
                 </div>
               )}
            </div>
            
            <div className="mt-8 h-12 flex items-center justify-center min-w-[200px]">
              {isConnected && (
                <div className="text-indigo-200 animate-pulse font-medium text-lg text-center">
                   {volume > 0.05 ? "Alex is listening..." : "Alex is thinking..."}
                </div>
              )}
              {error && (
                <div className="text-red-400 bg-red-900/20 px-4 py-2 rounded-lg text-sm border border-red-900/50 flex items-center gap-2">
                   <AlertCircle size={16} />
                   {error}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Transcript / Controls Bottom Panel */}
        <div className="h-1/3 bg-slate-950/80 backdrop-blur-md border-t border-slate-800 flex flex-col relative">
          
          {/* Scrollable Transcript */}
          <div className="flex-1 overflow-y-auto p-2 scrollbar-hide">
            <div className="max-w-3xl mx-auto w-full">
               <Transcript items={transcripts} />
            </div>
          </div>

          {/* Sticky Controls */}
          <div className="p-4 border-t border-slate-800 bg-slate-950">
             <div className="max-w-3xl mx-auto w-full flex items-center justify-between">
                <div className="flex items-center gap-2">
                   {isConnected ? (
                     <button 
                       onClick={disconnect}
                       className="flex items-center gap-2 px-4 py-2 bg-red-500/10 text-red-400 hover:bg-red-500/20 border border-red-500/20 rounded-lg transition-colors text-sm font-medium"
                     >
                       <Square size={16} fill="currentColor" />
                       End Interview
                     </button>
                   ) : (
                      <button 
                       onClick={connect}
                       disabled={isConnecting}
                       className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white hover:bg-indigo-500 rounded-lg transition-colors text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                     >
                       {isConnecting ? (
                         <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                       ) : (
                         <Mic size={16} />
                       )}
                       {isConnecting ? 'Connecting...' : 'Start Interview'}
                     </button>
                   )}
                </div>
                
                <div className="text-xs text-slate-500 hidden md:block">
                  Voice Mode Active • Live API Preview
                </div>
             </div>
          </div>
        </div>

      </div>
    </div>
  );
};

export default App;