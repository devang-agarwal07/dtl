import React from 'react';
import { 
  CheckCircle2, 
  XCircle, 
  Lightbulb, 
  ArrowRight, 
  FileText 
} from 'lucide-react';
import { motion } from 'framer-motion';
import { useStore } from '../store/useStore';

export const FeedbackView: React.FC = () => {
  const { 
    currentQuizQuestion, 
    lastQuizResult, 
    selectedChoice, 
    continueToNextQuestion, 
    questionIndex,
    roadmapNodes,
    setCurrentView 
  } = useStore();

  const stem = currentQuizQuestion?.stem || 'What is the primary mechanism of queue wraparound?';
  const options: string[] = currentQuizQuestion?.options || [
    'Increment head/tail and apply modulo capacity',
    'Resize the underlying array on every insertion',
    'Shift all elements backward one index',
    'Reject additional enqueue operations'
  ];

  const isCorrect = lastQuizResult?.correct ?? false;
  const correctIndex = lastQuizResult?.correct_index ?? 0;
  const chosenIndex = selectedChoice ?? lastQuizResult?.chosen_index ?? 0;
  const explanation = lastQuizResult?.explanation || 'Modulo arithmetic ensures that the rear pointer circles back to the start index (0) when capacity is reached.';
  const source = lastQuizResult?.source || currentQuizQuestion?.source || 'Course Slides';
  const totalQuestions = Math.max(roadmapNodes.length, questionIndex);

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Top Question Strip with Dynamic Navigation */}
      <div className="flex items-center justify-between pb-2">
        <div className="flex items-center gap-3">
          <span className={`px-3 py-1 rounded-full text-xs font-bold ${
            isCorrect 
              ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-300' 
              : 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-300'
          }`}>
            {isCorrect ? '✓ Correct Answer' : '✗ Needs Attention'}
          </span>
          <span className="text-xs text-slate-500 font-semibold">
            {currentQuizQuestion?.topic || 'Course Topic'} • {currentQuizQuestion?.subtopic || ''}
          </span>
        </div>

        {/* Dynamic Question Navigation Mini Bar */}
        <div className="hidden md:flex items-center gap-3 px-4 py-2 rounded-2xl bg-white/80 dark:bg-slate-800/80 backdrop-blur border border-slate-200 dark:border-slate-700 text-xs shadow-sm">
          <span className="font-bold text-slate-400 text-[10px] uppercase">
            Diagnostic Progress
          </span>
          <div className="flex items-center gap-1 font-mono text-[11px]">
            {Array.from({ length: totalQuestions }, (_, i) => i + 1).map((num) => {
              const isPast = num < questionIndex;
              const isCurrent = num === questionIndex;

              return (
                <span
                  key={num}
                  className={`w-5 h-5 rounded-md flex items-center justify-center font-bold text-[10px] ${
                    isCurrent
                      ? isCorrect 
                        ? 'bg-emerald-500 text-white' 
                        : 'bg-rose-500 text-white'
                      : isPast
                        ? 'text-emerald-500 bg-emerald-50 dark:bg-emerald-950/40'
                        : 'text-slate-400 bg-slate-100 dark:bg-slate-800'
                  }`}
                >
                  {isCurrent ? (isCorrect ? '✓' : '✗') : num}
                </span>
              );
            })}
          </div>
          <span className="text-slate-300">|</span>
          <span className="text-slate-500 font-mono text-[11px] font-bold">
            Question {questionIndex} of {totalQuestions}
          </span>
        </div>
      </div>

      {/* Main Question Card with Feedback Highlight (Mockup 5) */}
      <div className="relative rounded-3xl bg-white/95 dark:bg-[#131b2e]/95 backdrop-blur-2xl border border-white/80 dark:border-slate-700/60 shadow-[0_20px_50px_rgba(0,0,0,0.05)] p-8 lg:p-12 overflow-hidden">
        {/* Question Prompt */}
        <div className="max-w-3xl mb-8 space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-400">
            <FileText className="w-3.5 h-3.5 text-teal-500" />
            <span>Citation: {source}</span>
          </div>
          <h3 className="text-xl lg:text-2xl font-extrabold text-slate-800 dark:text-white tracking-tight leading-snug">
            {stem}
          </h3>
        </div>

        {/* Options Stack with Feedback Styling */}
        <div className="space-y-3.5 max-w-4xl mb-10">
          {options.map((choiceText, index) => {
            const isUserChoice = chosenIndex === index;
            const isThisCorrect = correctIndex === index;

            // State 1: The user selected this and it's CORRECT
            if (isUserChoice && isCorrect) {
              return (
                <motion.div
                  key={index}
                  initial={{ scale: 0.98, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="p-4 rounded-2xl bg-gradient-to-r from-emerald-500 via-emerald-600 to-teal-600 text-white flex items-center justify-between shadow-[0_0_30px_rgba(16,185,129,0.4)] border-2 border-emerald-300"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center">
                      <CheckCircle2 className="w-4 h-4 text-white" />
                    </div>
                    <span className="text-sm font-bold">{choiceText}</span>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-white/20 text-white font-extrabold text-xs tracking-wide">
                    Correct!
                  </span>
                </motion.div>
              );
            }

            // State 2: The user selected this and it's WRONG
            if (isUserChoice && !isCorrect) {
              return (
                <motion.div
                  key={index}
                  initial={{ scale: 0.98, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200 flex items-center justify-between border-2 border-rose-500 shadow-sm"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-6 h-6 rounded-full bg-rose-200 dark:bg-rose-900 flex items-center justify-center">
                      <XCircle className="w-4 h-4 text-rose-600 dark:text-rose-300" />
                    </div>
                    <span className="text-sm font-bold">{choiceText}</span>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-rose-200 dark:bg-rose-900 text-rose-700 dark:text-rose-300 font-extrabold text-xs">
                    Your Answer (Incorrect)
                  </span>
                </motion.div>
              );
            }

            // State 3: This is the actual correct answer that user missed
            if (isThisCorrect && !isCorrect) {
              return (
                <motion.div
                  key={index}
                  initial={{ scale: 0.98, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 flex items-center justify-between border-2 border-emerald-500 shadow-sm"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-6 h-6 rounded-full bg-emerald-200 dark:bg-emerald-900 flex items-center justify-center">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-300" />
                    </div>
                    <span className="text-sm font-bold">{choiceText}</span>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-emerald-200 dark:bg-emerald-900 text-emerald-700 dark:text-emerald-300 font-extrabold text-xs">
                    Correct Answer
                  </span>
                </motion.div>
              );
            }

            // State 4: Unselected other option
            return (
              <div 
                key={index}
                className="p-4 rounded-2xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-700/60 text-slate-500 dark:text-slate-400 flex items-center gap-3"
              >
                <span className="w-5 h-5 rounded-full border-2 border-slate-300 dark:border-slate-600 inline-block" />
                <span className="text-sm font-medium">{choiceText}</span>
              </div>
            );
          })}
        </div>

        {/* Lower Section: Floating Frosted Explanation Pop-up Card & Continue Button */}
        <div className="flex flex-col lg:flex-row items-end justify-between gap-6 pt-4 border-t border-slate-100 dark:border-slate-800">
          {/* Floating Frosted Glass Explanation Card (Mockup 5) */}
          <motion.div 
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.1, duration: 0.4 }}
            className={`w-full lg:max-w-xl p-5 rounded-3xl backdrop-blur-xl border shadow-xl space-y-2 ${
              isCorrect
                ? 'bg-emerald-50/90 dark:bg-emerald-950/40 border-emerald-200/80 dark:border-emerald-800/60 text-slate-700 dark:text-emerald-100'
                : 'bg-teal-50/90 dark:bg-teal-950/40 border-teal-200/80 dark:border-teal-800/60 text-slate-700 dark:text-teal-100'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300 font-extrabold text-xs tracking-wider uppercase">
                <Lightbulb className="w-4 h-4 text-emerald-600" />
                <span>EXPLANATION</span>
              </div>
              <span className="text-[10px] text-slate-400 font-semibold">{source}</span>
            </div>
            <p className="text-xs leading-relaxed">
              {explanation}
            </p>
          </motion.div>

          {/* Action Buttons: Continue to Next Question or Gap Analysis */}
          <div className="flex items-center gap-3 w-full lg:w-auto justify-end">
            <motion.button
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              onClick={continueToNextQuestion}
              className="px-8 py-3 rounded-2xl bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500 text-white text-xs font-bold shadow-[0_10px_25px_rgba(16,185,129,0.35)] hover:shadow-[0_14px_30px_rgba(16,185,129,0.45)] transition-all flex items-center gap-2 cursor-pointer"
            >
              <span>{lastQuizResult?.done ? 'View Knowledge Gap Analysis' : 'Next Diagnostic Question'}</span>
              <ArrowRight className="w-4 h-4" />
            </motion.button>
          </div>
        </div>
      </div>
    </div>
  );
};