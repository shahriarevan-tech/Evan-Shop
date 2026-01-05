import React, { useState, useRef, useEffect } from 'react';
import { GoogleGenAI, Modality, LiveServerMessage } from '@google/genai';
import { getPronunciation, analyzeArticulation, generateSpeech, generateWordImage } from '../services/gemini';
import { WordResult, VoiceFeedback } from '../types';
import { createBlob, encode, decode, decodeAudioData } from '../utils/audio';
import FloatingLoader from './FloatingLoader';

interface Toast {
  id: number;
  message: string;
  type: 'error' | 'success' | 'info';
}

const FEMALE_VOICES = [
  { id: 'Kore', name: 'কোর (Kore)', trait: 'শান্ত ও স্পষ্ট', icon: '✨', traitAlt: 'শান্ত কণ্ঠস্বর' },
  { id: 'Zephyr', name: 'জেফির (Zephyr)', trait: 'হাস্যোজ্জ্বল ও প্রাণবন্ত', icon: '☀️', traitAlt: 'প্রাণবন্ত কণ্ঠস্বর' },
  { id: 'Aoede', name: 'অ্যায়েড (Aoede)', trait: 'গম্ভীর ও প্রাজ্ঞ', icon: '🏛️', traitAlt: 'গম্ভীর কণ্ঠস্বর' },
];

const MALE_VOICES = [
  { id: 'Puck', name: 'পাক (Puck)', trait: 'বলিষ্ঠ ও সপ্রতিভ', icon: '🚀', traitAlt: 'বলিষ্ঠ কণ্ঠস্বর' },
  { id: 'Charon', name: 'ক্যারন (Charon)', trait: 'ভারী ও দরাজ', icon: '🌊', traitAlt: 'ভারী কণ্ঠস্বর' },
  { id: 'Fenrir', name: 'ফেনরির (Fenrir)', trait: 'গম্ভীর ও ধীর', icon: '⛰️', traitAlt: 'ধীর কণ্ঠস্বর' },
];

const WordSearch: React.FC = () => {
  const [query, setQuery] = useState('');
  const [result, setResult] = useState<WordResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isPracticing, setIsPracticing] = useState(false);
  const [feedback, setFeedback] = useState<VoiceFeedback | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [activeVoice, setActiveVoice] = useState<string | null>(null);
  const [playbackSpeed, setPlaybackSpeed] = useState(100); 
  
  const [useCamera, setUseCamera] = useState(false);
  const [wordImageUrl, setWordImageUrl] = useState<string | null>(null);
  const [imageLoading, setImageLoading] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const sessionRef = useRef<any>(null);
  const practiceRecorderRef = useRef<{ chunks: Float32Array[] }>({ chunks: [] });
  const playCtxRef = useRef<AudioContext | null>(null);
  const audioCache = useRef<Map<string, AudioBuffer>>(new Map());

  const showToast = (message: string, type: 'error' | 'success' | 'info' = 'error') => {
    const id = Date.now();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => removeToast(id), 5000);
  };

  const removeToast = (id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  useEffect(() => {
    if (useCamera && isPracticing) {
      navigator.mediaDevices?.getUserMedia({ video: true })
        .then(stream => {
          if (videoRef.current) videoRef.current.srcObject = stream;
        })
        .catch(() => {
          setUseCamera(false);
          showToast('ক্যামেরা অ্যাক্সেস পাওয়া যায়নি।');
        });
    } else {
      const stream = videoRef.current?.srcObject as MediaStream;
      stream?.getTracks().forEach(t => t.stop());
      if (videoRef.current) videoRef.current.srcObject = null;
    }
  }, [useCamera, isPracticing]);

  const startListening = async (mode: 'search' | 'practice' = 'search') => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      showToast('আপনার ব্রাউজারে অডিও ইনপুট সাপোর্ট নেই।');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      audioContextRef.current = audioCtx;
      
      if (audioCtx.state === 'suspended') {
        await audioCtx.resume();
      }

      if (mode === 'search') {
        const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
        const sessionPromise = ai.live.connect({
          model: 'gemini-2.5-flash-native-audio-preview-09-2025',
          callbacks: {
            onopen: () => {
              const source = audioCtx.createMediaStreamSource(stream);
              const scriptProcessor = audioCtx.createScriptProcessor(4096, 1, 1);
              scriptProcessor.onaudioprocess = (e) => {
                const inputData = e.inputBuffer.getChannelData(0);
                const pcmBlob = createBlob(inputData);
                sessionPromise.then((s) => {
                  try {
                    s.sendRealtimeInput({ media: pcmBlob });
                  } catch (err) {
                    console.error('Failed to send realtime input', err);
                  }
                });
              };
              source.connect(scriptProcessor);
              scriptProcessor.connect(audioCtx.destination);
              setIsListening(true);
            },
            onmessage: async (message: LiveServerMessage) => {
              if (message.serverContent?.inputTranscription) {
                setQuery(message.serverContent.inputTranscription.text);
              }
              if (message.serverContent?.turnComplete) {
                stopListening();
                handleSearch(undefined, message.serverContent?.inputTranscription?.text);
              }
            },
            onerror: (e) => {
              console.error('Live session error', e);
              stopListening();
              showToast('সার্ভারের সাথে সংযোগ বিচ্ছিন্ন হয়েছে।');
            },
            onclose: () => {
              setIsListening(false);
              stopListening();
            }
          },
          config: { 
            responseModalities: [Modality.AUDIO], 
            inputAudioTranscription: {}, 
            systemInstruction: 'You are an accurate Bangla transcriber. Convert spoken word to text precisely.' 
          }
        });
        sessionRef.current = await sessionPromise;
      } else {
        const source = audioCtx.createMediaStreamSource(stream);
        const scriptProcessor = audioCtx.createScriptProcessor(4096, 1, 1);
        practiceRecorderRef.current.chunks = [];
        scriptProcessor.onaudioprocess = (e) => {
          practiceRecorderRef.current.chunks.push(new Float32Array(e.inputBuffer.getChannelData(0)));
        };
        source.connect(scriptProcessor);
        scriptProcessor.connect(audioCtx.destination);
        setIsPracticing(true);
      }
    } catch (err: any) {
      console.error('Microphone access error:', err);
      stopListening();
      showToast('অডিও অ্যাক্সেস পাওয়া যায়নি। ব্রাউজার পারমিশন চেক করুন।');
    }
  };

  const stopListening = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
    if (audioContextRef.current) {
      audioContextRef.current.close().catch(console.error);
      audioContextRef.current = null;
    }
    if (sessionRef.current) {
      sessionRef.current.close?.();
      sessionRef.current = null;
    }
    setIsListening(false);
    setIsPracticing(false);
  };

  const handlePlayVoice = async (text: string, voiceName: string = 'Kore') => {
    if (!text) return;
    const cacheKey = `${text}-${voiceName}`;
    setActiveVoice(cacheKey);
    
    if (!playCtxRef.current) {
      playCtxRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
    }
    const ctx = playCtxRef.current;
    if (ctx.state === 'suspended') await ctx.resume();
    
    try {
      let audioBuffer: AudioBuffer;
      if (audioCache.current.has(cacheKey)) {
        audioBuffer = audioCache.current.get(cacheKey)!;
      } else {
        const base64Audio = await generateSpeech(text, voiceName);
        audioBuffer = await decodeAudioData(decode(base64Audio), ctx, 24000, 1);
        audioCache.current.set(cacheKey, audioBuffer);
      }
      const source = ctx.createBufferSource();
      source.buffer = audioBuffer;
      source.playbackRate.value = playbackSpeed / 100;
      source.connect(ctx.destination);
      source.onended = () => setActiveVoice(null);
      source.start();
    } catch (err) {
      console.error('Playback error', err);
      setActiveVoice(null);
      showToast('অডিও প্লেব্যাক ব্যর্থ হয়েছে।');
    }
  };

  const handleFinishPractice = async () => {
    if (!result) return;
    setAnalyzing(true);
    setFeedback(null);
    
    const recordedChunks = [...practiceRecorderRef.current.chunks];
    stopListening();

    try {
      if (recordedChunks.length === 0) {
        showToast('কোন শব্দ রেকর্ড করা হয়নি।');
        setAnalyzing(false);
        return;
      }

      const totalLength = recordedChunks.reduce((a, c) => a + c.length, 0);
      const fullAudio = new Float32Array(totalLength);
      let offset = 0;
      for (const chunk of recordedChunks) {
        fullAudio.set(chunk, offset);
        offset += chunk.length;
      }
      
      const int16 = new Int16Array(fullAudio.length);
      for (let i = 0; i < fullAudio.length; i++) {
        int16[i] = fullAudio[i] * 32768;
      }
      
      const analysis = await analyzeArticulation(result.word, encode(new Uint8Array(int16.buffer)));
      setFeedback(analysis);
    } catch (err) {
      console.error('Analysis error:', err);
      showToast('উচ্চারণ বিশ্লেষণ ব্যর্থ হয়েছে।');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSearch = async (e?: React.FormEvent, customQuery?: string) => {
    if (e) e.preventDefault();
    const finalQuery = customQuery || query;
    if (!finalQuery.trim()) return;
    setLoading(true);
    setResult(null);
    setFeedback(null);
    setWordImageUrl(null);
    try {
      const data = await getPronunciation(finalQuery);
      setResult(data);
      setImageLoading(true);
      generateWordImage(data.word)
        .then(url => setWordImageUrl(url))
        .catch(() => {
          console.error('Image generation failed');
          setImageLoading(false);
        })
        .finally(() => setImageLoading(false));
    } catch (err) {
      console.error('Search error:', err);
      showToast('শব্দটি খুঁজে পাওয়া যায়নি। সঠিক বানান কি ব্যবহার করেছেন?');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto p-2 md:p-4 -mt-4 md:-mt-8 relative" role="main">
      <FloatingLoader show={loading} message="শব্দ খুঁজে বের করা হচ্ছে..." />
      <FloatingLoader show={analyzing} message="উচ্চারণ বিশ্লেষণ করা হচ্ছে..." />

      <div className="fixed top-4 md:top-8 right-4 md:right-8 z-[100] flex flex-col gap-3 w-[calc(100%-2rem)] md:w-96 pointer-events-none" aria-live="polite">
        {toasts.map((toast) => (
          <div key={toast.id} className={`pointer-events-auto p-4 md:p-5 rounded-xl md:rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.3)] backdrop-blur-3xl border animate-fade-in-up transition-all ${toast.type === 'error' ? 'bg-red-950/80 border-red-500/30 text-red-100' : 'bg-[#011a13]/80 border-[#458B6D]/30 text-emerald-50'}`}>
            <div className="bn-text text-xs md:text-sm font-bold tracking-tight">{toast.message}</div>
          </div>
        ))}
      </div>

      <div className="mb-8 md:mb-12">
        <form onSubmit={handleSearch} className="relative group perspective-1000" role="search">
          <div className="absolute left-3 md:left-6 top-1/2 -translate-y-1/2 z-10">
            <button 
              type="button" 
              onClick={() => isListening ? stopListening() : startListening('search')} 
              aria-label={isListening ? "ভয়েস ইনপুট বন্ধ করুন" : "ভয়েস ইনপুট শুরু করুন"}
              className={`p-2.5 md:p-4 rounded-full transition-all duration-500 focus:ring-4 focus:ring-emerald-500/50 outline-none ${isListening ? 'bg-red-500 text-white animate-pulse shadow-[0_0_30px_rgba(239,68,68,0.5)]' : 'bg-white/5 text-[#458B6D] hover:bg-[#458B6D] hover:text-white border border-white/5 hover:border-transparent shadow-xl'}`}
            >
              <svg className="w-5 h-5 md:w-6 md:h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" /></svg>
            </button>
          </div>
          <label htmlFor="search-input" className="sr-only">শব্দ অনুসন্ধান করুন</label>
          <input 
            id="search-input"
            type="text" 
            value={query} 
            onChange={(e) => setQuery(e.target.value)} 
            placeholder={isListening ? "আপনার কথা শুনছি..." : "অনুসন্ধান করুন..."} 
            className="w-full p-4 md:p-8 pl-12 md:pl-24 pr-24 md:pr-40 rounded-2xl md:rounded-[3rem] shadow-[0_30px_60px_-15px_rgba(0,0,0,0.5)] border-2 transition-all text-lg md:text-2xl bn-text outline-none border-[#458B6D]/20 bg-[#011a13]/60 backdrop-blur-xl text-white placeholder:text-emerald-900 focus:border-[#458B6D] focus:shadow-[0_0_50px_rgba(69,139,109,0.3)]" 
          />
          <button 
            type="submit" 
            disabled={loading} 
            className="absolute right-2 md:right-4 top-2 md:top-4 bottom-2 md:bottom-4 px-6 md:px-12 bg-gradient-to-r from-[#458B6D] to-[#3c7a5f] hover:from-[#458B6D] hover:to-[#458B6D] text-white rounded-xl md:rounded-[2.5rem] font-black bn-text shadow-xl transition-all hover:scale-105 active:scale-95 text-sm md:text-base focus:ring-4 focus:ring-emerald-500/50 outline-none"
          >
            {loading ? '...' : 'খুঁজুন'}
          </button>
        </form>
      </div>

      {result && !loading && (
        <article className="space-y-6 md:space-y-12 animate-fade-in-up" aria-labelledby="word-title">
          <div className="bg-[#011a13]/40 backdrop-blur-2xl rounded-[2rem] md:rounded-[4rem] shadow-[0_50px_100px_rgba(0,0,0,0.4)] overflow-hidden border border-white/10">
            <div className="p-6 md:p-16 border-b border-white/5 bg-gradient-to-br from-white/5 to-transparent">
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-8 md:gap-10">
                <div className="flex-grow w-full md:w-auto">
                  <div className="flex items-center gap-4 md:gap-10 mb-6 md:mb-8">
                    <h2 id="word-title" className="text-3xl sm:text-6xl md:text-8xl font-black text-white bn-text break-words leading-tight tracking-tighter drop-shadow-2xl">{result.word}</h2>
                    <button 
                      onClick={() => handlePlayVoice(result.word)} 
                      aria-label={`${result.word} শব্দটির উচ্চারণ শুনুন`}
                      className="w-12 h-12 md:w-24 md:h-24 bg-[#458B6D] text-white rounded-xl md:rounded-[2.5rem] hover:bg-[#3c7a5f] transition-all shadow-[0_20px_40px_rgba(69,139,109,0.4)] flex items-center justify-center group/play shrink-0 focus:ring-4 focus:ring-emerald-500/50 outline-none"
                    >
                      <svg className="w-6 h-6 md:w-12 md:h-12 transition-transform group-hover/play:scale-110" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/></svg>
                    </button>
                  </div>
                  
                  <div className="flex flex-wrap gap-2 md:gap-4 mb-6 md:mb-8" role="list" aria-label="শব্দের সিলেবলসমূহ">
                    {result.syllables?.map((s, i) => (
                      <span key={i} role="listitem" className="px-4 md:px-8 py-2 md:py-4 bg-[#458B6D] text-white rounded-xl md:rounded-[1.5rem] text-lg md:text-3xl bn-text font-black shadow-lg">{s}</span>
                    ))}
                  </div>

                  <div className="bg-white/5 inline-flex flex-wrap items-center gap-2 md:gap-3 px-4 md:px-6 py-2 md:py-3 rounded-xl md:rounded-2xl border border-white/5 backdrop-blur-sm">
                    <span className="text-[8px] md:text-xs font-black opacity-30 uppercase tracking-[0.2em] md:tracking-[0.3em] text-white">Trans:</span>
                    <span className="text-base md:text-2xl font-bold bn-text text-[#458B6D]" aria-label="ধ্বনিগত রূপান্তর">[{result.phoneticTranscription}]</span>
                  </div>
                </div>

                <div className="w-full md:w-64 lg:w-80 shrink-0">
                  <div className="aspect-square bg-white/5 rounded-2xl md:rounded-[4rem] overflow-hidden border-2 md:border-4 border-white/10 shadow-2xl relative group/image max-w-[200px] md:max-w-none mx-auto">
                    {imageLoading ? (
                      <div className="absolute inset-0 flex items-center justify-center">
                        <div className="w-8 h-8 md:w-12 md:h-12 border-4 border-[#458B6D] border-t-transparent rounded-full animate-spin"></div>
                      </div>
                    ) : wordImageUrl && (
                      <img src={wordImageUrl} alt={`${result.word} শব্দের চাক্ষুষ ধারণা`} className="w-full h-full object-cover transition-transform duration-700 group-hover/image:scale-110" />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent pointer-events-none"></div>
                  </div>
                </div>
              </div>
            </div>

            <div className="p-6 md:p-16 bg-black/30 backdrop-blur-3xl" aria-labelledby="voice-lab-title">
               <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 md:gap-6 mb-8 md:mb-12">
                  <h3 id="voice-lab-title" className="text-[10px] font-black text-[#458B6D] uppercase tracking-[0.2em] md:tracking-[0.4em] flex items-center gap-3 md:gap-4 bn-text">
                      <div className="w-8 md:w-12 h-0.5 bg-gradient-to-r from-transparent to-[#458B6D]" aria-hidden="true"></div>
                      ভয়েস ল্যাব
                  </h3>
                  <div className="flex items-center gap-4 md:gap-6 bg-white/5 px-4 md:px-6 py-2 md:py-3 rounded-xl border border-white/5 w-full sm:w-auto overflow-hidden">
                    <label htmlFor="playback-speed" className="text-[8px] md:text-[10px] font-black text-white opacity-40 uppercase tracking-[0.1em] md:tracking-[0.2em] shrink-0">প্লেব্যাক গতি: {playbackSpeed}%</label>
                    <input id="playback-speed" type="range" min="50" max="200" step="10" value={playbackSpeed} onChange={(e) => setPlaybackSpeed(parseInt(e.target.value))} className="flex-grow w-24 md:w-48 h-1 bg-emerald-900 rounded-full appearance-none cursor-pointer accent-[#458B6D] outline-none focus:ring-2 focus:ring-emerald-500" />
                  </div>
               </div>

               <div className="grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-20">
                 {/* Female Voices Group */}
                 <div className="space-y-4 md:space-y-6">
                   <div className="flex items-center gap-3 md:gap-4">
                     <div className="w-8 h-8 md:w-10 md:h-10 rounded-xl bg-[#458B6D]/20 flex items-center justify-center text-[#458B6D]" aria-hidden="true">
                       <svg className="w-4 h-4 md:w-6 md:h-6" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z" clipRule="evenodd" /></svg>
                     </div>
                     <p className="text-[8px] md:text-[10px] font-black text-white/40 uppercase tracking-[0.2em] md:tracking-[0.3em] bn-text">নারী কণ্ঠ</p>
                   </div>
                   <div className="grid grid-cols-1 gap-3 md:gap-4" role="group" aria-label="নারী কণ্ঠ অপশনসমূহ">
                     {FEMALE_VOICES.map((v) => (
                       <button 
                         key={v.id} 
                         onClick={() => handlePlayVoice(result.word, v.id)} 
                         aria-label={`${v.name} কণ্ঠস্বরে শব্দটি শুনুন (${v.traitAlt})`}
                         className={`group relative p-4 md:p-6 rounded-xl md:rounded-[1.5rem] border-2 text-left transition-all duration-500 flex items-center gap-4 md:gap-6 focus:ring-4 focus:ring-emerald-500/50 outline-none ${activeVoice === `${result.word}-${v.id}` ? 'bg-[#458B6D] border-transparent text-white shadow-xl scale-[1.02]' : 'bg-white/5 border-white/5 hover:border-[#458B6D]/40 hover:bg-white/10'}`}
                       >
                         <div className={`w-10 h-10 md:w-14 md:h-14 rounded-xl flex items-center justify-center text-xl md:text-3xl transition-all duration-500 ${activeVoice === `${result.word}-${v.id}` ? 'bg-white/20' : 'bg-white/5 group-hover:scale-110'}`} aria-hidden="true">
                           {v.icon}
                         </div>
                         <div className="flex-grow overflow-hidden">
                           <div className="bn-text font-black text-base md:text-xl leading-tight mb-1 truncate">{v.name}</div>
                           <div className={`bn-text text-[9px] md:text-[11px] font-medium transition-colors ${activeVoice === `${result.word}-${v.id}` ? 'text-white/80' : 'text-white/40'}`}>{v.trait}</div>
                         </div>
                       </button>
                     ))}
                   </div>
                 </div>

                 {/* Male Voices Group */}
                 <div className="space-y-4 md:space-y-6">
                   <div className="flex items-center gap-3 md:gap-4">
                     <div className="w-8 h-8 md:w-10 md:h-10 rounded-xl bg-blue-900/20 flex items-center justify-center text-blue-400" aria-hidden="true">
                       <svg className="w-4 h-4 md:w-6 md:h-6" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z" clipRule="evenodd" /></svg>
                     </div>
                     <p className="text-[8px] md:text-[10px] font-black text-white/40 uppercase tracking-[0.2em] md:tracking-[0.3em] bn-text">পুরুষ কণ্ঠ</p>
                   </div>
                   <div className="grid grid-cols-1 gap-3 md:gap-4" role="group" aria-label="পুরুষ কণ্ঠ অপশনসমূহ">
                     {MALE_VOICES.map((v) => (
                       <button 
                         key={v.id} 
                         onClick={() => handlePlayVoice(result.word, v.id)} 
                         aria-label={`${v.name} কণ্ঠস্বরে শব্দটি শুনুন (${v.traitAlt})`}
                         className={`group relative p-4 md:p-6 rounded-xl md:rounded-[1.5rem] border-2 text-left transition-all duration-500 flex items-center gap-4 md:gap-6 focus:ring-4 focus:ring-blue-500/50 outline-none ${activeVoice === `${result.word}-${v.id}` ? 'bg-blue-600 border-transparent text-white shadow-xl scale-[1.02]' : 'bg-white/5 border-white/5 hover:border-blue-500/40 hover:bg-white/10'}`}
                       >
                         <div className={`w-10 h-10 md:w-14 md:h-14 rounded-xl flex items-center justify-center text-xl md:text-3xl transition-all duration-500 ${activeVoice === `${result.word}-${v.id}` ? 'bg-white/20' : 'bg-white/5 group-hover:scale-110'}`} aria-hidden="true">
                           {v.icon}
                         </div>
                         <div className="flex-grow overflow-hidden">
                           <div className="bn-text font-black text-base md:text-xl leading-tight mb-1 truncate">{v.name}</div>
                           <div className={`bn-text text-[9px] md:text-[11px] font-medium transition-colors ${activeVoice === `${result.word}-${v.id}` ? 'text-white/80' : 'text-white/40'}`}>{v.trait}</div>
                         </div>
                       </button>
                     ))}
                   </div>
                 </div>
               </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 md:gap-20 p-6 md:p-20">
              <div className="space-y-8 md:space-y-12">
                <section aria-labelledby="meaning-title">
                   <h3 id="meaning-title" className="text-2xl md:text-4xl font-black text-white bn-text mb-6 md:mb-8 tracking-tight">শব্দার্থ ও প্রেক্ষাপট</h3>
                   <div className="bg-white/5 p-6 md:p-12 rounded-2xl md:rounded-[3.5rem] border border-white/10 shadow-inner">
                     <p className="text-[#458B6D] text-xl md:text-4xl bn-text font-black italic leading-tight">"{result.meaning}"</p>
                   </div>
                </section>
                
                {result.rulesApplied?.length > 0 && (
                  <section aria-labelledby="rules-title">
                    <h3 id="rules-title" className="text-[10px] md:text-sm font-black text-[#458B6D] uppercase tracking-[0.2em] md:tracking-[0.4em] mb-4 md:mb-8 bn-text">ব্যবহৃত নিয়মাবলী</h3>
                    <div className="grid grid-cols-1 gap-3 md:gap-4">
                      {result.rulesApplied.map((rule, idx) => (
                        <div key={idx} className="p-4 md:p-6 bg-white/5 border border-white/5 rounded-xl md:rounded-[1.5rem] group hover:bg-white/10 transition-colors">
                          <p className="font-black bn-text text-base md:text-lg text-white mb-1 md:mb-2">{rule.ruleName}</p>
                          <p className="bn-text text-[10px] md:text-xs text-white/40 leading-relaxed">{rule.description}</p>
                        </div>
                      ))}
                    </div>
                  </section>
                )}
              </div>

              <div className="bg-[#06241a]/60 backdrop-blur-3xl rounded-[2rem] md:rounded-[4rem] p-6 md:p-16 text-white shadow-2xl relative overflow-hidden flex flex-col border border-white/10" aria-labelledby="ai-coach-title">
                <div className="relative z-10 mb-8 md:mb-12 flex justify-between items-start">
                  <div>
                    <h3 id="ai-coach-title" className="text-xl md:text-4xl font-black bn-text mb-1 md:mb-2">AI উচ্চারণ কোচ</h3>
                    <p className="text-[#458B6D] text-base md:text-lg bn-text font-bold tracking-widest opacity-60">ফিডব্যাক ল্যাব</p>
                  </div>
                  <button 
                    onClick={() => setUseCamera(!useCamera)} 
                    aria-label={useCamera ? "ক্যামেরা বন্ধ করুন" : "ক্যামেরা চালু করুন"}
                    className={`w-10 h-10 md:w-14 md:h-14 rounded-xl flex items-center justify-center transition-all shrink-0 focus:ring-4 focus:ring-emerald-500/50 outline-none ${useCamera ? 'bg-[#458B6D] shadow-xl' : 'bg-white/5 border border-white/10'}`}
                  >
                    <svg className="w-5 h-5 md:w-6 md:h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" /></svg>
                  </button>
                </div>

                <div className="flex-grow flex flex-col justify-center gap-4 md:gap-6">
                  {useCamera && isPracticing && (
                    <div className="rounded-2xl md:rounded-[2.5rem] overflow-hidden bg-black aspect-video border-2 md:border-4 border-white/10 relative shadow-2xl">
                      <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover mirror" aria-label="আপনার ফেসক্যাম ভিউ" />
                    </div>
                  )}

                  {!isPracticing && !feedback && !analyzing && (
                    <button 
                      onClick={() => startListening('practice')} 
                      className="w-full py-8 md:py-16 px-6 bg-[#458B6D] rounded-2xl md:rounded-[3.5rem] bn-text font-black text-xl md:text-4xl shadow-xl flex flex-col items-center justify-center gap-4 md:gap-6 hover:scale-[1.02] active:scale-95 transition-all group/cta focus:ring-4 focus:ring-emerald-500/50 outline-none"
                    >
                      <div className="w-12 h-12 md:w-20 md:h-20 rounded-full bg-white/20 flex items-center justify-center group-hover/cta:scale-110 transition-transform" aria-hidden="true">
                        <svg className="w-6 h-6 md:u-10 md:h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" /></svg>
                      </div>
                      <span className="tracking-tight text-lg md:text-4xl">অনুশীলন শুরু করুন</span>
                    </button>
                  )}

                  {isPracticing && (
                    <button 
                      onClick={handleFinishPractice} 
                      className="w-full py-8 md:py-16 bg-red-600 rounded-2xl md:rounded-[3.5rem] bn-text font-black text-xl md:text-4xl shadow-xl animate-pulse focus:ring-4 focus:ring-red-500/50 outline-none"
                    >
                      রেকর্ডিং বন্ধ করুন
                    </button>
                  )}

                  {feedback && (
                    <div className="animate-fade-in space-y-4 md:space-y-6" aria-live="polite">
                      <div className="bg-white/5 p-6 md:p-12 rounded-2xl md:rounded-[3.5rem] border border-white/10 shadow-inner">
                        <div className="flex justify-between items-baseline mb-4 md:mb-8">
                          <span className="text-[8px] md:text-xs font-black uppercase text-[#458B6D] tracking-[0.2em] md:tracking-[0.4em]">স্কোর</span>
                          <span className="text-4xl md:text-7xl font-black text-white">{feedback.score}%</span>
                        </div>
                        <p className="bn-text text-base md:text-2xl font-black text-emerald-100 leading-tight mb-4 md:mb-8">"{feedback.feedback}"</p>
                        
                        <div className="space-y-1.5" role="list" aria-label="পরামর্শসমূহ">
                           {feedback.suggestions.slice(0, 2).map((s, i) => (
                             <div key={i} role="listitem" className="flex items-center gap-2 text-[10px] md:text-sm font-bold bn-text opacity-60">
                               <div className="w-1 md:w-1.5 h-1 md:h-1.5 rounded-full bg-[#458B6D]" aria-hidden="true"></div>
                               {s}
                             </div>
                           ))}
                        </div>
                      </div>
                      <button 
                        onClick={() => setFeedback(null)} 
                        className="w-full py-4 md:py-6 bg-white/5 hover:bg-white/10 rounded-xl md:rounded-[1.5rem] bn-text font-black text-[10px] md:text-sm tracking-widest uppercase border border-white/5 transition-colors focus:ring-2 focus:ring-emerald-500 outline-none"
                      >
                        আবার চেষ্টা করুন
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </article>
      )}
    </div>
  );
};

export default WordSearch;