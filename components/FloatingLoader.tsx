import React, { useState, useEffect } from 'react';

interface FloatingLoaderProps {
  show: boolean;
  message?: string;
}

const MESSAGES = [
  'প্রক্রিয়া করা হচ্ছে...',
  'AI বিশ্লেষণ করছে...',
  'শব্দ পরীক্ষা করা হচ্ছে...',
  'উচ্চারণ কোচ প্রস্তুত হচ্ছে...',
  'একটু অপেক্ষা করুন...'
];

const FloatingLoader: React.FC<FloatingLoaderProps> = ({ show, message }) => {
  const [displayMessage, setDisplayMessage] = useState(message || MESSAGES[0]);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (!show) return;
    if (message) {
      setDisplayMessage(message);
      return;
    }

    const interval = setInterval(() => {
      setIndex((prev) => (prev + 1) % MESSAGES.length);
    }, 2500);

    return () => clearInterval(interval);
  }, [show, message]);

  useEffect(() => {
    if (!message) {
      setDisplayMessage(MESSAGES[index]);
    }
  }, [index, message]);

  if (!show) return null;

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center p-6 bg-black/40 backdrop-blur-[20px] animate-fade-in">
      <div className="relative bg-[#011a13]/80 backdrop-blur-[40px] p-10 md:p-16 rounded-[4rem] shadow-[0_40px_100px_rgba(0,0,0,0.5)] border border-white/10 flex flex-col items-center gap-10 max-w-sm w-full animate-fade-in-up">
        
        {/* Pulsing Core */}
        <div className="relative w-32 h-32 flex items-center justify-center">
          <div className="absolute inset-0 bg-[#458B6D] rounded-full opacity-20 animate-ping"></div>
          <div className="absolute inset-4 bg-[#458B6D] rounded-full opacity-40 animate-pulse delay-75"></div>
          <div className="absolute inset-8 bg-[#458B6D] rounded-full shadow-[0_0_30px_rgba(69,139,109,0.5)]"></div>
          
          {/* Orbital Spinner */}
          <div className="absolute inset-0 border-[3px] border-white/5 rounded-full"></div>
          <div className="absolute inset-0 border-[3px] border-[#458B6D] rounded-full border-t-transparent border-r-transparent animate-spin [animation-duration:1.5s]"></div>
        </div>

        <div className="text-center space-y-4">
          <h3 className="bn-text text-white font-black text-2xl md:text-3xl tracking-tight leading-relaxed">
            {displayMessage}
          </h3>
          <p className="text-[#458B6D] text-[10px] font-black uppercase tracking-[0.5em] opacity-60">
            Powered by Gemini AI
          </p>
        </div>

        {/* Decorative Particles */}
        <div className="absolute -top-4 -right-4 w-12 h-12 bg-[#458B6D] rounded-full blur-2xl opacity-20"></div>
        <div className="absolute -bottom-4 -left-4 w-16 h-16 bg-[#047857] rounded-full blur-3xl opacity-20"></div>
      </div>
    </div>
  );
};

export default FloatingLoader;