import React, { useState, useEffect } from 'react';
import { 
  Upload, 
  ArrowRight, 
  CheckCircle2, 
  AlertTriangle, 
  Clock, 
  BookOpen, 
  Sparkles, 
  Calendar, 
  CalendarDays,
  FileText, 
  HelpCircle,
  Check,
  Flame,
  Layers
} from 'lucide-react';
import { motion } from 'framer-motion';
import { useStore } from '../store/useStore';

export const HomeView: React.FC = () => {
  const { 
    setCurrentView, 
    student, 
    materials, 
    backendRoadmap, 
    roadmapNodes,
    updateStudySettings
  } = useStore();

  const [examDate, setExamDate] = useState(student?.exam_date || '2026-11-28');
  const [dailyMinutes, setDailyMinutes] = useState(student?.daily_minutes || 60);
  const [isUpdatingPlan, setIsUpdatingPlan] = useState(false);
  const [planSaved, setPlanSaved] = useState(false);

  useEffect(() => {
    if (student?.exam_date) setExamDate(student.exam_date);
    if (student?.daily_minutes) setDailyMinutes(student.daily_minutes);
  }, [student?.exam_date, student?.daily_minutes]);

  const hasMaterials = materials && materials.length > 0;
  const hasRoadmap = backendRoadmap && backendRoadmap.cards && Object.keys(backendRoadmap.cards).length > 0;

  // Derive dynamic mastered & weak topics from live backend roadmap
  const cards = backendRoadmap?.cards ? Object.values(backendRoadmap.cards) : [];
  const masteredTopics = cards.filter((c: any) => c.state === 'mastered');
  const weakTopics = cards.filter((c: any) => c.state === 'weak' || c.state === 'foundation');

  // Budget and sessions from backend roadmap
  const budget = backendRoadmap?.budget || null;
  const sessions = budget?.sessions || [];
  const steps = backendRoadmap?.steps || [];

  // Helper to set exam date by relative days
  const handleSetRelativeDays = (days: number) => {
    const target = new Date();
    target.setDate(target.getDate() + days);
    const dateStr = target.toISOString().split('T')[0];
    setExamDate(dateStr);
  };

  const handleSavePlan = async () => {
    setIsUpdatingPlan(true);
    setPlanSaved(false);
    try {
      await updateStudySettings(examDate, dailyMinutes);
      setPlanSaved(true);
      setTimeout(() => setPlanSaved(false), 3000);
    } finally {
      setIsUpdatingPlan(false);
    }
  };

  // Calculate days remaining
  const calculateDaysLeft = () => {
    const today = new Date();
    const target = new Date(examDate);
    const diffTime = target.getTime() - today.getTime();
    return Math.max(1, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));
  };

  const daysRemaining = calculateDaysLeft();

  return (
    <div className="max-w-7xl mx-auto space-y-6 animate-in fade-in duration-300">
      {/* Top Banner Card */}
      <motion.div 
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative overflow-hidden rounded-3xl bg-white/85 dark:bg-[#12192b]/95 backdrop-blur-xl border border-white/70 dark:border-slate-700/60 shadow-[0_12px_36px_rgba(0,0,0,0.04)] p-8 flex flex-col md:flex-row items-center justify-between"
      >
        <div className="space-y-4 max-w-xl z-10">
          <div className="space-y-1">
            <span className="text-xs font-semibold text-teal-600 uppercase tracking-wider">
              Mirrorify AI Learning Platform
            </span>
            <h1 className="text-3xl lg:text-4xl font-extrabold text-slate-800 dark:text-white tracking-tight">
              Welcome back, {student?.name || 'Student'}!
            </h1>
            <p className="text-slate-500 dark:text-slate-400 text-sm font-medium">
              {!hasMaterials
                ? 'Your learning dashboard is clean and ready. Upload your syllabus or slide deck to extract topics and build your custom study roadmap.'
                : `You have ${materials.length} document${materials.length > 1 ? 's' : ''} uploaded. ${hasRoadmap ? 'Your adaptive roadmap has been generated.' : 'Process your materials to generate your roadmap.'}`}
            </p>
          </div>

          <div className="pt-2 flex flex-wrap gap-3">
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => setCurrentView('upload')}
              className="flex items-center gap-3 px-6 py-3.5 rounded-2xl bg-gradient-to-r from-[#00d2c4] via-[#00b4d8] to-[#6366f1] text-white font-semibold text-sm shadow-[0_10px_25px_rgba(0,210,196,0.35)] hover:shadow-[0_14px_30px_rgba(0,210,196,0.45)] transition-all cursor-pointer"
            >
              <div className="p-1 rounded-lg bg-white/20">
                <Upload className="w-4 h-4 text-white" />
              </div>
              <span>Upload Study Material</span>
              <ArrowRight className="w-4 h-4" />
            </motion.button>

            {hasRoadmap && (
              <button
                onClick={() => setCurrentView('quiz')}
                className="flex items-center gap-2 px-5 py-3.5 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-sm font-bold hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors border border-slate-200 dark:border-slate-700 cursor-pointer"
              >
                <HelpCircle className="w-4 h-4 text-teal-500" />
                <span>Take Diagnostic Quiz</span>
              </button>
            )}
          </div>
        </div>

        {/* 3D Floating Mascot Visual */}
        <div className="relative mt-6 md:mt-0 z-10 flex items-center justify-center">
          <motion.div
            animate={{ 
              y: [0, -10, 0],
              rotate: [0, 1.5, 0, -1.5, 0]
            }}
            transition={{ 
              duration: 5, 
              repeat: Infinity, 
              ease: "easeInOut" 
            }}
            className="relative w-44 h-44 flex items-center justify-center"
          >
            <div className="w-36 h-36 rounded-3xl bg-gradient-to-tr from-cyan-400/30 via-indigo-400/30 to-purple-400/30 p-1 backdrop-blur-md shadow-2xl flex items-center justify-center">
              <div className="w-full h-full rounded-[22px] bg-gradient-to-b from-white/95 to-slate-50/95 dark:from-slate-900 dark:to-slate-950 flex flex-col items-center justify-center p-3 border border-white dark:border-slate-800 shadow-inner relative overflow-hidden">
                <div className="w-2.5 h-2.5 rounded-full bg-teal-400 absolute top-2.5 shadow-[0_0_10px_rgba(20,184,166,0.8)]" />
                <div className="w-20 h-11 rounded-2xl bg-[#0d1424] flex items-center justify-center gap-2.5 shadow-md border border-cyan-400/30">
                  <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 shadow-[0_0_8px_#22d3ee] animate-pulse" />
                  <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 shadow-[0_0_8px_#22d3ee] animate-pulse" />
                </div>
                <div className="mt-2 px-2.5 py-0.5 rounded-full bg-teal-50 dark:bg-teal-950/40 border border-teal-200/80 dark:border-teal-800 flex items-center gap-1 shadow-sm">
                  <Sparkles className="w-2.5 h-2.5 text-teal-600 dark:text-teal-400" />
                  <span className="text-[9px] font-bold text-teal-700 dark:text-teal-300">TaskLens AI</span>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </motion.div>

      {/* NEW: Interactive Exam Prep & Daily Study Planner Card */}
      <div className="rounded-3xl bg-white/90 dark:bg-[#12192b]/95 backdrop-blur-xl border border-white/80 dark:border-slate-700/60 shadow-[0_12px_40px_rgba(0,0,0,0.04)] p-6 lg:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <CalendarDays className="w-5 h-5 text-teal-500" />
              <h2 className="text-xl font-extrabold text-slate-800 dark:text-white">
                Exam Prep & Daily Study Planner
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Set your target exam date and daily study availability to automatically distribute topics across your calendar.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="px-3 py-1 rounded-full bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 text-xs font-bold border border-teal-200 dark:border-teal-800">
              {daysRemaining} Days Until Exam
            </span>
          </div>
        </div>

        {/* Form Inputs Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
          {/* Target Exam Date (6 cols) */}
          <div className="lg:col-span-6 space-y-2">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
              When is your exam?
            </label>
            <div className="flex items-center gap-3">
              <input
                type="date"
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
                className="px-4 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-400"
              />
              <div className="flex items-center gap-1.5 flex-wrap">
                {[
                  { label: '3 Days', days: 3 },
                  { label: '5 Days', days: 5 },
                  { label: '7 Days', days: 7 },
                  { label: '14 Days', days: 14 }
                ].map((item) => (
                  <button
                    key={item.days}
                    type="button"
                    onClick={() => handleSetRelativeDays(item.days)}
                    className="px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800/80 hover:bg-teal-50 dark:hover:bg-teal-950/40 text-[11px] font-semibold text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-teal-300 transition-colors cursor-pointer"
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Daily Study Commitment (4 cols) */}
          <div className="lg:col-span-4 space-y-2">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
              Daily Study Commitment
            </label>
            <div className="flex items-center gap-2 flex-wrap">
              {[
                { label: '30m', mins: 30 },
                { label: '45m', mins: 45 },
                { label: '60m (1 hr)', mins: 60 },
                { label: '90m', mins: 90 },
                { label: '120m (2 hrs)', mins: 120 }
              ].map((item) => (
                <button
                  key={item.mins}
                  type="button"
                  onClick={() => setDailyMinutes(item.mins)}
                  className={`px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    dailyMinutes === item.mins
                      ? 'bg-teal-500 text-white shadow-md shadow-teal-500/25 ring-2 ring-teal-400/40'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {/* Save & Recalculate Button (2 cols) */}
          <div className="lg:col-span-2">
            <motion.button
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              disabled={isUpdatingPlan}
              onClick={handleSavePlan}
              className="w-full py-2.5 rounded-2xl bg-gradient-to-r from-teal-500 via-cyan-500 to-teal-600 text-white font-bold text-xs shadow-md shadow-teal-500/25 flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {planSaved ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>Plan Saved!</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>{isUpdatingPlan ? 'Planning...' : 'Plan Schedule'}</span>
                </>
              )}
            </motion.button>
          </div>
        </div>

        {/* Day-by-Day Learning Schedule Breakdown */}
        {sessions.length > 0 && (
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300">
              <span>Day-by-Day Topic Schedule Allocation</span>
              <span className="text-[11px] text-teal-600 dark:text-teal-400 font-mono">
                {budget?.scheduled || 0}m scheduled of {budget?.capacity || 0}m capacity ({dailyMinutes}m/day)
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
              {sessions.map((session: any, idx: number) => {
                const dayDate = session.date;
                // Find all steps scheduled on this date
                const daySteps = steps.filter((s: any) => s.sessions && s.sessions.includes(dayDate));

                return (
                  <div 
                    key={dayDate} 
                    className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold text-slate-800 dark:text-white">
                        Day {idx + 1} • {dayDate}
                      </span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        session.planned > 0
                          ? 'bg-teal-100 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300'
                          : 'bg-slate-100 dark:bg-slate-700 text-slate-500'
                      }`}>
                        {session.planned}m / {dailyMinutes}m
                      </span>
                    </div>

                    <div className="space-y-1 text-xs">
                      {daySteps.length > 0 ? (
                        daySteps.map((st: any) => (
                          <div 
                            key={st.node_id} 
                            onClick={() => setCurrentView('roadmap')}
                            className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between cursor-pointer hover:border-teal-400 transition-colors"
                          >
                            <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 truncate max-w-[130px]" title={st.name}>
                              {st.name}
                            </span>
                            <span className="text-[10px] text-teal-600 dark:text-teal-400 font-mono font-bold">
                              {st.minutes}m
                            </span>
                          </div>
                        ))
                      ) : (
                        <p className="text-[11px] text-slate-400 italic py-1 text-center">
                          Buffer & Review Time
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* 3 Middle Cards: Learning Progress, Study Time Stats, Topics Mastered */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Card 1: Learning Progress */}
        <div className="bg-white/85 dark:bg-[#12192b]/95 backdrop-blur-xl rounded-3xl p-6 border border-white/80 dark:border-slate-700/60 shadow-[0_8px_30px_rgba(0,0,0,0.03)] space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-slate-800 dark:text-white text-sm">Learning Progress</h3>
            {hasRoadmap && (
              <span className="text-[11px] text-teal-600 dark:text-teal-400 font-semibold cursor-pointer hover:underline" onClick={() => setCurrentView('roadmap')}>
                View Roadmap
              </span>
            )}
          </div>

          {!hasRoadmap ? (
            <div className="py-8 text-center space-y-2">
              <div className="w-10 h-10 mx-auto rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400">
                <FileText className="w-5 h-5" />
              </div>
              <p className="text-xs text-slate-400 font-medium">
                No progress yet. Upload lecture slides to begin tracking your course.
              </p>
              <button 
                onClick={() => setCurrentView('upload')}
                className="text-xs font-bold text-teal-600 dark:text-teal-400 hover:underline pt-1 inline-block cursor-pointer"
              >
                + Upload Files
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {cards.slice(0, 3).map((c: any, idx: number) => {
                const pct = c.state === 'mastered' ? 100 : c.state === 'review' ? 65 : c.state === 'weak' ? 30 : 15;
                const colors = [
                  'from-teal-400 to-indigo-500',
                  'from-cyan-400 to-blue-500',
                  'from-purple-400 to-pink-500',
                ];

                return (
                  <div key={c.node_id || idx} className="space-y-1.5">
                    <div className="flex justify-between text-xs font-semibold">
                      <span className="text-slate-700 dark:text-slate-300 truncate max-w-[200px]">
                        {c.name}
                      </span>
                      <span className="text-slate-500 font-mono">{pct}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <motion.div 
                        initial={{ width: 0 }}
                        animate={{ width: `${pct}%` }}
                        transition={{ duration: 0.8 }}
                        className={`h-full rounded-full bg-gradient-to-r ${colors[idx % colors.length]}`} 
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Card 2: Study Time Stats */}
        <div className="bg-white/85 dark:bg-[#12192b]/95 backdrop-blur-xl rounded-3xl p-6 border border-white/80 dark:border-slate-700/60 shadow-[0_8px_30px_rgba(0,0,0,0.03)] space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-slate-800 dark:text-white text-sm">Study Time Stats</h3>
            <span className="text-[11px] text-slate-400">{dailyMinutes}m/day Target</span>
          </div>

          <div className="flex items-center gap-5 pt-1">
            <div className="relative w-24 h-24 flex items-center justify-center flex-shrink-0">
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
                  strokeDasharray={`${hasRoadmap ? '72' : '0'}, 100`}
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  stroke="currentColor"
                  fill="none"
                  d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center gap-1">
                <span className="w-1 h-4 bg-teal-400 rounded-full" />
                <span className="w-1 h-7 bg-cyan-500 rounded-full" />
                <span className="w-1 h-5 bg-indigo-500 rounded-full" />
              </div>
            </div>

            <div className="space-y-1">
              <p className="text-xs text-slate-400">Daily Pace:</p>
              <p className="text-xl font-bold text-slate-800 dark:text-white">
                {(dailyMinutes / 60).toFixed(1)} hrs/day
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 pt-0.5">
                Total planned: <span className="font-semibold text-slate-700 dark:text-slate-300">{hasRoadmap ? `${((budget?.scheduled || 0) / 60).toFixed(1)} hrs` : '0.0 hrs'}</span>
              </p>
            </div>
          </div>
        </div>

        {/* Card 3: Topics Mastered & Requiring Attention */}
        <div className="bg-white/85 dark:bg-[#12192b]/95 backdrop-blur-xl rounded-3xl p-6 border border-white/80 dark:border-slate-700/60 shadow-[0_8px_30px_rgba(0,0,0,0.03)] space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-slate-800 dark:text-white text-sm">Topics Mastered & Requiring Attention</h3>
          </div>

          {!hasRoadmap ? (
            <div className="py-8 text-center space-y-2">
              <p className="text-xs text-slate-400 font-medium">
                No diagnostic evaluation yet. Strengths and focus areas will appear as questions are answered.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 text-xs">
              {/* Mastered */}
              <div className="space-y-2">
                <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                  Mastered <CheckCircle2 className="w-3.5 h-3.5" />
                </span>
                {masteredTopics.length === 0 ? (
                  <p className="text-[10px] text-slate-400 italic">None yet</p>
                ) : (
                  masteredTopics.slice(0, 3).map((t: any) => (
                    <div key={t.node_id} className="p-2 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-900/50 text-emerald-800 dark:text-emerald-200 font-medium truncate">
                      {t.name}
                    </div>
                  ))
                )}
              </div>

              {/* Area improvement */}
              <div className="space-y-2">
                <span className="text-[11px] font-bold text-rose-600 dark:text-rose-400 flex items-center gap-1">
                  Focus Areas <AlertTriangle className="w-3.5 h-3.5" />
                </span>
                {weakTopics.length === 0 ? (
                  <p className="text-[10px] text-slate-400 italic">None flagged</p>
                ) : (
                  weakTopics.slice(0, 3).map((t: any) => (
                    <div key={t.node_id} className="p-2 rounded-xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-100 dark:border-rose-900/50 text-rose-800 dark:text-rose-200 font-medium truncate flex items-center gap-1">
                      <AlertTriangle className="w-3 h-3 text-rose-500 flex-shrink-0" />
                      <span className="truncate">{t.name}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};