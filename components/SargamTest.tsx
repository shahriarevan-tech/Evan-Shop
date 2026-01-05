import React, { useState, useRef, useEffect } from 'react';
import { analyzeSargam, generateSpeech } from '../services/gemini';
import { SargamAnalysis } from '../types';
import { createBlob, encode, decode, decodeAudioData } from '../utils/audio';

const OCTAVES = [
  { id: 'udara', name: 'উদারা', description: 'মন্দসপ্তক (নিচু স্বর)', color: 'bg-blue-900/20', activeColor: 'bg-blue-600/40 border-blue-500' },
  { id: 'mudara', name: 'মুদারা', description: 'মধ্যসপ্তক (স্বাভাবিক)', color: 'bg-[#458B6D]/20', activeColor: 'bg-[#458B6D]/40 border-[#458B6D]' },
  { id: 'tara', name: 'তারা', description: 'তারসপ্তক (উঁচু স্বর)', color: 'bg-amber-900/20', activeColor: 'bg-amber-600/40 border-amber-500' },
];

const NOTES = ['সা', 'রে', 'গা', 'মা', 'পা', 'ধা', 'নি'];

const SargamTest: React.FC = () => {
  const [selectedOctave, setSelectedOctave] = useState(OCTAVES[1]);
  const [selectedNote, setSelectedNote] = useState(NOTES[0]);
  const [threshold, setThreshold] = useState(75);
  const [isRecording, setIsRecording] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState<SargamAnalysis | null>(null);

  const streamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const chunksRef = useRef<Float32Array[]>([]);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const startPractice = async () => {
    if (!navigator.mediaDevices?.getUserMedia) return;
    
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        }, 
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
          facingMode: "user"
        } 
      });
      streamRef.current = stream;
      if (videoRef.current) videoRef.current.srcObject = stream;
      
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      audioContextRef.current = audioCtx;
      
      if (audioCtx.state === 'suspended') {
        await audioCtx.resume();
      }

      const source = audioCtx.createMediaStreamSource(stream);
      const scriptProcessor = audioCtx.createScriptProcessor(4096, 1, 1);
      chunksRef.current = [];
      scriptProcessor.onaudioprocess = (e) => chunksRef.current.push(new Float32Array(e.inputBuffer.getChannelData(0)));
      source.connect(scriptProcessor);
      scriptProcessor.connect(audioCtx.destination);
      setIsRecording(true);
      setResult(null);
    } catch (err) { 
      console.error('Sargam access error:', err);
      stopResources();
    }
  };

  const stopResources = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
    if (audioContextRef.current) {
      audioContextRef.current.close().catch(console.error);
      audioContextRef.current = null;
    }
    if (videoRef.current) videoRef.current.srcObject = null;
    setIsRecording(false);
  };

  const stopAndAnalyze = async () => {
    setAnalyzing(true);
    
    const recordedChunks = [...chunksRef.current];
    stopResources();

    try {
      if (recordedChunks.length === 0) {
        setAnalyzing(false);
        return;
      }

      const totalLength = recordedChunks.reduce((a, c) => a + c.length, 0);
      const fullAudio = new Float32Array(totalLength);
      let offset = 0;
      for (const chunk of recordedChunks) { fullAudio.set(chunk, offset); offset += chunk.length; }
      
      const int16 = new Int16Array(fullAudio.length);
      for (let i = 0; i < fullAudio.length; i++) int16[i] = fullAudio[i] * 32768;
      
      const analysis = await analyzeSargam(selectedOctave.name, selectedNote, encode(new Uint8Array(int16.buffer)));
      setResult(analysis);
    } catch (err) { 
      console.error('Sargam analysis error:', err);
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-2 md:px-4 py-4 md:py-8">
      <div className="bg-[#011a13]/60 backdrop-blur-md rounded-2xl md:rounded-[2.5rem] shadow-2xl overflow-hidden border border-white/10">
        <div className="p-6 md:p-10 bg-[#458B6D] text-white">
          <h2 className="text-2xl md:text-4xl font-black bn-text mb-2">সপ্তক ও সারগম মাস্টার</h2>
          <p className="text-white/80 bn-text text-sm opacity-80">স্বর-রেওয়াজ ও সঠিকতা পরীক্ষা</p>
        </div>

        <div className="p-5 md:p-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 md:gap-4 mb-8">
            {OCTAVES.map((oct) => (
              <button key={oct.id} onClick={() => setSelectedOctave(oct)} className={`p-4 md:p-6 rounded-2xl border-2 transition-all bn-text text-left ${selectedOctave.id === oct.id ? oct.activeColor + ' shadow-lg scale-[1.02] text-white' : 'bg-white/5 border-white/5 text-white/40 hover:border-[#458B6D]/40'}`}>
                <div className="font-black text-lg md:text-xl mb-1">{oct.name}</div>
                <div className="text-[10px] md:text-xs opacity-70 leading-tight">{oct.description}</div>
              </button>
            ))}
          </div>

          <div className="bg-black/20 p-4 md:p-6 rounded-2xl mb-8 border border-white/5">
            <p className="text-[10px] uppercase font-black text-white/30 tracking-widest mb-4 text-center">স্বর নির্বাচন</p>
            <div className="flex flex-wrap justify-center gap-2">
              {NOTES.map((note) => (
                <button key={note} onClick={() => setSelectedNote(note)} className={`w-12 h-12 md:w-14 md:h-14 rounded-xl font-black text-lg md:text-xl bn-text transition-all ${selectedNote === note ? 'bg-[#458B6D] text-white shadow-lg scale-110' : 'bg-white/5 text-white/30 border border-white/5 hover:border-[#458B6D]/30'}`}>
                  {note}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
            <div className="aspect-video md:aspect-square bg-black rounded-2xl overflow-hidden shadow-xl relative border-4 border-[#458B6D]/20">
              <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover mirror" />
              {isRecording && <div className="absolute top-4 left-4 flex items-center gap-2 bg-red-600 text-white px-3 py-1 rounded-full text-[10px] font-black animate-pulse">RECORDING</div>}
            </div>

            <div className="flex flex-col gap-4">
              <div className="p-5 md:p-6 bg-[#458B6D]/10 rounded-2xl border border-[#458B6D]/20">
                <h4 className="font-black text-[#458B6D] bn-text text-lg mb-2">গাইড</h4>
                <p className="bn-text text-white/80 text-sm leading-relaxed">
                  {selectedOctave.id === 'udara' && "পেটের গভীর থেকে শব্দ বের করুন। নিচু স্কেলে সাধ্যমতো স্বরটি রাখুন।"}
                  {selectedOctave.id === 'mudara' && "স্বাভাবিক কথা বলার ভঙ্গিতে উচ্চারণ করুন। এটি মধ্যবর্তী সপ্তক।"}
                  {selectedOctave.id === 'tara' && "মুখ বড় করে হাঁ করুন এবং কন্ঠ উঁচু স্বরে বের করুন। তারসপ্তকের জন্য শার্প ভয়েস জরুরি।"}
                </p>
              </div>

              <button onClick={isRecording ? stopAndAnalyze : startPractice} disabled={analyzing} className={`w-full py-5 md:py-6 rounded-2xl font-black bn-text text-xl text-white transition-all shadow-xl ${isRecording ? 'bg-red-600 animate-pulse' : 'bg-[#458B6D] hover:bg-[#3c7a5f]'}`}>
                {analyzing ? '...' : isRecording ? 'বন্ধ করুন' : 'রেকর্ড শুরু'}
              </button>
            </div>
          </div>

          {result && (
            <div className="mt-8 md:mt-12 p-6 md:p-8 bg-black/30 rounded-2xl md:rounded-[2rem] border border-white/5 animate-fade-in-up">
              <div className="flex flex-col sm:flex-row justify-between items-center gap-4 mb-6 md:mb-8">
                <h3 className="text-xl md:text-2xl font-black bn-text text-white">রিপোর্ট</h3>
                <div className={`px-5 py-2 rounded-xl text-white font-black text-sm ${result.pitchAccuracy >= threshold ? 'bg-emerald-600' : 'bg-amber-600'}`}>
                  {result.pitchAccuracy >= threshold ? 'সফল!' : 'আবার চেষ্টা'}
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <div className="flex justify-between text-[10px] font-black uppercase text-white/40"><span>সঠিকতা</span><span className="text-[#458B6D]">{result.pitchAccuracy}%</span></div>
                  <div className="w-full h-4 bg-white/5 rounded-full overflow-hidden"><div className="h-full bg-[#458B6D] shadow-[0_0_10px_rgba(69,139,109,0.5)] transition-all duration-1000" style={{ width: `${result.pitchAccuracy}%` }}></div></div>
                </div>
                <div className="bg-white/5 p-4 rounded-xl border border-white/5"><p className="bn-text text-white/80 text-sm italic leading-snug">"{result.resonanceFeedback}"</p></div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default SargamTest;