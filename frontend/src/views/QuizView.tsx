import React, { useState } from 'react';
import { 
  ArrowRight, 
  HelpCircle, 
  Sparkles, 
  Play, 
  CheckCircle2, 
  FileText
} from 'lucide-react';
import { motion } from 'framer-motion';
import { useStore } from '../store/useStore';

export const QuizView: React.FC = () => {
  const { 
    quizStarted, 
    quizFinished, 
    startQuizSession, 
    currentQuizQuestion, 
    selectedChoice, 
    selectChoice, 
    submitCurrentAnswer, 
    questionIndex,
    quizTargetId,
    quizTotal,
    quizScore,
    isStartingQuiz,
    quizError,
    roadmapNodes, 
    selectedRoadmapNode,
    setSelectedRoadmapNode,
    materials, 
    setCurrentView 
  } = useStore();

  const [isSubmitting, setIsSubmitting] = useState(false);

  // If no materials or topics have been uploaded/processed yet
  if (materials.length === 0 || roadmapNodes.length === 0) {
    return (
      <div className="max-w-4xl mx-auto py-12 px-6">
        <div className="bg-white/90 dark:bg-[#12192b]/95 backdrop-blur-xl rounded-3xl p-10 border border-slate-200/80 dark:border-slate-800 text-center space-y-6 shadow-xl">
          <div className="w-20 h-20 rounded-3xl bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800/80 flex items-center justify-center mx-auto text-teal-600 dark:text-teal-400">
            <HelpCircle className="w-10 h-10" />
          </div>

          <div className="space-y-2 max-w-md mx-auto">
            <h2 className="text-2xl font-black text-slate-800 dark:text-white">
              No Quiz Questions Available Yet
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Upload your syllabus or slide deck (PDF, PPTX) in "Take the Shot" to extract topics and generate custom diagnostic questions.
            </p>
          </div>

          <motion.button
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => setCurrentView('upload')}
            className="px-6 py-3 rounded-2xl bg-gradient-to-r from-teal-500 to-cyan-500 text-white font-bold text-xs shadow-lg shadow-teal-500/25 mx-auto"
          >
            Upload Study Material
          </motion.button>
        </div>
      </div>
    );
  }

  const target = roadmapNodes.find((node) => node.id === quizTargetId);

  if (quizFinished && quizScore && target) {
    const percent = Math.round(100 * quizScore.correct / quizScore.total);
    return (
      <div className="max-w-4xl mx-auto py-8 px-4">
        <div className="rounded-3xl bg-white dark:bg-[#131b2e] border border-slate-200 dark:border-slate-700 p-8 text-center space-y-4">
          <h1 className="text-2xl font-bold">{target.label}</h1>
          <p className="text-lg font-semibold">{quizScore.correct}/{quizScore.total} correct ({percent}%)</p>
          <p>{target.minutes} min allocated · {target.reason}</p>
          <div className="flex flex-wrap justify-center gap-3">
            <button className="px-4 py-2 rounded-xl bg-teal-600 text-white" onClick={() => {
              setSelectedRoadmapNode(target);
              setCurrentView('study');
            }}>Open Study Guide</button>
            <button className="px-4 py-2 rounded-xl border border-slate-400" onClick={() => setCurrentView('roadmap')}>
              Back to Roadmap
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!quizStarted || !currentQuizQuestion) {
    const node = target || selectedRoadmapNode || roadmapNodes[0];
    return (
      <div className="max-w-4xl mx-auto py-8 px-4 space-y-6">
        <div className="rounded-3xl bg-white/95 dark:bg-[#131b2e]/95 backdrop-blur-2xl border border-white/80 dark:border-slate-700/60 shadow-[0_20px_50px_rgba(0,0,0,0.05)] p-8 lg:p-12 text-center space-y-8">
          <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-teal-400 to-cyan-600 text-white flex items-center justify-center mx-auto shadow-xl shadow-teal-500/20">
            <Sparkles className="w-10 h-10" />
          </div>

          <div className="space-y-3 max-w-xl mx-auto">
            <span className="px-3.5 py-1 rounded-full bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 text-xs font-bold border border-teal-200 dark:border-teal-800 uppercase tracking-wider">
              Topic Quiz
            </span>
            <h1 className="text-3xl lg:text-4xl font-black text-slate-800 dark:text-white tracking-tight">
              {node.label}
            </h1>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Answer 10 questions from your uploaded material. Your score determines how much review and practice to schedule.
            </p>
          </div>

          {quizError && <p role="alert" className="text-sm text-rose-600">{quizError}</p>}

          <motion.button
            whileHover={{ scale: 1.04 }}
            whileTap={{ scale: 0.96 }}
            onClick={() => startQuizSession(node.id)}
            disabled={isStartingQuiz}
            className="px-8 py-3.5 rounded-2xl bg-gradient-to-r from-teal-500 via-cyan-500 to-teal-600 text-white font-extrabold text-sm shadow-[0_10px_25px_rgba(20,184,166,0.35)] flex items-center gap-2 mx-auto cursor-pointer"
          >
            <Play className="w-4 h-4 fill-white" />
            <span>{isStartingQuiz ? 'Preparing questions with Ollama…' : 'Start or Resume Topic Quiz'}</span>
          </motion.button>
          <button className="text-sm underline" onClick={() => setCurrentView('roadmap')}>Choose a topic on the roadmap</button>
        </div>
      </div>
    );
  }

  // Active Question Card
  const { stem, options, topic, subtopic, source } = currentQuizQuestion;
  const totalQuestions = quizTotal;

  const handleSubmit = async () => {
    if (selectedChoice === null || isSubmitting) return;
    setIsSubmitting(true);
    try {
      await submitCurrentAnswer();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Top Banner Navigation Bar without Timers */}
      <div className="rounded-3xl bg-[#0e172a] text-white p-6 shadow-xl space-y-4 border border-slate-700/60">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="px-3.5 py-1 rounded-full bg-teal-500/20 text-teal-300 text-xs font-bold border border-teal-500/30">
              {topic} • {subtopic}
            </span>
          </div>

          <div className="text-xs font-mono text-teal-300 font-bold">
            Question {questionIndex} of {totalQuestions}
          </div>
        </div>

        {/* Dynamic Question Navigation Pills */}
        <div className="flex items-center gap-2 pt-1 overflow-x-auto pb-1 text-xs">
          <span className="font-bold text-slate-400 mr-2 flex-shrink-0 text-[11px] uppercase tracking-wider">
            Diagnostic Progress
          </span>
          {Array.from({ length: totalQuestions }, (_, i) => i + 1).map((num) => {
            const isCompleted = num < questionIndex;
            const isCurrent = num === questionIndex;

            return (
              <div
                key={num}
                className={`w-7 h-7 rounded-lg flex items-center justify-center font-bold text-xs transition-all flex-shrink-0 ${
                  isCurrent
                    ? 'bg-gradient-to-r from-teal-400 to-cyan-400 text-slate-950 font-black shadow-md scale-110 ring-2 ring-white/50'
                    : isCompleted
                      ? 'bg-emerald-500/30 text-emerald-300 border border-emerald-500/40'
                      : 'text-slate-400 bg-slate-800/60 border border-slate-700/40'
                }`}
              >
                {isCompleted ? '✓' : num}
              </div>
            );
          })}
        </div>
      </div>

      {/* Main Question Surface Card */}
      <div className="relative rounded-3xl bg-white/95 dark:bg-[#131b2e]/95 backdrop-blur-2xl border border-white/80 dark:border-slate-700/60 shadow-[0_20px_50px_rgba(0,0,0,0.05)] p-8 lg:p-12 overflow-hidden">
        {/* Question Header */}
        <div className="text-center max-w-3xl mx-auto mb-10 space-y-2">
          <div className="flex items-center justify-center gap-2 text-xs font-bold text-teal-600 uppercase tracking-widest">
            <FileText className="w-3.5 h-3.5" />
            <span>Citation: {source}</span>
          </div>
          <h2 className="text-2xl lg:text-3xl font-extrabold text-slate-800 dark:text-white tracking-tight leading-snug">
            {stem}
          </h2>
        </div>

        {/* 2x2 Option Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-4xl mx-auto mb-10">
          {options.map((choiceText: string, index: number) => {
            const isSelected = selectedChoice === index;
            const letters = ['A', 'B', 'C', 'D'];

            return (
              <motion.button
                key={index}
                whileHover={{ scale: 1.015 }}
                whileTap={{ scale: 0.985 }}
                onClick={() => selectChoice(index)}
                className={`relative p-5 rounded-2xl flex items-center justify-between text-left transition-all duration-200 border cursor-pointer ${
                  isSelected
                    ? 'bg-gradient-to-r from-teal-50/90 via-cyan-50/70 to-emerald-50/90 dark:from-teal-950/60 dark:to-cyan-950/60 border-teal-400 shadow-[0_4px_20px_rgba(20,184,166,0.25)] ring-2 ring-teal-400/50'
                    : 'bg-white/80 dark:bg-slate-800/60 border-slate-200/90 dark:border-slate-700/80 hover:border-slate-300 dark:hover:border-slate-600 shadow-sm'
                }`}
              >
                <div className="flex items-center gap-4">
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-extrabold text-xs flex-shrink-0 transition-colors ${
                    isSelected
                      ? 'bg-teal-500 text-white shadow-md'
                      : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                  }`}>
                    {letters[index] || (index + 1)}
                  </div>
                  <span className={`text-sm font-semibold leading-relaxed ${
                    isSelected 
                      ? 'text-teal-950 dark:text-teal-100 font-bold' 
                      : 'text-slate-700 dark:text-slate-200'
                  }`}>
                    {choiceText}
                  </span>
                </div>

                {isSelected && (
                  <CheckCircle2 className="w-5 h-5 text-teal-600 dark:text-teal-400 flex-shrink-0" />
                )}
              </motion.button>
            );
          })}
        </div>

        {/* Bottom Actions: Submit Answer */}
        {quizError && <p role="alert" className="text-center text-sm text-rose-600 mb-4">{quizError}</p>}
        <div className="flex items-center justify-center gap-4 pt-4 border-t border-slate-100 dark:border-slate-800">
          <motion.button
            whileHover={selectedChoice !== null ? { scale: 1.03 } : {}}
            whileTap={selectedChoice !== null ? { scale: 0.97 } : {}}
            disabled={selectedChoice === null || isSubmitting}
            onClick={handleSubmit}
            className={`px-8 py-3 rounded-xl font-bold text-xs shadow-lg transition-all flex items-center gap-2 ${
              selectedChoice !== null && !isSubmitting
                ? 'bg-gradient-to-r from-[#0d3b4c] via-[#0f5466] to-[#0d3b4c] text-white hover:shadow-cyan-500/25 cursor-pointer'
                : 'bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-600 cursor-not-allowed'
            }`}
          >
            <span>{isSubmitting ? 'Saving answer…' : questionIndex === quizTotal ? 'Finish Topic Quiz' : 'Submit Answer'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </motion.button>
        </div>
      </div>
    </div>
  );
};
