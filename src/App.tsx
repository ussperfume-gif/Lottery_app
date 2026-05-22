/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useCallback, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  Settings2, 
  RotateCcw, 
  Trophy, 
  Play, 
  History as HistoryIcon,
  X,
  Sparkles,
  Ticket,
  ChevronDown,
  ChevronUp,
  Volume2,
  VolumeX,
  Star
} from "lucide-react";

// --- Sound Utilities ---
class SoundManager {
  private ctx: AudioContext | null = null;

  private init() {
    if (!this.ctx) {
      try {
        this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      } catch (e) {
        console.error("AudioContext not supported", e);
      }
    }
  }

  playDrumroll() {
    this.init();
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(100, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(150, this.ctx.currentTime + 2);
    gain.gain.setValueAtTime(0.1, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 2);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + 2);
  }

  playTada() {
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const playNote = (freq: number, start: number, duration: number) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.2, start);
      gain.gain.exponentialRampToValueAtTime(0.01, start + duration);
      osc.connect(gain);
      gain.connect(this.ctx!.destination);
      osc.start(start);
      osc.stop(start + duration);
    };
    playNote(523.25, now, 0.2); // C5
    playNote(659.25, now + 0.1, 0.2); // E5
    playNote(783.99, now + 0.2, 0.5); // G5
  }

  playClick() {
    this.init();
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(800, this.ctx.currentTime);
    gain.gain.setValueAtTime(0.1, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.1);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.1);
  }
}

const sounds = new SoundManager();

// --- Main App ---

type HistoryEntry = {
  id: string;
  value: number;
  timestamp: Date;
};

export default function App() {
  // State
  const [maxValue, setMaxValue] = useState<number>(30);
  const [excludedNums, setExcludedNums] = useState<string>("");
  const [includeZero, setIncludeZero] = useState(false);
  const [allowDuplicates, setAllowDuplicates] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  
  const [isDrawing, setIsDrawing] = useState(false);
  const [result, setResult] = useState<number | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [showOptions, setShowOptions] = useState(false);
  const [remainingNums, setRemainingNums] = useState<number[]>([]);

  // Initialize pool of numbers
  useEffect(() => {
    const pool: number[] = [];
    const min = includeZero ? 0 : 1;
    const excludedArray = excludedNums.split(',').map(s => parseInt(s.trim())).filter(n => !isNaN(n));
    
    for (let i = min; i <= maxValue; i++) {
      if (!excludedArray.includes(i)) {
        pool.push(i);
      }
    }
    
    // If not allowing duplicates, remove numbers already in history
    if (!allowDuplicates) {
      const drawnValues = history.map(h => h.value);
      setRemainingNums(pool.filter(n => !drawnValues.includes(n)));
    } else {
      setRemainingNums(pool);
    }
  }, [maxValue, includeZero, excludedNums, allowDuplicates, history.length]);

  const draw = async () => {
    if (remainingNums.length === 0 || isDrawing) return;

    setIsDrawing(true);
    setResult(null);

    if (soundEnabled) {
      sounds.playDrumroll();
    }

    // Shake animation duration
    await new Promise((resolve) => setTimeout(resolve, 2000));

    const randomIndex = Math.floor(Math.random() * remainingNums.length);
    const selected = remainingNums[randomIndex];

    setResult(selected);
    if (soundEnabled) {
      sounds.playTada();
    }

    setHistory((prev) => [
      {
        id: Math.random().toString(36).substring(2, 9),
        value: selected,
        timestamp: new Date(),
      },
      ...prev,
    ]);
    setIsDrawing(false);
  };

  // Enterキーを押した時に1回目のくじ引き以降、自動で進むようにする
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Enter") {
        const activeEl = document.activeElement;
        // 入力フォーム(inputやtextarea)を入力中の時はEnterキーでの自動抽選をスキップ
        if (activeEl && (activeEl.tagName === "INPUT" || activeEl.tagName === "TEXTAREA")) {
          return;
        }

        // 1回目のくじ引きをした後（履歴がある）、または現在結果が表示されている場合のみEnterキー操作を進める
        if (history.length > 0 || result !== null) {
          e.preventDefault();
          if (result !== null) {
            // 結果が表示されているならモーダルを閉じる
            setResult(null);
            if (soundEnabled) sounds.playClick();
          } else if (!isDrawing && remainingNums.length > 0) {
            // モーダルが閉じているなら次のくじを引く
            draw();
          }
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [history.length, result, isDrawing, remainingNums, soundEnabled, draw]);

  const resetHistory = () => {
    if (confirm("全ての履歴をリセットしますか？")) {
      setHistory([]);
      setResult(null);
    }
  };

  return (
    <div className="min-h-screen bg-sky-50 font-sans selection:bg-yellow-200">
      {/* Header */}
      <header className="bg-sky-400 text-white py-10 px-4 shadow-xl overflow-hidden relative">
        <motion.div 
          className="absolute top-[-50px] right-[-50px] opacity-20 pointer-events-none"
          animate={{ rotate: 360 }}
          transition={{ duration: 30, repeat: Infinity, ease: "linear" }}
        >
          <Sparkles size={300} />
        </motion.div>
        
        <div className="max-w-4xl mx-auto flex flex-col items-center gap-4 relative z-10">
          <motion.div
            initial={{ y: -20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            className="bg-white/30 backdrop-blur-sm p-4 rounded-3xl"
          >
            <Ticket size={48} className="text-yellow-300" />
          </motion.div>
          <h1 className="text-4xl md:text-6xl font-display font-black tracking-tight text-center drop-shadow-md">
            みんなの！<span className="text-yellow-300">わくわく</span>くじ引き
          </h1>
          <p className="text-sky-100 font-bold text-lg">何番が当たるかな？ ドキドキ！</p>
        </div>
      </header>

      <main className="max-w-6xl mx-auto p-4 md:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Left Column: Settings & History (5 cols) */}
        <section className="lg:col-span-5 space-y-6">
          {/* Main Setting */}
          <div className="bg-white rounded-[40px] p-8 shadow-[0_20px_0_rgba(224,242,254,1)] border-8 border-sky-100 transition-all hover:shadow-[0_25px_0_rgba(224,242,254,1)]">
            <label className="block text-2xl font-display font-black text-sky-600 mb-6 flex items-center gap-2">
              <Settings2 size={28} />
              くじの設定
            </label>
            
            <div className="space-y-6">
              <div>
                <p className="text-slate-500 font-bold mb-2">最高（さいこう）の数</p>
                <div className="flex items-center gap-4">
                  <input
                    type="number"
                    min="1"
                    max="999"
                    value={maxValue}
                    onChange={(e) => setMaxValue(parseInt(e.target.value) || 1)}
                    className="w-full text-4xl font-display font-black text-center py-4 bg-sky-50 rounded-2xl border-4 border-sky-200 outline-none focus:border-yellow-400 transition-colors"
                  />
                  <span className="text-2xl font-black text-slate-400">まで</span>
                </div>
              </div>

              {/* Collapsible Options */}
              <div className="border-t-2 border-slate-50 pt-4">
                <button 
                  onClick={() => setShowOptions(!showOptions)}
                  className="flex items-center gap-2 text-slate-400 font-bold hover:text-sky-500 transition-colors text-sm"
                >
                  {showOptions ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                  こまかい設定を {showOptions ? 'とじる' : 'ひらく'}
                </button>

                <AnimatePresence>
                  {showOptions && (
                    <motion.div 
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="overflow-hidden space-y-4 pt-4"
                    >
                      <div className="flex flex-col gap-3">
                        <label className="flex items-center gap-3 cursor-pointer group">
                          <div className={`w-6 h-6 rounded-md border-2 transition-colors flex items-center justify-center
                            ${includeZero ? 'bg-sky-500 border-sky-500' : 'bg-white border-slate-300 group-hover:border-sky-400'}`}>
                            {includeZero && <div className="w-2 h-2 bg-white rounded-full" />}
                          </div>
                          <input 
                            type="checkbox" 
                            className="hidden" 
                            checked={includeZero} 
                            onChange={() => setIncludeZero(!includeZero)} 
                          />
                          <span className="font-bold text-slate-600">「0」からはじめる</span>
                        </label>

                        <label className="flex items-center gap-3 cursor-pointer group">
                          <div className={`w-6 h-6 rounded-md border-2 transition-colors flex items-center justify-center
                            ${allowDuplicates ? 'bg-sky-500 border-sky-500' : 'bg-white border-slate-300 group-hover:border-sky-400'}`}>
                            {allowDuplicates && <div className="w-2 h-2 bg-white rounded-full" />}
                          </div>
                          <input 
                            type="checkbox" 
                            className="hidden" 
                            checked={allowDuplicates} 
                            onChange={() => setAllowDuplicates(!allowDuplicates)} 
                          />
                          <span className="font-bold text-slate-600">おなじ数字がなん回も出る</span>
                        </label>
                      </div>

                      <div>
                        <p className="text-xs text-slate-400 font-bold mb-1">とびぬかす数字（「,」で区切る）</p>
                        <input
                          type="text"
                          value={excludedNums}
                          onChange={(e) => setExcludedNums(e.target.value)}
                          placeholder="例: 4, 9, 13"
                          className="w-full text-sm font-bold p-3 bg-slate-50 rounded-xl border border-slate-200 outline-none focus:border-sky-400"
                        />
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <button
                onClick={() => setSoundEnabled(!soundEnabled)}
                className={`flex items-center gap-2 font-bold px-4 py-2 rounded-full transition-colors 
                  ${soundEnabled ? 'text-sky-500 bg-sky-50' : 'text-slate-400 bg-slate-100'}`}
              >
                {soundEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />}
                音：{soundEnabled ? 'あり' : 'なし'}
              </button>
            </div>
          </div>

          {/* History */}
          <div className="bg-white rounded-[40px] p-8 shadow-xl border-4 border-slate-50">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-display font-black flex items-center gap-2 text-slate-700">
                <HistoryIcon size={24} className="text-sky-300" strokeWidth={3} />
                出た数字のきろく
              </h2>
              <button 
                onClick={resetHistory}
                className="text-slate-300 hover:text-red-400 transition-colors p-2"
              >
                <RotateCcw size={18} />
              </button>
            </div>
            
            <div className="grid grid-cols-5 gap-2">
              {history.map((entry, idx) => (
                <motion.div 
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  key={entry.id} 
                  className={`aspect-square rounded-2xl flex items-center justify-center font-display font-black text-xl shadow-sm
                    ${idx === 0 ? 'bg-yellow-400 text-orange-900 border-4 border-yellow-200 animate-bounce' : 'bg-sky-50 text-sky-700'}`}
                >
                  {entry.value}
                </motion.div>
              ))}
              {history.length === 0 && (
                <div className="col-span-5 text-center py-10 text-slate-300 font-bold italic">
                  まだだれも引いていないよ！
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Right Column: Draw Area (7 cols) */}
        <section className="lg:col-span-7 flex flex-col items-center justify-center min-h-[600px] relative mt-10 md:mt-0">
          
          <div className="w-full max-w-lg aspect-square relative flex items-center justify-center">
            {/* Pulsing Aura */}
            <motion.div 
              className="absolute inset-0 bg-yellow-200 rounded-full blur-3xl opacity-30"
              animate={{ scale: [1, 1.2, 1] }}
              transition={{ repeat: Infinity, duration: 3 }}
            />

            {/* Lucky Box */}
            <div className="relative z-10 w-64 h-64 md:w-80 md:h-80 select-none">
              <motion.div
                animate={isDrawing ? {
                  scale: [1, 1.1, 1],
                  rotate: [0, -5, 5, -5, 5, 0],
                  y: [0, -20, 0, -20, 0]
                } : {}}
                transition={{ 
                  duration: 0.5, 
                  repeat: isDrawing ? Infinity : 0, 
                  ease: "easeInOut" 
                }}
                className="w-full h-full bg-gradient-to-br from-yellow-400 to-yellow-600 rounded-[60px] shadow-[0_30px_0_rgba(202,138,4,1)] border-t-[12px] border-yellow-300 flex flex-col items-center justify-center relative overflow-hidden cursor-pointer"
                onClick={() => !isDrawing && draw()}
              >
                {/* Decorative bits */}
                <div className="absolute top-10 left-10 w-4 h-4 bg-white/30 rounded-full blur-sm" />
                <div className="absolute bottom-10 right-10 w-8 h-8 bg-black/10 rounded-full blur-md" />
                
                {/* The "Hole" */}
                <div className="w-32 h-32 md:w-40 md:h-40 bg-orange-950 rounded-full shadow-inner flex items-center justify-center border-[12px] border-yellow-500/50">
                  <motion.div
                    animate={isDrawing ? { scale: [1, 1.2, 1] } : {}}
                    transition={{ repeat: Infinity, duration: 0.4 }}
                  >
                    <Sparkles size={60} className="text-yellow-400" />
                  </motion.div>
                </div>
                
                <div className="mt-4 font-display font-black text-2xl text-yellow-100 tracking-[0.2em] drop-shadow-sm">
                  LUCKY BOX
                </div>
              </motion.div>
            </div>

            {/* Huge Draw Button */}
            <motion.button
              disabled={remainingNums.length === 0 || isDrawing}
              onClick={draw}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              className={`absolute bottom-[-10%] px-16 py-8 rounded-[40px] font-display font-black text-4xl shadow-[0_15px_0_rgba(202,138,4,1)] transition-all z-20 flex items-center gap-4 border-t-8 border-white/30
                ${isDrawing 
                  ? 'bg-slate-300 text-slate-500 shadow-[0_15px_0_rgba(148,163,184,1)] border-none' 
                  : 'bg-yellow-400 hover:bg-yellow-300 text-orange-900 border-yellow-200 active:translate-y-2 active:shadow-[0_5px_0_rgba(202,138,4,1)]'
                }`}
            >
              {isDrawing ? "まぜまぜ中..." : "くじを引く！"}
              {!isDrawing && <Play size={40} fill="currentColor" />}
            </motion.button>
          </div>

          <p className="mt-32 text-slate-400 font-bold bg-slate-100 px-6 py-2 rounded-full">
            あと {remainingNums.length} 個の数字があるよ！
          </p>

          {/* Result Overlay */}
          <AnimatePresence>
            {result !== null && !isDrawing && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-sky-500/80 backdrop-blur-md"
                onClick={() => {
                  setResult(null);
                  if (soundEnabled) sounds.playClick();
                }}
              >
                <motion.div
                  initial={{ scale: 0.5, rotate: -10, y: 100 }}
                  animate={{ scale: 1, rotate: 0, y: 0 }}
                  exit={{ scale: 0.5, opacity: 0 }}
                  className="bg-white rounded-[60px] p-12 shadow-[0_40px_80px_rgba(0,0,0,0.3)] border-[16px] border-yellow-400 text-center max-w-md w-full relative"
                  onClick={(e) => e.stopPropagation()}
                >
                  {/* Decorative Stars */}
                  <motion.div
                    animate={{ rotate: 360, scale: [1, 1.2, 1] }}
                    transition={{ repeat: Infinity, duration: 4, ease: "linear" }}
                    className="absolute -top-16 -left-16 text-yellow-400 hidden md:block"
                  >
                    <Star size={100} fill="currentColor" />
                  </motion.div>
                  
                  <h3 className="text-sky-400 font-black tracking-[0.3em] text-2xl mb-4 uppercase">Winner!</h3>
                  
                  <div className="relative inline-block">
                    <motion.div
                      animate={{ scale: [1, 1.1, 1] }}
                      transition={{ repeat: Infinity, duration: 0.5 }}
                      className="text-9xl md:text-[12rem] font-display font-black text-orange-500 leading-none drop-shadow-xl"
                    >
                      {result}
                    </motion.div>
                    <div className="absolute -top-4 -right-8 text-yellow-500 animate-pulse">
                      <Sparkles size={40} />
                    </div>
                  </div>

                  <p className="mt-8 text-slate-500 font-bold text-xl tracking-widest">おめでとう！</p>
                  
                  <button
                    onClick={() => {
                      setResult(null);
                      if (soundEnabled) sounds.playClick();
                    }}
                    className="mt-10 bg-sky-400 hover:bg-sky-500 text-white font-black px-12 py-5 rounded-3xl text-2xl shadow-lg transition-transform active:scale-95"
                  >
                    わかった！
                  </button>
                  
                  {/* Confetti Bits */}
                  {[...Array(12)].map((_, i) => (
                    <motion.div
                      key={i}
                      className={`absolute w-3 h-3 rounded-full ${['bg-red-400', 'bg-yellow-400', 'bg-sky-400', 'bg-pink-400'][i % 4]}`}
                      initial={{ x: 0, y: 0, opacity: 1 }}
                      animate={{ 
                        x: (Math.random() - 0.5) * 600,
                        y: (Math.random() - 0.5) * 600,
                        opacity: 0,
                        rotate: 360
                      }}
                      transition={{ duration: 1.5, ease: "easeOut" }}
                    />
                  ))}
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
        </section>
      </main>

      <footer className="max-w-4xl mx-auto py-16 px-4 text-center">
        <div className="inline-flex items-center gap-4 bg-white/50 px-8 py-4 rounded-full border-2 border-sky-100">
          <Sparkles size={20} className="text-yellow-400" />
          <p className="text-slate-500 font-bold text-sm md:text-base">
            クラスのレクリエーションや、がっこうのイベントにつかってね！
          </p>
          <Sparkles size={20} className="text-yellow-400" />
        </div>
      </footer>

      {/* Styles for numeric input removal of arrows and layout tweaks */}
      <style>{`
        input::-webkit-outer-spin-button,
        input::-webkit-inner-spin-button {
          -webkit-appearance: none;
          margin: 0;
        }
        input[type=number] {
          -moz-appearance: textfield;
        }
      `}</style>
    </div>
  );
}

