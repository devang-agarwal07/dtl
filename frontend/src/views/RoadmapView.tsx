import React, { useEffect } from 'react';
import { 
  Check, 
  Play, 
  Lock, 
  HelpCircle, 
  ArrowRight,
  BookOpen,
  Upload
} from 'lucide-react';
import { motion } from 'framer-motion';
import { useStore, DynamicRoadmapNode } from '../store/useStore';

export const RoadmapView: React.FC = () => {
  const { 
    roadmapNodes, 
    selectedRoadmapNode, 
    setSelectedRoadmapNode, 
    loadRoadmap, 
    loadStudyGuide,
    setCurrentView,
    startQuizSession,
    student,
  } = useStore();

  useEffect(() => {
    loadRoadmap();
  }, [loadRoadmap, student?.student_id]);

  const hasNodes = roadmapNodes && roadmapNodes.length > 0;

  const handleSelectNode = (node: DynamicRoadmapNode) => {
    setSelectedRoadmapNode(node);
  };

  const handleContinueLearning = () => {
    if (selectedRoadmapNode) {
      loadStudyGuide(selectedRoadmapNode.id);
      setCurrentView('study');
    }
  };

  return (
    <div className="relative w-full min-h-[720px] rounded-3xl bg-[#080e1c] text-white p-6 lg:p-8 overflow-hidden border border-slate-800 shadow-2xl select-none">
      {/* Dynamic Starry / Cosmic Background */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-[#0f1d38] via-[#080e1c] to-[#040810]" />
      
      {/* Nebulas */}
      <div className="absolute top-1/4 left-1/5 w-80 h-80 bg-teal-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />

      {/* Top Header */}
      <div className="relative z-20 flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div>
          <h2 className="text-2xl font-black tracking-tight text-white flex items-center gap-2">
            My Learning Roadmap
          </h2>
          <div className="flex items-center gap-3 mt-1.5">
            <span className="text-xs font-semibold text-cyan-300">
              {hasNodes ? `${roadmapNodes[0].topic}` : 'Personalized Course Path'}
            </span>
            <div className="w-36 h-2 rounded-full bg-slate-800 overflow-hidden border border-slate-700">
              <div 
                className="h-full rounded-full bg-gradient-to-r from-teal-400 to-cyan-400"
                style={{ width: `${hasNodes ? Math.round((roadmapNodes.filter(n => n.status === 'completed').length / roadmapNodes.length) * 100) : 0}%` }}
              />
            </div>
            <span className="text-[11px] text-slate-400 font-mono">
              {hasNodes ? `${roadmapNodes.filter(n => n.status === 'completed').length}/${roadmapNodes.length} Completed` : '0/0'}
            </span>
          </div>
        </div>


      </div>

      {/* Empty State: If no materials uploaded / no roadmap yet */}
      {!hasNodes ? (
        <div className="relative z-20 h-[520px] flex flex-col items-center justify-center text-center space-y-4">
          <div className="w-20 h-20 rounded-3xl bg-slate-900 border border-slate-800 flex items-center justify-center text-cyan-400 shadow-2xl">
            <BookOpen className="w-10 h-10" />
          </div>
          <div className="space-y-1 max-w-md">
            <h3 className="text-lg font-bold text-white">
              No Roadmap Generated Yet
            </h3>
            <p className="text-xs text-slate-400">
              Upload your lecture slides or course notes in "Take the Shot" to extract topics and build your dynamic, winding learning path.
            </p>
          </div>
          <button
            onClick={() => setCurrentView('upload')}
            className="flex items-center gap-2 px-6 py-3 rounded-2xl bg-gradient-to-r from-teal-400 to-cyan-500 text-slate-950 font-bold text-xs shadow-lg hover:scale-105 transition-all"
          >
            <Upload className="w-4 h-4" />
            <span>Upload Materials to Generate Roadmap</span>
          </button>
        </div>
      ) : (
        /* Dynamic 3D Landscape with Winding SVG Path */
        <div className="relative w-full h-[580px] rounded-2xl overflow-hidden z-10 flex items-center justify-center">
          {/* Floating Island 1 (Left Trees) */}
          <div className="absolute left-8 bottom-16 pointer-events-none z-10 flex flex-col items-center">
            <div className="flex gap-2">
              <span className="text-3xl filter drop-shadow-lg">🌲</span>
              <span className="text-4xl filter drop-shadow-lg">🌳</span>
            </div>
            <div className="px-2 py-0.5 rounded bg-amber-950/80 text-amber-200 text-[9px] font-mono border border-amber-800 shadow">
              {roadmapNodes[0]?.topic || 'Foundations'}
            </div>
          </div>

          {/* Floating Island 2 (Center Island with Crystals) */}
          <div className="absolute left-[38%] bottom-14 pointer-events-none z-10 flex flex-col items-center">
            <div className="w-24 h-12 rounded-[100%] bg-gradient-to-b from-emerald-600 to-emerald-900 border-t border-emerald-400 shadow-2xl flex items-center justify-center relative">
              <span className="text-xl -mt-5">💎</span>
            </div>
          </div>

          {/* Floating Island 3 (Top Right Island with Waterfall) */}
          <div className="absolute right-32 top-8 pointer-events-none z-10 flex flex-col items-center">
            <div className="w-32 h-16 rounded-[100%] bg-gradient-to-b from-emerald-500 to-emerald-800 border-t-2 border-emerald-300 shadow-2xl flex flex-col items-center justify-center relative p-2">
              <div className="flex gap-1 -mt-6">
                <span className="text-xl">🏔️</span>
                <span className="text-2xl">🌲</span>
              </div>
              <div className="w-4 h-16 bg-gradient-to-b from-cyan-300 to-transparent rounded-full opacity-80 blur-[1px]" />
            </div>
          </div>

          {/* Candy Crush Winding Path SVG */}
          <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 1000 600" fill="none" preserveAspectRatio="none">
            <defs>
              <filter id="roadGlow" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="8" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
              <linearGradient id="roadGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#10b981" />
                <stop offset="40%" stopColor="#00d2c4" />
                <stop offset="65%" stopColor="#00b4d8" />
                <stop offset="100%" stopColor="#334155" />
              </linearGradient>
            </defs>

            <path
              d="M 120 480 C 220 540, 260 400, 340 280 C 400 180, 480 200, 550 330 C 600 440, 520 500, 500 520 C 460 550, 600 570, 700 440 C 760 350, 780 220, 880 180"
              stroke="url(#roadGrad)"
              strokeWidth="28"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity="0.3"
              filter="url(#roadGlow)"
            />

            <path
              d="M 120 480 C 220 540, 260 400, 340 280 C 400 180, 480 200, 550 330 C 600 440, 520 500, 500 520 C 460 550, 600 570, 700 440 C 760 350, 780 220, 880 180"
              stroke="url(#roadGrad)"
              strokeWidth="18"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity="0.9"
            />

            <path
              d="M 120 480 C 220 540, 260 400, 340 280 C 400 180, 480 200, 550 330 C 600 440, 520 500, 500 520 C 460 550, 600 570, 700 440 C 760 350, 780 220, 880 180"
              stroke="#ffffff"
              strokeWidth="3.5"
              strokeDasharray="10 10"
              strokeLinecap="round"
              opacity="0.6"
            />
          </svg>

          {/* Dynamic Checkpoint Nodes from Uploaded PDF */}
          {roadmapNodes.map((node) => {
            const isSelected = selectedRoadmapNode?.id === node.id;
            const isCompleted = node.status === 'completed';
            const isActive = node.status === 'active';
            const isLocked = node.status === 'locked';

            return (
              <div
                key={node.id}
                style={{ left: `${node.x}%`, top: `${node.y}%` }}
                onClick={() => handleSelectNode(node)}
                className="absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer z-30 group flex flex-col items-center"
              >
                {isActive && (
                  <>
                    <div className="absolute inset-0 -m-4 rounded-full bg-cyan-400/30 animate-ping pointer-events-none" />
                    <div className="absolute inset-0 -m-2 rounded-full border-2 border-cyan-400/80 animate-pulse pointer-events-none" />
                  </>
                )}

                <motion.div
                  whileHover={{ scale: 1.15 }}
                  whileTap={{ scale: 0.95 }}
                  className={`w-14 h-14 rounded-full flex items-center justify-center shadow-2xl transition-all duration-300 relative ${
                    isCompleted
                      ? 'bg-gradient-to-tr from-emerald-500 to-teal-400 text-white shadow-[0_0_25px_rgba(16,185,129,0.7)] border-2 border-emerald-300'
                      : isActive
                      ? 'bg-gradient-to-tr from-blue-600 via-cyan-500 to-teal-400 text-white shadow-[0_0_35px_rgba(0,210,196,0.9)] border-2 border-white'
                      : 'bg-slate-800/80 backdrop-blur-md text-slate-400 border border-slate-700/80 shadow-inner'
                  }`}
                >
                  {isCompleted && <Check className="w-7 h-7 stroke-[3]" />}
                  {isActive && <Play className="w-6 h-6 fill-white stroke-none ml-1 animate-pulse" />}
                  {isLocked && <Lock className="w-5 h-5 text-slate-500" />}
                </motion.div>

                <div className={`mt-2 px-3 py-1 rounded-full text-xs font-bold tracking-tight backdrop-blur-md shadow-lg transition-all max-w-[140px] truncate text-center ${
                  isSelected
                    ? 'bg-cyan-500 text-white shadow-cyan-500/40 ring-2 ring-white scale-105'
                    : 'bg-slate-900/90 text-slate-300 border border-slate-700/80 group-hover:bg-slate-800'
                }`}>
                  {node.label}
                </div>
              </div>
            );
          })}

          {/* Dynamic Node Detail Drawer on the Right */}
          {selectedRoadmapNode && (() => {
            const isDiagnosticPending = !selectedRoadmapNode.quizTaken;

            return (
              <div className="absolute right-6 bottom-6 z-40 w-80 rounded-3xl bg-slate-900/95 backdrop-blur-xl border border-slate-700/80 shadow-[0_20px_50px_rgba(0,0,0,0.6)] p-5 space-y-4">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-cyan-400 tracking-wider">
                      {selectedRoadmapNode.topic}
                    </span>
                    <h3 className="text-base font-extrabold text-white truncate max-w-[170px]" title={selectedRoadmapNode.label}>
                      {selectedRoadmapNode.label}
                    </h3>
                  </div>
                  <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase ${
                    isDiagnosticPending
                      ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
                      : selectedRoadmapNode.status === 'completed'
                      ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                      : 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/40'
                  }`}>
                    {isDiagnosticPending ? 'Time pending' : selectedRoadmapNode.status}
                  </span>
                </div>

                <div className="space-y-2 text-xs text-slate-300">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Allotted Study Time:</span>
                    <span className={`font-mono font-bold ${isDiagnosticPending ? 'text-amber-400' : 'text-cyan-400'}`}>
                      {isDiagnosticPending ? 'After quiz' : `${selectedRoadmapNode.minutes} mins`}
                    </span>
                  </div>
                  {selectedRoadmapNode.difficulty && (
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Cognitive Level:</span>
                      <span className="capitalize font-semibold text-teal-300">{selectedRoadmapNode.difficulty}</span>
                    </div>
                  )}
                  {isDiagnosticPending ? (
                    <p className="text-[11px] text-amber-300/90 leading-snug pt-1 border-t border-slate-800/80">
                      Study anytime. The 10-question quiz gives you a personalized study-time estimate.
                    </p>
                  ) : (
                    selectedRoadmapNode.reason && (
                      <p className="text-[11px] text-slate-400 leading-snug pt-1 border-t border-slate-800/80">
                        {selectedRoadmapNode.reason}
                      </p>
                    )
                  )}
                </div>

                {isDiagnosticPending && (
                  <motion.button
                    whileHover={{ scale: 1.03 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => startQuizSession(selectedRoadmapNode.id)}
                    className="w-full py-3 rounded-2xl bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 text-white font-extrabold text-xs shadow-[0_8px_25px_rgba(245,158,11,0.45)] hover:shadow-[0_12px_32px_rgba(245,158,11,0.55)] transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <HelpCircle className="w-4 h-4" />
                    <span>Start or Resume Topic Quiz</span>
                    <ArrowRight className="w-4 h-4" />
                  </motion.button>
                )}
                <motion.button
                    whileHover={{ scale: 1.03 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={handleContinueLearning}
                    className="w-full py-3 rounded-2xl bg-gradient-to-r from-teal-400 via-cyan-500 to-blue-600 text-white font-extrabold text-xs shadow-[0_8px_25px_rgba(0,210,196,0.45)] hover:shadow-[0_12px_32px_rgba(0,210,196,0.55)] transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <BookOpen className="w-4 h-4" />
                    <span>Study This Topic</span>
                    <ArrowRight className="w-4 h-4" />
                  </motion.button>
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );
};
