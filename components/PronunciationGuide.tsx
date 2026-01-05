import React, { useEffect, useState } from 'react';
import { getGeneralRules, queryBookContext } from '../services/gemini';
import { Rule } from '../types';

const ESSENTIAL_RULES = [
  { category: 'স্বরবর্ণ', title: "'অ' এর সংবৃত উচ্চারণ", description: "শব্দের শুরুতে 'অ' এবং পরবর্তী বর্ণে ই, উ থাকলে 'ও' উচ্চারণ হয়।", example: "অতি (ওতি)" },
  { category: 'যুক্তবর্ণ', title: "'ক্ষ' এর উচ্চারণ", description: "শব্দের শুরুতে 'খ' এবং মাঝে 'ক-খ' এর মতো হয়।", example: "ক্ষতি (খোতি)" },
];

const PronunciationGuide: React.FC = () => {
  const [rules, setRules] = useState<Rule[]>([]);
  const [loading, setLoading] = useState(true);
  const [userQuery, setUserQuery] = useState('');
  const [aiResponse, setAiResponse] = useState<string | null>(null);
  const [isQuerying, setIsQuerying] = useState(false);

  useEffect(() => {
    getGeneralRules().then(setRules).finally(() => setLoading(false));
  }, []);

  const handleBookQuery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userQuery.trim()) return;
    setIsQuerying(true);
    try {
      const response = await queryBookContext(userQuery);
      setAiResponse(response);
    } catch (err) {
      setAiResponse("উত্তর দেওয়া সম্ভব হচ্ছে না।");
    } finally { setIsQuerying(false); }
  };

  if (loading) return <div className="py-20 text-center bn-text font-bold opacity-50">লোড হচ্ছে...</div>;

  return (
    <section className="px-2 md:px-4 py-6 md:py-16">
      <div className="relative bg-[#06241a] rounded-2xl md:rounded-[3rem] p-8 md:p-12 overflow-hidden shadow-2xl mb-10 md:mb-16 text-white flex flex-col md:flex-row items-center gap-8 md:gap-12 border border-white/5">
        <div className="w-48 h-64 md:w-64 md:h-80 bg-[#458B6D] rounded-2xl border-l-[10px] border-[#3c7a5f] p-6 shrink-0 relative flex flex-col justify-between shadow-xl">
          <div className="text-[10px] font-black opacity-30 uppercase text-white">Linguistic Heritage</div>
          <h1 className="text-2xl md:text-3xl font-black bn-text text-white">বাঙলা উচ্চারণ অভিধান</h1>
          <div className="bn-text text-[10px] opacity-60 text-white">নরেন বিশ্বাস</div>
        </div>
        <div className="space-y-4 md:space-y-6 text-center md:text-left">
          <h2 className="text-3xl md:text-5xl font-black bn-text leading-tight">প্রমিত নির্দেশিকা</h2>
          <p className="bn-text text-base md:text-xl text-emerald-100/70 leading-relaxed max-w-xl">নরেন বিশ্বাসের গবেষণার ভিত্তিতে প্রমিত উচ্চারণের ডিজিটাল সহায়িকা।</p>
        </div>
      </div>

      <div className="bg-white/5 backdrop-blur-md rounded-2xl md:rounded-[3rem] p-6 md:p-12 shadow-xl border border-white/10 mb-10 md:mb-16">
        <h3 className="text-xl md:text-2xl font-black bn-text mb-6 text-white">ডিজিটাল লাইব্রেরি</h3>
        <form onSubmit={handleBookQuery} className="relative mb-6">
          <input type="text" value={userQuery} onChange={(e) => setUserQuery(e.target.value)} placeholder="জিজ্ঞেস করুন..." className="w-full p-4 md:p-6 bg-white/5 border-2 border-white/10 rounded-xl md:rounded-2xl outline-none bn-text text-lg pr-24 md:pr-32 text-white focus:border-[#458B6D]" />
          <button type="submit" disabled={isQuerying} className="absolute right-2 top-2 bottom-2 px-4 md:px-8 bg-[#458B6D] text-white rounded-lg md:rounded-xl font-bold text-sm">{isQuerying ? '...' : 'খুঁজুন'}</button>
        </form>
        {aiResponse && <div className="bg-white/5 p-6 md:p-8 rounded-2xl border border-white/10 animate-fade-in-up text-sm md:text-lg bn-text leading-relaxed text-white/90">{aiResponse}</div>}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-8 mb-16">
        {ESSENTIAL_RULES.map((rule, idx) => (
          <div key={idx} className="bg-white/5 p-6 md:p-8 rounded-2xl md:rounded-[2.5rem] border-2 border-white/5 shadow-sm hover:border-[#458B6D]/30 transition-all group">
            <span className="inline-block px-2 py-1 bg-[#458B6D]/20 text-[#458B6D] text-[8px] md:text-[9px] font-black uppercase tracking-widest rounded mb-4">{rule.category}</span>
            <h4 className="text-xl md:text-2xl font-black bn-text text-white mb-3 group-hover:text-[#458B6D] transition-colors">{rule.title}</h4>
            <p className="bn-text text-xs md:text-sm text-white/40 mb-6">{rule.description}</p>
            <div className="bg-black/20 p-4 rounded-xl border border-white/5"><span className="text-[10px] text-white/20 block mb-1 uppercase">উদাহরণ:</span><span className="bn-text font-black text-[#458B6D]">{rule.example}</span></div>
          </div>
        ))}
      </div>
    </section>
  );
};

export default PronunciationGuide;