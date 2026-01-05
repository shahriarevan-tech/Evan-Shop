import React, { useState, useEffect } from 'react';
import Header from './components/Header';
import WordSearch from './components/WordSearch';
import PronunciationGuide from './components/PronunciationGuide';
import SargamTest from './components/SargamTest';
import VoiceTraining from './components/VoiceTraining';
import VideoRecording from './components/VideoRecording';

type TabType = 'dictionary' | 'sargam' | 'training' | 'guide' | 'video';
export type ThemeType = 'light' | 'dark';

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabType>('dictionary');

  const [theme, setTheme] = useState<ThemeType>(() => {
    return (localStorage.getItem('app_theme') as ThemeType) || 'dark';
  });

  const [appTitle, setAppTitle] = useState(() => {
    return localStorage.getItem('app_title') || 'বাংলা উচ্চারণ অভিধান';
  });

  const [developerName, setDeveloperName] = useState(() => {
    return localStorage.getItem('app_developer_name') || 'Shahriar Evan';
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme === 'dark' ? 'dark-green' : 'light');
    localStorage.setItem('app_theme', theme);

    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [theme]);

  useEffect(() => {
    localStorage.setItem('app_title', appTitle);
    document.title = appTitle;
  }, [appTitle]);

  useEffect(() => {
    localStorage.setItem('app_developer_name', developerName);
  }, [developerName]);

  return (
    <div className={`min-h-screen flex flex-col selection:bg-emerald-500/30 selection:text-white transition-colors duration-500 ${theme === 'dark' ? 'bg-[#01110a] text-emerald-50' : 'bg-slate-50 text-slate-900'}`}>
      <Header 
        currentTheme={theme} 
        onThemeChange={setTheme} 
        appTitle={appTitle}
        onTitleChange={setAppTitle}
        developerName={developerName}
        onDeveloperNameChange={setDeveloperName}
      />
      
      <nav 
        aria-label="প্রধান নেভিগেশন"
        className={`sticky top-0 z-40 backdrop-blur-3xl border-b transition-all duration-300 ${theme === 'dark' ? 'bg-[#01110a]/80 border-emerald-900/30' : 'bg-white/80 border-slate-200 shadow-sm'}`}
      >
        <div className="max-w-6xl mx-auto px-4 overflow-x-auto no-scrollbar">
          <div className="flex justify-start md:justify-center items-center min-w-max md:min-w-0" role="tablist">
            {[
              { id: 'dictionary', label: 'শব্দ ও অনুশীলন' },
              { id: 'training', label: 'কণ্ঠ-প্রশিক্ষণ' },
              { id: 'sargam', label: 'সপ্তক ও সারগম' },
              { id: 'video', label: 'ভিডিও রেকর্ড' },
              { id: 'guide', label: 'প্রমিত নির্দেশিকা' }
            ].map((tab) => (
              <button 
                key={tab.id}
                role="tab"
                aria-selected={activeTab === tab.id}
                aria-controls={`tab-panel-${tab.id}`}
                id={`tab-button-${tab.id}`}
                onClick={() => setActiveTab(tab.id as TabType)}
                className={`py-6 px-8 text-sm md:text-base font-black bn-text transition-all relative whitespace-nowrap group focus:outline-none focus:text-emerald-500 ${activeTab === tab.id ? (theme === 'dark' ? 'text-emerald-400' : 'text-emerald-700') : 'text-slate-400 hover:text-emerald-500'}`}
              >
                {tab.label}
                <div className={`absolute bottom-0 left-4 right-4 h-1.5 rounded-t-full transition-all duration-300 ${activeTab === tab.id ? 'bg-emerald-500 scale-x-100 shadow-[0_0_15px_rgba(16,185,129,0.5)]' : 'bg-emerald-500/0 scale-x-0 group-hover:scale-x-50 group-hover:bg-emerald-500/30 group-focus:scale-x-50 group-focus:bg-emerald-500/30'}`}></div>
              </button>
            ))}
          </div>
        </div>
      </nav>

      <main 
        className="flex-grow pb-16 md:pb-24 pt-6 md:pt-12 px-4 focus:outline-none"
        id={`tab-panel-${activeTab}`}
        role="tabpanel"
        aria-labelledby={`tab-button-${activeTab}`}
        tabIndex={0}
      >
        <div className="animate-fade-in max-w-6xl mx-auto">
          {activeTab === 'dictionary' && <WordSearch />}
          {activeTab === 'training' && <VoiceTraining />}
          {activeTab === 'sargam' && <SargamTest />}
          {activeTab === 'video' && <VideoRecording />}
          {activeTab === 'guide' && <PronunciationGuide />}
        </div>
      </main>

      <footer 
        role="contentinfo"
        className={`py-16 px-4 text-center relative border-t transition-all duration-700 ${theme === 'dark' ? 'bg-[#01110a] border-emerald-900/10' : 'bg-white border-slate-100'}`}
      >
        <div className="max-w-4xl mx-auto space-y-8">
          <p className="bn-text text-sm font-black opacity-30 uppercase tracking-[0.4em]">
            উৎস: বাংলা একাডেমী বাঙলা উচ্চারণ অভিধান (নরেন বিশ্বাস)
          </p>
          <div className="flex flex-col items-center gap-2">
            <p className="text-slate-400 text-xs font-mono tracking-[0.5em] uppercase">
              © {new Date().getFullYear()} {appTitle}
            </p>
            <p className="text-[10px] font-black tracking-[0.3em] uppercase opacity-20">
              Developed by {developerName} • Powered by Gemini AI
            </p>
          </div>
        </div>
      </footer>

      <style>{`
        @keyframes fade-in { from { opacity: 0; } to { opacity: 1; } }
        @keyframes fade-in-up { from { opacity: 0; transform: translateY(25px); } to { opacity: 1; transform: translateY(0); } }
        .animate-fade-in { animation: fade-in 0.8s ease-out forwards; }
        .animate-fade-in-up { animation: fade-in-up 0.8s cubic-bezier(0.2, 0.8, 0.2, 1) forwards; }
        .no-scrollbar::-webkit-scrollbar { display: none; }
        .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
        .mirror { transform: scaleX(-1); }
        .sr-only {
          position: absolute;
          width: 1px;
          height: 1px;
          padding: 0;
          margin: -1px;
          overflow: hidden;
          clip: rect(0, 0, 0, 0);
          white-space: nowrap;
          border-width: 0;
        }
      `}</style>
    </div>
  );
};

export default App;