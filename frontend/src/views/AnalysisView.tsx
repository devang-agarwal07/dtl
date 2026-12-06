import React from 'react';
import { 
  FileText, 
  Brain, 
  HelpCircle, 
  GraduationCap, 
  Loader2, 
  CheckCircle2, 
  ArrowRight, 
  Sparkles,
  Check,
  MapPin,
  Play
} from 'lucide-react';
import { motion } from 'framer-motion';
import { useStore } from '../store/useStore';

export const AnalysisView: React.FC = () => {
  const { 
    isProcessing,
    processingProgress, 
    processingConfirmation,
    startAnalysisPipeline, 
    setCurrentView,
    materials
  } = useStore();

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="relative rounded-3xl bg-white/90 dark:bg-[#12192b]/95 backdrop-blur-2xl border border-white/70 dark:border-slate-700/60 shadow-[0_20px_50px_rgba(0,0,0,0.05)] p-8 lg:p-12 overflow-hidden">
        {/* Soft Background Accents */}
        <div className="absolute top-0 right-1/4 w-80 h-80 bg-teal-300/10 rounded-full blur-3xl pointer-events-none" />

        {/* Header Title */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h2 className="text-2xl font-extrabold text-slate-800 dark:text-white tracking-tight">
              Document Analysis & Extraction
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Extracting passages, finding prerequisite graph dependencies, and crafting adaptive diagnostic questions
            </p>
          </div>

          <div className="flex items-center gap-2">
            {!isProcessing && materials.length > 0 && (
              <button
                onClick={startAnalysisPipeline}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-xs shadow-md transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Re-Analyze Documents</span>
              </button>
            )}
          </div>
        </div>

        {/* Processing State: HUD */}
        {isProcessing && (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center py-4">
            <div className="md:col-span-5 flex items-center justify-center relative">
              <div className="relative w-64 h-64 flex items-center justify-center">
                <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                  <circle cx="50" cy="50" r="44" className="text-slate-100 dark:text-slate-800 stroke-current" strokeWidth="5" fill="none" />
                  <motion.circle
                    cx="50"
                    cy="50"
                    r="44"
                    stroke="url(#analysisGradient)"
                    strokeWidth="5"
                    strokeLinecap="round"
                    strokeDasharray="276"
                    animate={{ strokeDashoffset: [276, 50, 20] }}
                    transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
                    fill="none"
                  />
                  <defs>
                    <linearGradient id="analysisGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#00d2c4" />
                      <stop offset="50%" stopColor="#00b4d8" />
                      <stop offset="100%" stopColor="#6366f1" />
                    </linearGradient>
                  </defs>
                </svg>

                <div className="absolute inset-8 rounded-full bg-gradient-to-tr from-[#0b1222] to-[#16233d] p-1 shadow-2xl flex items-center justify-center border border-teal-400/30">
                  <div className="w-full h-full rounded-full bg-[#0a0f1d] flex flex-col items-center justify-center relative">
                    <Loader2 className="w-10 h-10 text-cyan-400 animate-spin" />
                    <span className="text-[10px] font-bold text-teal-300 mt-2">Processing...</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="md:col-span-7 space-y-5">
              <h3 className="text-base font-bold text-slate-800 dark:text-white">
                Processing Progress
              </h3>

              <div className="space-y-4">
                <div className="space-y-1">
                  <div className="flex justify-between text-xs font-semibold">
                    <span>Document Extraction</span>
                    <span className="text-teal-500 font-bold">{processingProgress.extraction}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div className="h-full bg-gradient-to-r from-teal-400 to-cyan-500 rounded-full" style={{ width: `${processingProgress.extraction}%` }} />
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-xs font-semibold">
                    <span>Topic Identification</span>
                    <span className="text-cyan-500 font-bold">{processingProgress.topics}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div className="h-full bg-gradient-to-r from-cyan-400 to-blue-500 rounded-full" style={{ width: `${processingProgress.topics}%` }} />
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-xs font-semibold">
                    <span>Question Bank Calibration</span>
                    <span className="text-indigo-500 font-bold">{processingProgress.questions}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div className="h-full bg-gradient-to-r from-blue-500 to-indigo-500 rounded-full" style={{ width: `${processingProgress.questions}%` }} />
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-xs font-semibold">
                    <span>Learning-Plan Preparation</span>
                    <span className="text-purple-500 font-bold">{processingProgress.learningPlan}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 rounded-full" style={{ width: `${processingProgress.learningPlan}%` }} />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Confirmation State: When finished, display explicit verification card */}
        {!isProcessing && processingConfirmation && (
          <div className="p-8 rounded-3xl bg-gradient-to-br from-teal-500/10 via-emerald-500/10 to-cyan-500/10 border-2 border-teal-400/50 shadow-xl space-y-6">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-emerald-500 text-white flex items-center justify-center shadow-lg">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <div>
                <h3 className="text-xl font-extrabold text-slate-800 dark:text-white">
                  Processing Complete & Verified!
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Your uploaded materials have been parsed, indexed into passages, and structured into an adaptive roadmap.
                </p>
              </div>
            </div>

            {/* Extracted Stats */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
              <div className="p-4 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <span className="text-2xl font-black text-teal-600 dark:text-teal-400">{processingConfirmation.topicCount}</span>
                <p className="text-xs text-slate-500 font-medium mt-0.5">Identified Topics</p>
              </div>
              <div className="p-4 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <span className="text-2xl font-black text-cyan-600 dark:text-cyan-400">{processingConfirmation.subtopicCount}</span>
                <p className="text-xs text-slate-500 font-medium mt-0.5">Subtopics & Skills</p>
              </div>
              <div className="p-4 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <span className="text-2xl font-black text-indigo-600 dark:text-indigo-400">{materials.length}</span>
                <p className="text-xs text-slate-500 font-medium mt-0.5">Indexed Materials</p>
              </div>
            </div>

            {/* List of Verified Extracted Topics */}
            {processingConfirmation.topics.length > 0 && (
              <div className="space-y-2 pt-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  Extracted Topic Hierarchy
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {processingConfirmation.topics.map((t: any, i: number) => (
                    <div key={i} className="p-3.5 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-1">
                      <p className="text-xs font-bold text-slate-800 dark:text-white flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-teal-400" />
                        {t.name}
                      </p>
                      <div className="pl-3.5 space-y-0.5">
                        {(t.subtopics || []).map((s: any, j: number) => (
                          <p key={j} className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            • {s.name}
                          </p>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Next Steps Buttons */}
            <div className="pt-4 flex flex-wrap gap-4 border-t border-slate-200 dark:border-slate-700">
              <button
                onClick={() => setCurrentView('roadmap')}
                className="flex items-center gap-2 px-6 py-3 rounded-2xl bg-gradient-to-r from-teal-500 to-cyan-500 text-white font-bold text-xs shadow-lg hover:shadow-teal-500/25 transition-all"
              >
                <span>View My Learning Roadmap</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                onClick={() => setCurrentView('quiz')}
                className="flex items-center gap-2 px-6 py-3 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs shadow-md transition-colors"
              >
                <Play className="w-4 h-4 text-cyan-400" />
                <span>Start Diagnostic Quiz</span>
              </button>
            </div>
          </div>
        )}

        {/* Empty State: If no materials uploaded yet */}
        {!isProcessing && !processingConfirmation && materials.length === 0 && (
          <div className="py-12 text-center space-y-3">
            <div className="w-16 h-16 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 mx-auto">
              <FileText className="w-8 h-8" />
            </div>
            <h3 className="text-base font-bold text-slate-700 dark:text-slate-200">
              No Materials Uploaded Yet
            </h3>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              Please upload your lecture notes or slide decks in "Take the Shot" to trigger analysis.
            </p>
            <button
              onClick={() => setCurrentView('upload')}
              className="px-5 py-2.5 rounded-2xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-xs shadow-sm transition-colors"
            >
              Go to Upload
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
