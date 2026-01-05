import React, { useState, useRef, useEffect } from 'react';
import { generateSpeech, analyzeExercise, generateWordImage } from '../services/gemini';
import { TrainingExercise, ExerciseAnalysis } from '../types';
import { encode, decode, decodeAudioData } from '../utils/audio';

const EXERCISES: TrainingExercise[] = [
  { id: 'breath-1', category: 'breath', title: 'দম চর্চা: দীর্ঘ স্বর', description: 'একদমে একটি স্বরধ্বনি লম্বা সময় ধরে রাখা।', instruction: 'নাক দিয়ে শ্বাস নিন এবং "আআআ..." শব্দ লম্বা করুন।', target: 'আ' },
  { id: 'warmup-1', category: 'warmup', title: 'স্বর সাধনা: সংবৃত ও বিবৃত', description: 'মুখের পেশী নমনীয় করার অনুশীলন।', instruction: 'ঠোঁট গোল করে "ও" এবং প্রশস্ত করে "অ্যা" উচ্চারণ করুন।', target: 'ও - অ্যা' },
  { id: 'articulation-1', category: 'articulation', title: 'মহাপ্রাণ ধ্বনি ড্রিল', description: 'অল্পপ্রাণ ও মহাপ্রাণ ধ্বনির পার্থক্য।', instruction: 'স্পষ্টভাবে জোড়ায় জোড়ায় বলুন: প - ফ, ব - ভ।', target: 'প ফ ব ভ' },
];

const VoiceTraining: React.FC = () => {
  const [selectedExercise, setSelectedExercise] = useState<TrainingExercise | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [feedback, setFeedback] = useState<ExerciseAnalysis | null>(null);
  const [exerciseImageUrl, setExerciseImageUrl] = useState<string | null>(null);
  const [activeSpeech, setActiveSpeech] = useState(false);

  const streamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const chunksRef = useRef<Float32Array[]>([]);

  useEffect(() => {
    if (selectedExercise) {
      setExerciseImageUrl(null);
      generateWordImage(selectedExercise.title).then(setExerciseImageUrl);
      setFeedback(null);
    }
  }, [selectedExercise]);

  const startExercise = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      audioContextRef.current = audioCtx;
      const source = audioCtx.createMediaStreamSource(stream);
      const scriptProcessor = audioCtx.createScriptProcessor(4096, 1, 1);
      chunksRef.current = [];
      scriptProcessor.onaudioprocess = (e) => chunksRef.current.push(new Float32Array(e.inputBuffer.getChannelData(0)));
      source.connect(scriptProcessor);
      scriptProcessor.connect(audioCtx.destination);
      setIsRecording(true);
    } catch (err) { console.error(err); }
  };

  const stopAndAnalyze = async () => {
    if (!selectedExercise) return;
    setIsRecording(false);
    setAnalyzing(true);
    try {
      const totalLength = chunksRef.current.reduce((a, c) => a + c.length, 0);
      const fullAudio = new Float32Array(totalLength);
      let offset = 0;
      for (const chunk of chunksRef.current) { fullAudio.set(chunk, offset); offset += chunk.length; }
      const int16 = new Int16Array(fullAudio.length);
      for (let i = 0; i < fullAudio.length; i++) int16[i] = fullAudio[i] * 32768;
      const analysis = await analyzeExercise(selectedExercise.title, selectedExercise.target, encode(new Uint8Array(int16.buffer)));
      setFeedback(analysis);
    } catch (err) { console.error(err); } finally {
      setAnalyzing(false);
      streamRef.current?.getTracks().forEach(t => t.stop());
    }
  };

  const playGuidance = async () => {
    if (!selectedExercise) return;
    setActiveSpeech(true);
    try {
      const base64Audio = await generateSpeech(selectedExercise.instruction, 'Zephyr');
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      const buffer = await decodeAudioData(decode(base64Audio), ctx, 24000, 1);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      source.onended = () => setActiveSpeech(false);
      source.start();
    } catch (err) { setActiveSpeech(false); }
  };

  return (
    <div className="max-w-6xl mx-auto px-2 md:px-4 py-4 md:py-8">
      <div className="flex flex-col lg:flex-row gap-6 md:gap-8">
        <div className="w-full lg:w-1/3 space-y-4">
          <div className="bg-[#458B6D] p-6 rounded-2xl shadow-xl border border-white/10">
            <h2 className="text-xl md:text-2xl font-black bn-text text-white mb-1">প্রশিক্ষণ মডিউল</h2>
            <p className="bn-text text-xs text-white/80">একটি অনুশীলন নির্বাচন করুন</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3 max-h-[300px] lg:max-h-none overflow-y-auto lg:overflow-visible pr-1 no-scrollbar">
            {EXERCISES.map((ex) => (
              <button key={ex.id} onClick={() => setSelectedExercise(ex)} className={`w-full p-4 md:p-5 rounded-xl text-left transition-all border-2 flex items-center gap-4 ${selectedExercise?.id === ex.id ? 'bg-[#458B6D] border-white/40 text-white shadow-lg scale-[1.02]' : 'bg-[#458B6D]/20 border-white/10 hover:bg-[#458B6D]/40 text-white/80'}`}>
                <div className={`w-8 h-8 rounded-lg shrink-0 flex items-center justify-center ${selectedExercise?.id === ex.id ? 'bg-white/20' : 'bg-[#458B6D]/30 text-white'}`}>🎙️</div>
                <div className="bn-text font-black text-sm md:text-base leading-tight">{ex.title}</div>
              </button>
            ))}
          </div>
        </div>

        <div className="flex-grow">
          {selectedExercise ? (
            <div className="bg-[#011a13]/60 backdrop-blur-md rounded-2xl md:rounded-[2.5rem] shadow-2xl border border-white/10 overflow-hidden animate-fade-in-up">
              <div className="p-6 md:p-10 bg-[#458B6D] text-white">
                <h3 className="text-xl md:text-2xl font-black bn-text mb-1">{selectedExercise.title}</h3>
                <p className="bn-text text-[10px] md:text-xs text-white/80">{selectedExercise.description}</p>
              </div>

              <div className="p-6 md:p-10">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-12">
                  <div className="space-y-6">
                    <div className="bg-white/5 p-5 md:p-8 rounded-2xl border border-white/5">
                      <p className="bn-text text-lg md:text-xl text-white font-bold leading-relaxed">{selectedExercise.instruction}</p>
                      <button onClick={playGuidance} disabled={activeSpeech} className="mt-4 flex items-center gap-2 text-[#458B6D] font-black bn-text text-xs hover:text-white transition-colors">
                        <div className={`p-1.5 rounded-full ${activeSpeech ? 'bg-[#458B6D] text-white animate-pulse' : 'bg-[#458B6D]/20'}`}><svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 20 20"><path d="M9.383 3.076A1 1 0 0110 4v12a1 1 0 01-1.707.707L4.586 13H2a1 1 0 01-1-1V8a1 1 0 011-1h2.586l3.707-3.707a1 1 0 011.09-.217z"/></svg></div>
                        নির্দেশনা শুনুন
                      </button>
                    </div>
                    <button onClick={isRecording ? stopAndAnalyze : startExercise} disabled={analyzing} className={`w-full py-5 md:py-6 rounded-2xl font-black bn-text text-xl text-white shadow-xl transition-all ${isRecording ? 'bg-red-600 animate-pulse' : 'bg-[#458B6D] hover:bg-[#3c7a5f]'}`}>
                      {analyzing ? '...' : isRecording ? 'বন্ধ করুন' : 'রেকর্ড শুরু'}
                    </button>
                  </div>

                  <div className="space-y-4">
                    <div className="aspect-square rounded-2xl md:rounded-[2rem] bg-black/40 border-2 border-white/5 shadow-lg overflow-hidden relative">
                      {exerciseImageUrl ? <img src={exerciseImageUrl} alt="" className="w-full h-full object-cover" /> : <div className="absolute inset-0 flex items-center justify-center animate-pulse"><div className="w-6 h-6 border-2 border-[#458B6D] border-t-transparent rounded-full animate-spin"></div></div>}
                    </div>
                    <div className="p-4 bg-white/5 rounded-xl border border-white/5 text-center"><p className="text-[10px] uppercase text-white/40 mb-1">লক্ষ্যধ্বনি</p><p className="text-2xl font-black bn-text text-[#458B6D]">{selectedExercise.target}</p></div>
                  </div>
                </div>

                {feedback && (
                  <div className="mt-8 md:mt-12 p-6 md:p-8 bg-[#458B6D]/20 rounded-2xl md:rounded-[2rem] border border-[#458B6D]/30 animate-fade-in-up">
                    <div className="flex flex-col sm:flex-row justify-between items-center gap-4 mb-6">
                      <h4 className="text-xl font-black bn-text text-white">রিপোর্ট</h4>
                      <div className="text-3xl font-black text-[#458B6D]">{feedback.score}%</div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="bg-black/20 p-4 rounded-xl shadow-sm border border-white/5"><p className="text-[10px] text-white/40 mb-1 uppercase">প্রবাহ</p><p className="bn-text text-sm font-bold text-white">"{feedback.fluency}"</p></div>
                      <div className="bg-black/20 p-4 rounded-xl shadow-sm border border-white/5"><p className="text-[10px] text-white/40 mb-1 uppercase">পরামর্শ</p><p className="bn-text text-[11px] leading-snug text-white/80">{feedback.technicalFeedback}</p></div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center bg-[#458B6D]/5 rounded-2xl border-2 border-dashed border-white/10 p-12 text-center text-white/20">
               <div className="text-4xl mb-4 opacity-20">🎙️</div>
               <h3 className="text-xl font-black bn-text">অনুশীলন নির্বাচন করুন</h3>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default VoiceTraining;