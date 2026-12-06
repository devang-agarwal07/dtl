import React from 'react';
import { 
  BrainCircuit, 
  TrendingUp, 
  AlertTriangle, 
  CheckCircle2, 
  ArrowRight, 
  Play, 
  BookOpen, 
  Sparkles, 
  HelpCircle, 
  ChevronRight,
  UploadCloud
} from 'lucide-react';
import { motion } from 'framer-motion';
import { useStore } from '../store/useStore';

export const GapAnalysisView: React.FC = () => {
  const { 
    student, 
    backendRoadmap, 
    roadmapNodes, 
    materials, 
    setCurrentView, 
    loadStudyGuide, 
    setSelectedRoadmapNode 
  } = useStore();

  const cards = backendRoadmap?.cards || {};
  const cardList: any[] = Object.entries(cards).map(([id, card]: [string, any]) => ({
    id,
    ...card
  }));

  const totalCards = cardList.length;
  const masteredCards = cardList.filter((c) => c.state === 'mastered');
  const weakCards = cardList.filter((c) => c.state === 'weak' || c.state === 'foundation');
  const reviewCards = cardList.filter((c) => c.state === 'review');

  const overallMastery = totalCards > 0 
    ? Math.round((masteredCards.length / totalCards) * 100) 
    : 0;

  // Clean empty state when new user profile has no materials uploaded yet
  if (materials.length === 0 || totalCards === 0) {
    return (
      <div className="max-w-4xl mx-auto py-12 px-6">
        <div className="bg-white/90 dark:bg-[#12192b]/95 backdrop-blur-xl rounded-3xl p-10 border border-slate-200/80 dark:border-slate-800 text-center space-y-6 shadow-xl">
          <div className="w-20 h-20 rounded-3xl bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800/80 flex items-center justify-center mx-auto text-teal-600 dark:text-teal-400">
            <TrendingUp className="w-10 h-10" />
          </div>

          <div className="space-y-2 max-w-md mx-auto">
            <h2 className="text-2xl font-black text-slate-800 dark:text-white">
              No Knowledge Gap Data Yet
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Upload course materials in "Take the Shot" and complete your diagnostic check to pinpoint your exact strengths and knowledge gaps.
            </p>
          </div>

          <motion.button
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => setCurrentView('upload')}
            className="px-6 py-3 rounded-2xl bg-gradient-to-r from-teal-500 to-cyan-500 text-white font-bold text-xs shadow-lg shadow-teal-500/25 flex items-center gap-2 mx-auto"
          >
            <UploadCloud className="w-4 h-4" />
            <span>Upload Study Material</span>
          </motion.button>
        </div>
      </div>
    );
  }

  const heatmapMonths = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep'];

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* View Header */}
      <div>
        <h2 className="text-2xl font-extrabold text-slate-800 dark:text-white tracking-tight">
          Knowledge Gap Analysis
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          Hi {student?.name || 'Student'}, here's an overview of your current strengths and areas to improve based on your uploaded slides.
        </p>
      </div>

      {/* Top 3 Cards Grid (Mockup 6) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Card 1: Top Metrics (Mastery Level) */}
        <div className="bg-white/85 dark:bg-[#131b2e]/90 backdrop-blur-xl rounded-3xl p-6 border border-white/80 dark:border-slate-700/60 shadow-[0_8px_30px_rgba(0,0,0,0.03)] flex flex-col items-center justify-center text-center space-y-3">
          <div className="w-full flex items-center justify-between text-xs font-bold text-slate-800 dark:text-white">
            <span>Overall Mastery Level</span>
            <span className="text-slate-400">•••</span>
          </div>

          {/* Donut Chart */}
          <div className="relative w-36 h-36 flex items-center justify-center my-2">
            <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
              <path
                className="text-slate-100 dark:text-slate-800"
                strokeWidth="3.5"
                stroke="currentColor"
                fill="none"
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
              />
              <path
                className="text-cyan-500"
                strokeDasharray={`${overallMastery}, 100`}
                strokeWidth="3.5"
                strokeLinecap="round"
                stroke="currentColor"
                fill="none"
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-3xl font-extrabold text-slate-800 dark:text-white tracking-tight">
                {overallMastery}%
              </span>
            </div>
          </div>

          <div className="space-y-1">
            <p className="text-sm font-bold text-slate-800 dark:text-white">
              {overallMastery >= 70 ? 'Great progress!' : 'Diagnostic In Progress'}
            </p>
            <p className="text-xs text-slate-400 max-w-xs">
              {masteredCards.length} of {totalCards} topics verified mastered
            </p>
          </div>
        </div>

        {/* Card 2: Knowledge Heatmap */}
        <div className="bg-white/85 dark:bg-[#131b2e]/90 backdrop-blur-xl rounded-3xl p-6 border border-white/80 dark:border-slate-700/60 shadow-[0_8px_30px_rgba(0,0,0,0.03)] space-y-3">
          <div className="flex items-center justify-between text-xs font-bold text-slate-800 dark:text-white">
            <span>Knowledge Heatmap</span>
            <span className="text-slate-400">•••</span>
          </div>

          {/* Month Headers */}
          <div className="grid grid-cols-9 gap-1 text-[10px] text-center text-slate-400 font-mono">
            {heatmapMonths.map((m) => (
              <span key={m}>{m}</span>
            ))}
          </div>

          {/* Dynamic Heatmap Grid Cells */}
          <div className="space-y-1.5">
            {cardList.slice(0, 5).map((node, rIdx) => {
              const nodeColor = node.state === 'mastered' 
                ? '#10b981' 
                : node.state === 'weak' || node.state === 'foundation' 
                  ? '#ef4444' 
                  : '#f59e0b';

              return (
                <div key={rIdx} className="flex items-center gap-2">
                  <span className="text-[9px] text-slate-400 font-medium w-14 truncate" title={node.name}>
                    {node.name || `Topic ${rIdx + 1}`}
                  </span>
                  <div className="grid grid-cols-9 gap-1 flex-1">
                    {Array.from({ length: 9 }).map((_, cIdx) => (
                      <div
                        key={cIdx}
                        style={{ 
                          backgroundColor: cIdx > 6 
                            ? nodeColor 
                            : cIdx % 2 === 0 
                              ? '#10b981' 
                              : '#f59e0b' 
                        }}
                        className="h-4 rounded-sm shadow-sm transition-transform hover:scale-110"
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Legend */}
          <div className="flex items-center justify-center gap-3 pt-2 text-[10px] text-slate-400">
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded bg-emerald-500" /> Mastered
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded bg-amber-500" /> Review
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded bg-rose-500" /> Weak / Gap
            </span>
          </div>
        </div>

        {/* Card 3: Topic-wise Mastery & Comparison (Summary) */}
        <div className="bg-white/85 dark:bg-[#131b2e]/90 backdrop-blur-xl rounded-3xl p-6 border border-white/80 dark:border-slate-700/60 shadow-[0_8px_30px_rgba(0,0,0,0.03)] space-y-3">
          <div className="flex items-center justify-between text-xs font-bold text-slate-800 dark:text-white">
            <span>Topic-wise Mastery & Comparison</span>
          </div>

          <div className="grid grid-cols-2 gap-4 text-xs pt-1">
            {/* Strong side */}
            <div className="space-y-2">
              <span className="px-2 py-0.5 rounded-full bg-emerald-500 text-white font-bold text-[10px]">
                Strong ({masteredCards.length})
              </span>
              <div className="space-y-2">
                {masteredCards.length > 0 ? (
                  masteredCards.slice(0, 3).map((item) => (
                    <div key={item.id} className="space-y-1">
                      <div className="flex justify-between text-[11px]">
                        <span className="text-slate-600 dark:text-slate-300 truncate max-w-[90px]" title={item.name}>
                          {item.name}
                        </span>
                        <span className="font-bold text-emerald-600">95%</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div className="h-full rounded-full bg-emerald-500 w-[95%]" />
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-[10px] text-slate-400 italic">Take quiz to prove mastery</p>
                )}
              </div>
            </div>

            {/* Weak side */}
            <div className="space-y-2">
              <span className="px-2 py-0.5 rounded-full bg-rose-500 text-white font-bold text-[10px]">
                Weak / Gaps ({weakCards.length})
              </span>
              <div className="space-y-2">
                {weakCards.length > 0 ? (
                  weakCards.slice(0, 3).map((item) => (
                    <div key={item.id} className="space-y-1">
                      <div className="flex justify-between text-[11px]">
                        <span className="text-slate-600 dark:text-slate-300 truncate max-w-[90px]" title={item.name}>
                          {item.name}
                        </span>
                        <span className="font-bold text-rose-500">30%</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div className="h-full rounded-full bg-rose-500 w-[30%]" />
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-[10px] text-slate-400 italic">No critical gaps identified</p>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom 3 Cards: Comparative bars, Timeline with Gaps curve, Personalized Action Plan (Mockup 6) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Card 4: Topic-wise Mastery Detailed */}
        <div className="bg-white/85 dark:bg-[#131b2e]/90 backdrop-blur-xl rounded-3xl p-6 border border-white/80 dark:border-slate-700/60 shadow-[0_8px_30px_rgba(0,0,0,0.03)] space-y-4">
          <div className="flex items-center justify-between text-xs font-bold text-slate-800 dark:text-white">
            <span>Syllabus Topics Status</span>
            <span className="text-slate-400">•••</span>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <span className="px-2 py-0.5 rounded-full bg-emerald-500 text-white font-bold text-[10px]">
                Mastered Topics
              </span>
              <div className="space-y-2 mt-2">
                {masteredCards.slice(0, 2).map((item) => (
                  <div key={item.id}>
                    <div className="flex justify-between">
                      <span className="font-semibold text-slate-700 dark:text-slate-200">{item.name}</span>
                      <span className="font-bold text-emerald-500">Passed</span>
                    </div>
                    <div className="h-2 rounded-full bg-emerald-500 w-full mt-1" />
                  </div>
                ))}
                {masteredCards.length === 0 && (
                  <p className="text-[10px] text-slate-400 italic">Complete quiz questions to unlock</p>
                )}
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
              <span className="px-2 py-0.5 rounded-full bg-rose-500 text-white font-bold text-[10px]">
                Priority Attention Required
              </span>
              <div className="space-y-2 mt-2">
                {weakCards.slice(0, 2).map((item) => (
                  <div key={item.id}>
                    <div className="flex justify-between">
                      <span className="font-semibold text-slate-700 dark:text-slate-200">{item.name}</span>
                      <span className="font-bold text-rose-500">{item.difficulty?.level || 'Needs Review'}</span>
                    </div>
                    <div className="h-2 rounded-full bg-rose-500 w-[40%] mt-1" />
                  </div>
                ))}
                {weakCards.length === 0 && (
                  <p className="text-[10px] text-slate-400 italic">All topics in good standing</p>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Card 5: Gap Analysis Timeline / Performance Wave */}
        <div className="bg-white/85 dark:bg-[#131b2e]/90 backdrop-blur-xl rounded-3xl p-6 border border-white/80 dark:border-slate-700/60 shadow-[0_8px_30px_rgba(0,0,0,0.03)] space-y-4">
          <div className="flex items-center justify-between text-xs font-bold text-slate-800 dark:text-white">
            <span>Adaptive Progression Timeline</span>
            <span className="text-slate-400">•••</span>
          </div>

          {/* SVG Wave Chart with Highlighting Knowledge Gaps Dip */}
          <div className="relative h-44 w-full">
            <svg className="w-full h-full" viewBox="0 0 300 120" fill="none">
              <defs>
                <linearGradient id="waveFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#00b4d8" stopOpacity="0.4" />
                  <stop offset="100%" stopColor="#00b4d8" stopOpacity="0.0" />
                </linearGradient>
              </defs>

              <line x1="20" y1="20" x2="280" y2="20" stroke="#94a3b8" strokeDasharray="3 3" strokeOpacity="0.2" />
              <line x1="20" y1="60" x2="280" y2="60" stroke="#94a3b8" strokeDasharray="3 3" strokeOpacity="0.2" />
              <line x1="20" y1="100" x2="280" y2="100" stroke="#94a3b8" strokeDasharray="3 3" strokeOpacity="0.2" />

              <path
                d="M 20 90 Q 60 40 100 70 T 170 30 T 220 95 T 280 40 L 280 110 L 20 110 Z"
                fill="url(#waveFill)"
              />
              <path
                d="M 20 90 Q 60 40 100 70 T 170 30 T 220 95 T 280 40"
                stroke="#00b4d8"
                strokeWidth="3"
                strokeLinecap="round"
              />

              <circle cx="220" cy="95" r="4.5" fill="#ef4444" stroke="#ffffff" strokeWidth="2" />
            </svg>

            {/* Knowledge Gaps Floating Pill Card at Dip */}
            <div className="absolute top-16 right-16 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 shadow-md border border-slate-200 dark:border-slate-700 text-[10px] font-bold text-rose-500 flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-ping" />
              <span>Knowledge Gaps</span>
            </div>

            <div className="flex justify-between px-2 text-[9px] font-mono text-slate-400 mt-1">
              <span>Day 1</span>
              <span>Day 2</span>
              <span>Day 3</span>
              <span>Day 4</span>
              <span>Day 5</span>
              <span>Today</span>
            </div>
          </div>
        </div>

        {/* Card 6: Personalized Action Plan */}
        <div className="bg-white/85 dark:bg-[#131b2e]/90 backdrop-blur-xl rounded-3xl p-6 border border-white/80 dark:border-slate-700/60 shadow-[0_8px_30px_rgba(0,0,0,0.03)] space-y-3">
          <div className="flex items-center justify-between text-xs font-bold text-slate-800 dark:text-white">
            <span>Personalized Action Plan</span>
            <span className="text-slate-400">•••</span>
          </div>

          <div className="space-y-2.5">
            {/* Action Item 1: Weakest node or first node */}
            {cardList.length > 0 && (
              <div 
                onClick={() => {
                  const target = weakCards[0] || cardList[0];
                  const roadmapNode = roadmapNodes.find(n => n.id === target.id);
                  if (roadmapNode) setSelectedRoadmapNode(roadmapNode);
                  loadStudyGuide(target.id);
                  setCurrentView('study');
                }}
                className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 flex items-center justify-between cursor-pointer hover:border-teal-400 transition-colors"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-500 flex items-center justify-center">
                    <BrainCircuit className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-400">Recommended Study</p>
                    <p className="text-xs font-bold text-slate-800 dark:text-white truncate max-w-[130px]">
                      {(weakCards[0] || cardList[0]).name}
                    </p>
                  </div>
                </div>
                <button className="px-3 py-1 rounded-xl bg-cyan-500 text-white font-bold text-[11px] shadow-sm">
                  Start
                </button>
              </div>
            )}

            {/* Action Item 2: Practice Quiz */}
            <div 
              onClick={() => setCurrentView('quiz')}
              className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 flex items-center justify-between cursor-pointer hover:border-teal-400 transition-colors"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-cyan-50 dark:bg-cyan-950/40 text-cyan-500 flex items-center justify-center">
                  <HelpCircle className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-[10px] text-slate-400">Adaptive Practice</p>
                  <p className="text-xs font-bold text-slate-800 dark:text-white">
                    Continue Diagnostic Quiz
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400" />
            </div>

            {/* Action Item 3: Learning Path */}
            <div 
              onClick={() => setCurrentView('roadmap')}
              className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 flex items-center justify-between cursor-pointer hover:border-teal-400 transition-colors"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-teal-50 dark:bg-teal-950/40 text-teal-500 flex items-center justify-center">
                  <BookOpen className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-[10px] text-slate-400">Winding Path</p>
                  <p className="text-xs font-bold text-slate-800 dark:text-white">
                    View Gamified Roadmap
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};