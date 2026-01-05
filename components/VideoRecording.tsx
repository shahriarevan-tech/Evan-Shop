import React, { useState, useRef, useEffect } from 'react';

type VideoQuality = 'SD' | 'HD' | 'UHD';

interface QualityPreset {
  label: string;
  bnLabel: string;
  width: number;
  height: number;
  desc: string;
}

const QUALITY_PRESETS: Record<VideoQuality, QualityPreset> = {
  SD: { label: '480p', bnLabel: 'এসডি', width: 854, height: 480, desc: 'স্ট্যান্ডার্ড ডেফিনিশন' },
  HD: { label: '1080p', bnLabel: 'এইচডি', width: 1920, height: 1080, desc: 'হাই ডেফিনিশন' },
  UHD: { label: '2160p', bnLabel: 'ইউএইচডি', width: 3840, height: 2160, desc: '৪কে আল্ট্রা এইচডি' },
};

const VideoRecording: React.FC = () => {
  const [quality, setQuality] = useState<VideoQuality>('HD');
  const [recording, setRecording] = useState(false);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [duration, setDuration] = useState(0);
  const [isMirrored, setIsMirrored] = useState(true);
  const [showGuide, setShowGuide] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      stopStream();
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const startStream = async () => {
    try {
      const preset = QUALITY_PRESETS[quality];
      const constraints = {
        audio: true,
        video: {
          width: { ideal: preset.width },
          height: { ideal: preset.height },
          aspectRatio: 1.7777777778, // 16:9
          facingMode: "user"
        }
      };
      const mediaStream = await navigator.mediaDevices.getUserMedia(constraints);
      setStream(mediaStream);
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
      }
    } catch (err) {
      console.error('Camera access denied:', err);
      alert('ক্যামেরা এবং মাইক্রোফোন অ্যাক্সেস করতে ব্যর্থ হয়েছে। আপনার হার্ডওয়্যার নির্বাচিত কোয়ালিটি সাপোর্ট নাও করতে পারে।');
    }
  };

  const stopStream = () => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      setStream(null);
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  };

  const startRecording = () => {
    if (!stream) return;
    chunksRef.current = [];
    
    // Attempt high quality webm with codec selection
    let options: MediaRecorderOptions = { mimeType: 'video/webm;codecs=vp9,opus' };
    if (!MediaRecorder.isTypeSupported(options.mimeType)) {
      options = { mimeType: 'video/webm;codecs=vp8,opus' };
    }
    
    const mediaRecorder = new MediaRecorder(stream, options);
    mediaRecorderRef.current = mediaRecorder;

    mediaRecorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunksRef.current.push(e.data);
    };

    mediaRecorder.onstop = () => {
      const blob = new Blob(chunksRef.current, { type: 'video/webm' });
      const url = URL.createObjectURL(blob);
      setRecordedUrl(url);
    };

    mediaRecorder.start(1000);
    setRecording(true);
    setDuration(0);
    setRecordedUrl(null);
    timerRef.current = window.setInterval(() => {
      setDuration(prev => prev + 1);
    }, 1000);
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && recording) {
      mediaRecorderRef.current.stop();
      setRecording(false);
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    }
  };

  const downloadVideo = () => {
    if (recordedUrl) {
      const a = document.createElement('a');
      a.href = recordedUrl;
      const q = QUALITY_PRESETS[quality].label;
      a.download = `pro_practice_${q}_${new Date().getTime()}.webm`;
      a.click();
    }
  };

  const formatDuration = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const secs = sec % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="max-w-6xl mx-auto px-2 sm:px-4 py-6 md:py-10 animate-fade-in-up" role="region" aria-labelledby="studio-title">
      <div className="bg-[#011a13]/90 backdrop-blur-2xl rounded-[2.5rem] md:rounded-[4rem] shadow-[0_50px_100px_rgba(0,0,0,0.6)] overflow-hidden border border-white/10 relative">
        
        {/* Unrestricted Performance Banner */}
        <div 
          className="bg-emerald-500/20 border-b border-white/10 px-4 md:px-8 py-3 flex items-center justify-between overflow-x-auto no-scrollbar whitespace-nowrap"
          role="complementary"
        >
           <div className="flex items-center gap-6">
             <div className="flex items-center gap-2">
               <span className="text-[10px] font-black uppercase tracking-[0.2em] text-emerald-400">Quality:</span>
               <span className="text-[10px] font-bold text-white uppercase">{QUALITY_PRESETS[quality].bnLabel} {QUALITY_PRESETS[quality].label}</span>
             </div>
             <div className="flex items-center gap-2 border-l border-white/20 pl-6">
               <span className="text-[10px] font-black uppercase tracking-[0.2em] text-emerald-400">Resolution:</span>
               <span className="text-[10px] font-bold text-white">{QUALITY_PRESETS[quality].width} x {QUALITY_PRESETS[quality].height}</span>
             </div>
           </div>
           <div className="flex items-center gap-3 ml-4">
             <div className={`w-2.5 h-2.5 rounded-full ${stream ? 'bg-emerald-400 shadow-[0_0_15px_rgba(52,211,153,1)]' : 'bg-red-500'}`}></div>
             <span className="text-[10px] font-black uppercase tracking-[0.2em] text-white/60">
                {stream ? 'STUDIO READY' : 'OFFLINE'}
             </span>
           </div>
        </div>

        {/* Header Section */}
        <div className="p-8 md:p-14 bg-gradient-to-br from-[#065f46] to-[#01110a] text-white flex flex-col md:flex-row justify-between items-center gap-8">
          <div className="text-center md:text-left">
            <h2 id="studio-title" className="text-4xl md:text-7xl font-black bn-text mb-4 tracking-tighter text-emerald-400 drop-shadow-2xl">প্রো ফেসক্যাম স্টুডিও</h2>
            <p className="text-white/70 bn-text text-lg md:text-xl font-medium max-w-2xl leading-relaxed">আপনার পছন্দমতো রেজোলিউশনে ভিডিও রেকর্ড করুন এবং প্রমিত উচ্চারণ অনুশীলন করুন।</p>
          </div>
          
          <div className="flex flex-col items-center md:items-end gap-4 w-full md:w-auto">
             {recording && (
               <div className="bg-red-600 px-8 py-4 rounded-3xl flex items-center gap-5 shadow-[0_0_50px_rgba(220,38,38,0.6)] animate-pulse border border-white/30">
                 <div className="w-4 h-4 bg-white rounded-full"></div>
                 <span className="text-white font-black text-2xl tracking-tighter font-mono">{formatDuration(duration)}</span>
                 <span className="text-xs font-black uppercase tracking-[0.3em] border-l border-white/30 pl-5">RECORDING</span>
               </div>
             )}
          </div>
        </div>

        <div className="p-4 sm:p-8 md:p-16 space-y-10 md:space-y-16">
          
          {/* Quality Selector */}
          {!stream && !recordedUrl && (
            <div className="flex flex-col items-center gap-6">
               <p className="bn-text text-white/40 text-sm font-black uppercase tracking-[0.3em]">ভিডিও কোয়ালিটি নির্বাচন করুন</p>
               <div className="flex flex-wrap justify-center gap-4">
                  {(Object.keys(QUALITY_PRESETS) as VideoQuality[]).map((q) => (
                    <button
                      key={q}
                      onClick={() => setQuality(q)}
                      className={`px-8 py-4 rounded-2xl border-2 transition-all flex flex-col items-center gap-1 ${quality === q ? 'bg-emerald-600 border-emerald-400 text-white shadow-xl scale-105' : 'bg-white/5 border-white/10 text-white/40 hover:bg-white/10'}`}
                    >
                      <span className="font-black text-xl uppercase">{QUALITY_PRESETS[q].bnLabel}</span>
                      <span className="text-[10px] font-bold opacity-60">{QUALITY_PRESETS[q].label}</span>
                    </button>
                  ))}
               </div>
            </div>
          )}

          {/* Main Cinema Area */}
          <div className="relative group/studio w-full shadow-2xl">
            <div className={`relative aspect-video bg-[#000] rounded-[2rem] md:rounded-[4rem] overflow-hidden border-8 transition-all duration-1000 ${recording ? 'border-red-600' : 'border-emerald-500/20'}`}>
              
              {!stream && !recordedUrl && (
                <div className="absolute inset-0 flex flex-col items-center justify-center space-y-8 z-20 px-8 text-center bg-black/40 backdrop-blur-sm">
                  <div className="w-24 h-24 md:w-40 md:h-40 rounded-full bg-emerald-500/10 flex items-center justify-center text-emerald-500 border-2 border-emerald-500/20 shadow-inner">
                    <svg className="w-12 h-12 md:w-20 md:h-20" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1" d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" /></svg>
                  </div>
                  <button 
                    onClick={startStream}
                    className="w-full sm:w-auto px-16 py-8 bg-emerald-600 text-white bn-text font-black text-2xl md:text-4xl rounded-[2.5rem] hover:bg-emerald-500 transition-all shadow-[0_20px_50px_rgba(5,150,105,0.4)] active:scale-95 flex items-center justify-center gap-5"
                  >
                    সেশন শুরু করুন
                  </button>
                </div>
              )}

              {stream && !recordedUrl && (
                <>
                  <video 
                    ref={videoRef} 
                    autoPlay 
                    playsInline 
                    muted 
                    className={`w-full h-full object-cover transition-all duration-1000 ${isMirrored ? 'mirror' : ''} ${recording ? 'brightness-110 saturate-110' : 'brightness-90'}`}
                  />
                  
                  {/* Cinema Overlays */}
                  <div className="absolute inset-0 pointer-events-none bg-gradient-to-t from-black/60 via-transparent to-black/20"></div>
                  
                  {/* Corner Viewfinder Marks */}
                  <div className="absolute top-12 left-12 w-16 h-16 border-t-[6px] border-l-[6px] border-emerald-500/40 rounded-tl-3xl"></div>
                  <div className="absolute top-12 right-12 w-16 h-16 border-t-[6px] border-r-[6px] border-emerald-500/40 rounded-tr-3xl"></div>
                  <div className="absolute bottom-12 left-12 w-16 h-16 border-b-[6px] border-l-[6px] border-emerald-500/40 rounded-bl-3xl"></div>
                  <div className="absolute bottom-12 right-12 w-16 h-16 border-b-[6px] border-r-[6px] border-emerald-500/40 rounded-br-3xl"></div>

                  {/* Pro Controls */}
                  <div className="absolute bottom-12 left-12 right-12 flex justify-between items-center z-20 pointer-events-none">
                    <div className="flex gap-5 pointer-events-auto">
                      <button 
                        onClick={() => setIsMirrored(!isMirrored)} 
                        className={`p-5 rounded-3xl backdrop-blur-3xl border transition-all ${isMirrored ? 'bg-emerald-600 border-white/30 text-white shadow-2xl' : 'bg-black/80 border-white/10 text-white/40'}`}
                        title="Mirror View"
                      >
                        <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" /></svg>
                      </button>
                      <button 
                        onClick={() => setShowGuide(!showGuide)} 
                        className={`p-5 rounded-3xl backdrop-blur-3xl border transition-all ${showGuide ? 'bg-emerald-600 border-white/30 text-white shadow-2xl' : 'bg-black/80 border-white/10 text-white/40'}`}
                        title="Composition Guide"
                      >
                        <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>
                      </button>
                    </div>
                  </div>
                </>
              )}

              {recordedUrl && (
                <div className="w-full h-full flex flex-col bg-black">
                   <video 
                    src={recordedUrl} 
                    controls 
                    className="w-full h-full object-contain"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Action Hub */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-8 w-full">
            {!recording && stream && !recordedUrl && (
              <button 
                onClick={startRecording}
                className="w-full sm:w-auto px-20 py-10 bg-red-600 text-white bn-text font-black text-3xl md:text-5xl rounded-[3rem] shadow-[0_30px_70px_rgba(220,38,38,0.5)] hover:bg-red-700 hover:scale-105 active:scale-95 transition-all flex items-center justify-center gap-8 group"
              >
                <div className="w-8 h-8 bg-white rounded-full shadow-inner animate-pulse"></div>
                রেকর্ড করুন
              </button>
            )}

            {recording && (
              <button 
                onClick={stopRecording}
                className="w-full sm:w-auto px-20 py-10 bg-white text-slate-900 bn-text font-black text-3xl md:text-5xl rounded-[3rem] shadow-2xl hover:bg-slate-100 active:scale-95 transition-all flex items-center justify-center gap-8"
              >
                <div className="w-8 h-8 bg-red-600 rounded-lg"></div>
                থামুন
              </button>
            )}

            {recordedUrl && (
              <div className="flex flex-col sm:flex-row gap-6 w-full sm:w-auto">
                <button 
                  onClick={() => { setRecordedUrl(null); startStream(); }}
                  className="w-full sm:w-auto px-12 py-10 bg-white/5 hover:bg-white/10 text-white bn-text font-black text-2xl rounded-[3rem] border border-white/20 transition-all flex items-center justify-center gap-5"
                >
                  নতুন সেশন
                </button>
                <button 
                  onClick={downloadVideo}
                  className="w-full sm:w-auto px-16 py-10 bg-emerald-600 text-white bn-text font-black text-3xl md:text-5xl rounded-[3rem] shadow-[0_30px_70px_rgba(16,185,129,0.5)] hover:bg-emerald-500 hover:scale-105 active:scale-95 transition-all flex items-center justify-center gap-8"
                >
                  ভিডিও সেভ করুন
                </button>
              </div>
            )}

            {stream && !recording && !recordedUrl && (
              <button 
                onClick={stopStream}
                className="w-full sm:w-auto px-12 py-10 bg-white/5 text-white/40 bn-text font-black text-2xl rounded-[3rem] border border-white/10 hover:text-red-400 transition-all"
              >
                ক্লোজ স্টুডিও
              </button>
            )}
          </div>

          {/* Performance Specs Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-8 pt-10 border-t border-white/5">
            <div className="bg-emerald-500/5 p-10 rounded-[4rem] border border-white/5 text-center transition-all hover:bg-emerald-500/10">
               <span className="block text-emerald-400 font-black text-4xl mb-3 tracking-tighter">{QUALITY_PRESETS[quality].bnLabel}</span>
               <span className="bn-text text-white/30 text-sm font-black uppercase tracking-[0.3em]">{QUALITY_PRESETS[quality].desc}</span>
            </div>
            <div className="bg-emerald-500/5 p-10 rounded-[4rem] border border-white/5 text-center transition-all hover:bg-emerald-500/10">
               <span className="block text-emerald-400 font-black text-4xl mb-3 tracking-tighter">16:9</span>
               <span className="bn-text text-white/30 text-sm font-black uppercase tracking-[0.3em]">Cinema Wide</span>
            </div>
            <div className="bg-emerald-500/5 p-10 rounded-[4rem] border border-white/5 text-center transition-all hover:bg-emerald-500/10">
               <span className="block text-emerald-400 font-black text-4xl mb-3 tracking-tighter">PRO</span>
               <span className="bn-text text-white/30 text-sm font-black uppercase tracking-[0.3em]">Unlimited Recording</span>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
};

export default VideoRecording;