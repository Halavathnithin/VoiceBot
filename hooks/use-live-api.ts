import { useState, useRef, useCallback, useEffect } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality } from '@google/genai';
import { ConnectionState, TranscriptItem } from '../types';
import { createBlob, decodeAudioData, decodeBase64 } from '../utils/audio-utils';
import { MODEL_NAME, SYSTEM_INSTRUCTION } from '../constants';

export const useLiveApi = () => {
  const [connectionState, setConnectionState] = useState<ConnectionState>(ConnectionState.DISCONNECTED);
  const [transcripts, setTranscripts] = useState<TranscriptItem[]>([]);
  const [volume, setVolume] = useState(0); // For visualizer (0-1)
  const [error, setError] = useState<string | null>(null);

  // Audio Contexts and Nodes
  const inputAudioContextRef = useRef<AudioContext | null>(null);
  const outputAudioContextRef = useRef<AudioContext | null>(null);
  const inputSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const outputGainNodeRef = useRef<GainNode | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  
  // State for audio playback queue
  const nextStartTimeRef = useRef<number>(0);
  const audioSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  
  // Live Session
  const sessionPromiseRef = useRef<Promise<any> | null>(null);
  const currentTranscriptRef = useRef<{ user: string; model: string }>({ user: '', model: '' });

  const disconnect = useCallback(async () => {
    // Stop all audio sources
    audioSourcesRef.current.forEach(source => {
      try { source.stop(); } catch (e) {}
    });
    audioSourcesRef.current.clear();

    // Close contexts
    if (inputAudioContextRef.current) {
      await inputAudioContextRef.current.close();
      inputAudioContextRef.current = null;
    }
    if (outputAudioContextRef.current) {
      await outputAudioContextRef.current.close();
      outputAudioContextRef.current = null;
    }

    // Attempt to close session
    if (sessionPromiseRef.current) {
        try {
            await sessionPromiseRef.current.then(session => session.close());
        } catch(e) {
            console.error("Error closing session", e);
        }
        sessionPromiseRef.current = null;
    }
    
    // Reset state
    setConnectionState(ConnectionState.DISCONNECTED);
    setVolume(0);
    nextStartTimeRef.current = 0;
  }, []);

  const connect = useCallback(async () => {
    if (!process.env.API_KEY) {
      setError("API Key not found in environment variables.");
      return;
    }

    try {
      setConnectionState(ConnectionState.CONNECTING);
      setError(null);

      // 1. Setup Audio Input (Microphone)
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      
      // Initialize Contexts
      // Input must be 16kHz to match typical Gemini requirements/simplifications, though we re-sample in createBlob if needed.
      // Actually, createBlob forces 16kHz metadata, so we should try to capture at 16kHz or let the browser resample.
      inputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      outputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });

      const inputCtx = inputAudioContextRef.current;
      const outputCtx = outputAudioContextRef.current;

      // Input Processing
      const source = inputCtx.createMediaStreamSource(stream);
      inputSourceRef.current = source;
      
      // Analyser for visualizer
      const analyser = inputCtx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      analyserRef.current = analyser;

      // Processor for PCM streaming
      // Buffer size 4096 provides a good balance between latency and processing overhead
      const processor = inputCtx.createScriptProcessor(4096, 1, 1);
      processorRef.current = processor;

      processor.onaudioprocess = (e) => {
        const inputData = e.inputBuffer.getChannelData(0);
        
        // Calculate volume for visualizer
        let sum = 0;
        for(let i=0; i<inputData.length; i++) sum += inputData[i] * inputData[i];
        const rms = Math.sqrt(sum / inputData.length);
        setVolume(Math.min(rms * 5, 1)); // Amplify a bit for visual

        const pcmBlob = createBlob(inputData);
        
        // Send to API
        if (sessionPromiseRef.current) {
          sessionPromiseRef.current.then(session => {
            session.sendRealtimeInput({ media: pcmBlob });
          }).catch(err => console.error("Error sending audio:", err));
        }
      };

      source.connect(processor);
      processor.connect(inputCtx.destination); // Required for script processor to run

      // Output Setup
      const outputGain = outputCtx.createGain();
      outputGain.connect(outputCtx.destination);
      outputGainNodeRef.current = outputGain;

      // 2. Connect to Gemini Live API
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      
      const sessionPromise = ai.live.connect({
        model: MODEL_NAME,
        callbacks: {
          onopen: () => {
            console.log("Gemini Live Session Opened");
            setConnectionState(ConnectionState.CONNECTED);
          },
          onmessage: async (message: LiveServerMessage) => {
             // Handle Transcriptions
             if (message.serverContent?.outputTranscription) {
               currentTranscriptRef.current.model += message.serverContent.outputTranscription.text;
               updateTranscriptUI(currentTranscriptRef.current.model, 'model', false);
             }
             
             if (message.serverContent?.inputTranscription) {
               currentTranscriptRef.current.user += message.serverContent.inputTranscription.text;
               updateTranscriptUI(currentTranscriptRef.current.user, 'user', false);
             }

             if (message.serverContent?.turnComplete) {
               // Finalize transcripts
               if (currentTranscriptRef.current.user) {
                 updateTranscriptUI(currentTranscriptRef.current.user, 'user', true);
               }
               if (currentTranscriptRef.current.model) {
                 updateTranscriptUI(currentTranscriptRef.current.model, 'model', true);
               }
               // Reset current buffers
               currentTranscriptRef.current = { user: '', model: '' };
             }

             // Handle Audio Output
             const base64Audio = message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
             if (base64Audio) {
               try {
                 const ctx = outputAudioContextRef.current;
                 if (!ctx) return;

                 // Ensure precise timing
                 nextStartTimeRef.current = Math.max(nextStartTimeRef.current, ctx.currentTime);
                 
                 const audioBuffer = await decodeAudioData(
                   decodeBase64(base64Audio),
                   ctx,
                   24000
                 );
                 
                 const source = ctx.createBufferSource();
                 source.buffer = audioBuffer;
                 source.connect(outputGainNodeRef.current!);
                 
                 source.addEventListener('ended', () => {
                    audioSourcesRef.current.delete(source);
                 });
                 
                 source.start(nextStartTimeRef.current);
                 nextStartTimeRef.current += audioBuffer.duration;
                 audioSourcesRef.current.add(source);
               } catch (err) {
                 console.error("Error decoding/playing audio:", err);
               }
             }
             
             // Handle Interruption
             if (message.serverContent?.interrupted) {
               console.log("Model interrupted by user");
               // Stop all currently playing audio
               audioSourcesRef.current.forEach(s => s.stop());
               audioSourcesRef.current.clear();
               nextStartTimeRef.current = 0;
               // Don't clear transcripts, just stop audio
             }
          },
          onclose: (e) => {
            console.log("Session Closed", e);
            setConnectionState(ConnectionState.DISCONNECTED);
          },
          onerror: (err: any) => {
            console.error("Session Error:", err);
            // Enhanced error logging to help debug
            const errorMessage = err?.message || err?.toString() || "Connection error";
            setError(errorMessage);
            setConnectionState(ConnectionState.ERROR);
            disconnect();
          }
        },
        config: {
          responseModalities: [Modality.AUDIO],
          systemInstruction: SYSTEM_INSTRUCTION,
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } }
          },
          // Fixed: Empty objects enable transcription. Do not pass { model: ... }
          inputAudioTranscription: {}, 
          outputAudioTranscription: {}, 
        }
      });

      sessionPromiseRef.current = sessionPromise;

    } catch (e: any) {
      console.error(e);
      setError(e.message || "Failed to initialize audio or connection.");
      setConnectionState(ConnectionState.ERROR);
      disconnect();
    }
  }, [disconnect]);

  // Helper to update transcript state safely
  const updateTranscriptUI = (text: string, sender: 'user' | 'model', isComplete: boolean) => {
    setTranscripts(prev => {
      const last = prev[prev.length - 1];
      // If we have a pending item from the same sender, update it
      if (last && last.sender === sender && !last.isComplete) {
        const newHistory = [...prev];
        newHistory[newHistory.length - 1] = { ...last, text, isComplete };
        return newHistory;
      }
      // Otherwise add new item
      if (text.trim().length > 0) {
        return [...prev, {
            id: Date.now().toString() + Math.random().toString(),
            sender,
            text,
            isComplete,
            timestamp: new Date()
        }];
      }
      return prev;
    });
  };

  return {
    connect,
    disconnect,
    connectionState,
    transcripts,
    volume,
    error
  };
};