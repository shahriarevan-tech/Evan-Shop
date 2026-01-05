import React, { useState } from 'react';
import { ThemeType } from '../App';

interface HeaderProps {
  currentTheme: ThemeType;
  onThemeChange: (theme: ThemeType) => void;
  appTitle: string;
  onTitleChange: (title: string) => void;
  developerName: string;
  onDeveloperNameChange: (name: string) => void;
}

const Header: React.FC<HeaderProps> = ({ 
  currentTheme, 
  onThemeChange, 
  appTitle, 
  onTitleChange,
  developerName,
  onDeveloperNameChange,
}) => {
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [tempTitle, setTempTitle] = useState(appTitle);

  const handleTitleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (tempTitle.trim()) onTitleChange(tempTitle.trim());
    setIsEditingTitle(false);
  };

  return (
    <header 
      role="banner"
      className={`relative py-8 md:py-20 px-4 md:px-6 transition-all duration-700 overflow-hidden border-b ${currentTheme === 'dark' ? 'bg-[#01110a] border-emerald-900/20 text-white' : 'bg-white border-slate-100 text-slate-900'}`}
    >
      {/* Background Ambience */}
      <div className="absolute top-0 left-0 w-full h-full pointer-events-none opacity-40" aria-hidden="true">
        <div className={`absolute -top-32 -right-32 w-64 md:w-96 h-64 md:h-96 rounded-full blur-[80px] md:blur-[100px] ${currentTheme === 'dark' ? 'bg-emerald-900/40' : 'bg-emerald-100'}`}></div>
        <div className={`absolute -bottom-32 -left-32 w-48 md:w-72 h-48 md:h-72 rounded-full blur-[60px] md:blur-[80px] ${currentTheme === 'dark' ? 'bg-emerald-800/20' : 'bg-slate-100'}`}></div>
      </div>
      
      <div className="max-w-6xl mx-auto relative z-10 flex flex-col md:flex-row items-center justify-between gap-8 md:gap-10">
        
        {/* Branding Area */}
        <div className="text-center md:text-left space-y-3 md:space-y-4 w-full md:w-auto">
          {isEditingTitle ? (
            <form onSubmit={handleTitleSubmit} className="flex items-center justify-center md:justify-start gap-3 animate-fade-in" role="search">
              <label htmlFor="app-title-input" className="sr-only">অ্যাপের শিরোনাম পরিবর্তন করুন</label>
              <input
                id="app-title-input"
                autoFocus
                type="text"
                value={tempTitle}
                onChange={(e) => setTempTitle(e.target.value)}
                className={`text-2xl sm:text-4xl md:text-6xl font-black bn-text bg-transparent border-b-2 md:border-b-4 outline-none px-2 w-full max-w-md focus:border-emerald-400 ${currentTheme === 'dark' ? 'border-emerald-500 text-white' : 'border-emerald-600 text-slate-900'}`}
              />
              <button 
                type="submit" 
                aria-label="শিরোনাম সংরক্ষণ করুন"
                className="p-2 md:p-4 bg-emerald-600 text-white rounded-xl md:rounded-2xl hover:bg-emerald-700 focus:ring-4 focus:ring-emerald-500/50 outline-none transition-colors shadow-lg"
              >
                <svg className="w-5 h-5 md:w-6 md:h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" /></svg>
              </button>
            </form>
          ) : (
            <div className="flex items-center justify-center md:justify-start gap-3 md:gap-5 group">
              <h1 className="text-3xl sm:text-5xl md:text-7xl font-black bn-text tracking-tighter leading-tight break-words">
                {appTitle}
              </h1>
              <button 
                onClick={() => setIsEditingTitle(true)} 
                aria-label="শিরোনাম সম্পাদনা করুন"
                className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-2 bg-emerald-500/10 hover:bg-emerald-500/20 rounded-lg transition-all focus:ring-2 focus:ring-emerald-500 outline-none"
              >
                <svg className="w-4 h-4 md:w-5 md:h-5 text-emerald-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>
              </button>
            </div>
          )}

          <div className="space-y-1 md:space-y-2">
            <p className={`bn-text text-base md:text-2xl font-medium ${currentTheme === 'dark' ? 'text-emerald-100/60' : 'text-slate-500'}`}>
              Developed by <span className="font-black text-emerald-500">{developerName}</span>
            </p>
            <p className={`bn-text text-[10px] md:text-base font-bold uppercase tracking-[0.2em] md:tracking-widest opacity-40`}>
              প্রমিত উচ্চারণের ডিজিটাল সহায়িকা
            </p>
          </div>
        </div>

        {/* Action Area (Theme Toggle) */}
        <div className="shrink-0 scale-90 md:scale-100">
          <div 
            role="radiogroup" 
            aria-label="থিম পরিবর্তন করুন"
            className={`p-1 md:p-1.5 rounded-[2rem] flex items-center gap-1 shadow-xl transition-all ${currentTheme === 'dark' ? 'bg-white/5 border border-white/10' : 'bg-slate-100 border border-slate-200'}`}
          >
            <button 
              onClick={() => onThemeChange('light')}
              role="radio"
              aria-checked={currentTheme === 'light'}
              className={`flex items-center gap-2 md:gap-3 px-4 md:px-6 py-2 md:py-3 rounded-[1.5rem] font-black text-[10px] md:text-xs uppercase tracking-widest transition-all focus:ring-2 focus:ring-emerald-500 outline-none ${currentTheme === 'light' ? 'bg-white text-emerald-700 shadow-md' : 'text-slate-400 hover:text-emerald-500'}`}
            >
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true"><path fillRule="evenodd" d="M10 2a1 1 0 011 1v1a1 1 0 11-2 0V3a1 1 0 011-1zm4 8a4 4 0 11-8 0 4 4 0 018 0zm-.464 4.95l.707.707a1 1 0 001.414-1.414l-.707-.707a1 1 0 00-1.414 1.414zm2.12-10.607a1 1 0 010 1.414l-.706.707a1 1 0 11-1.414-1.414l.707-.707a1 1 0 011.414 0zM17 11a1 1 0 100-2h-1a1 1 0 100 2h1zm-7 4a1 1 0 011 1v1a1 1 0 11-2 0v-1a1 1 0 011-1zM5.05 6.464A1 1 0 106.465 5.05l-.708-.707a1 1 0 00-1.414 1.414l.707.707zm1.414 8.486l-.707.707a1 1 0 01-1.414-1.414l.707-.707a1 1 0 011.414 1.414zM4 11a1 1 0 100-2H3a1 1 0 000 2h1z" clipRule="evenodd" /></svg>
              Light
            </button>
            <button 
              onClick={() => onThemeChange('dark')}
              role="radio"
              aria-checked={currentTheme === 'dark'}
              className={`flex items-center gap-2 md:gap-3 px-4 md:px-6 py-2 md:py-3 rounded-[1.5rem] font-black text-[10px] md:text-xs uppercase tracking-widest transition-all focus:ring-2 focus:ring-emerald-500 outline-none ${currentTheme === 'dark' ? 'bg-emerald-600 text-white shadow-md' : 'text-slate-400 hover:text-emerald-500'}`}
            >
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true"><path d="M17.293 13.293A8 8 0 016.707 2.707a8.001 8.001 0 1010.586 10.586z" /></svg>
              Dark
            </button>
          </div>
        </div>

      </div>
    </header>
  );
};

export default Header;