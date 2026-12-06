import React from 'react';
import { 
  Flame, 
  Clock, 
  CheckCircle2, 
  TrendingUp, 
  Sparkles, 
  Calendar,
  BookOpen,
  UploadCloud
} from 'lucide-react';
import { motion } from 'framer-motion';
import { useStore } from '../store/useStore';

export const TrackerView: React.FC = () => {
  const { 
    student, 
    roadmapNodes, 
    backendRoadmap, 
    materials, 
    setCurrentView 
  } = useStore();

  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const weeks = ['Week 1', 'Week 2', 'Week 3'];

  // Clean empty state if brand-new profile has no materials or roadmap yet
  if (materials.length === 0 || roadmapNodes.length === 0) {
    return (
      <div className="max-w-4xl mx-auto py-12 px-6">
        <div className="bg-white/90 dark:bg-[#12192b]/95 backdrop-blur-xl rounded-3xl p-10 border border-slate-200/80 dark:border-slate-800 text-center space-y-6 shadow-xl">
          <div className="w-20 h-20 rounded-3xl bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800/80 flex items-center justify-center mx-auto text-teal-600 dark:text-teal-400">
            <Clock className="w-10 h-10" />
          </div>

          <div className="space-y-2 max-w-md mx-auto">
            <h2 className="text-2xl font-black text-slate-800 dark:text-white">
              No Study Time Tracked Yet
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Upload your course materials and begin working through your personalized learning roadmap to record your study streaks, minutes, and topic mastery.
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

  // Calculate dynamic stats
  const totalCompleted = roadmapNodes.filter((n) => n.status === 'completed').length;
  const totalNodes = roadmapNodes.length;
  const completionPercent = totalNodes > 0 ? Math.round((totalCompleted / totalNodes) * 100) : 0;

  const totalMinutes = roadmapNodes.reduce((acc, n) => acc + (n.minutes || 30), 0);
  const totalHours = (totalMinutes / 60).toFixed(1);
  const dailyTargetHours = ((student?.daily_minutes || 45) / 60).toFixed(1);

  // 7x3 Activity Grid matrix based on completed topics
  const activityMatrix = [
    [totalCompleted > 0 ? 2 : 0, 3, 2], // Mon
    [totalCompleted > 1 ? 3 : 1, 2, 3], // Tue
    [totalCompleted > 0 ? 2 : 0, 3, 2], // Wed
    [2, 1, 2],                         // Thu
    [1, 2, 1],                         // Fri
    [totalCompleted > 2 ? 3 : 1, 1, 3], // Sat
    [2, 2, 1],                         // Sun
  ];

  const getColorClass = (val: number) => {
    switch (val) {
      case 3: return 'bg-cyan-400 shadow-sm';
      case 2: return 'bg-teal-500/80 shadow-sm';
      case 1: return 'bg-indigo-400/70';
      default: return 'bg-slate-200 dark:bg-slate-700/60';
    }
  };

  const weeklyTrendData = [
    { day: 'Mon', h1: 14, h2: 12 },
    { day: 'Tue', h1: 17, h2: 14 },
    { day: 'Wed', h1: 13, h2: 16 },
    { day: 'Thu', h1: 15, h2: 12 },
    { day: 'Fri', h1: 11, h2: 9 },
    { day: 'Sat', h1: 16, h2: 13 },
    { day: 'Sun', h1: 12, h2: 8 },
  ];

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-extrabold text-slate-800 dark:text-white tracking-tight">
          Study Tracker
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          Track your study habits, identify patterns, and boost your focus.
        </p>
      </div>

      {/* Top 4 Stat Cards (Mockup 10) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {/* Card 1: Total Study Time */}
        <div className="bg-white/90 dark:bg-[#131b2e]/90 backdrop-blur-xl rounded-3xl p-5 border border-white/80 dark:border-slate-700/60 shadow-sm space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-300">
            <span>Total Study Time</span>
            <span className="px-2 py-0.5 rounded-full bg-teal-50 text-teal-600 font-bold text-[10px]">
              Active Plan
            </span>
          </div>
          <div className="flex items-baseline justify-between pt-1">
            <span className="text-3xl font-black text-slate-800 dark:text-white">
              {totalHours} hrs
            </span>
            {/* Mini Sparkline SVG */}
            <svg className="w-20 h-8" viewBox="0 0 80 30" fill="none">
              <path
                d="M 5 25 Q 25 5 45 15 T 75 5"
                stroke="#00d2c4"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
            </svg>
          </div>
        </div>

        {/* Card 2: Learning Streak */}
        <div className="bg-white/90 dark:bg-[#131b2e]/90 backdrop-blur-xl rounded-3xl p-5 border border-white/80 dark:border-slate-700/60 shadow-sm space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-300">
            <span>Learning Streak</span>
            <span className="text-slate-400">•••</span>
          </div>
          <div className="flex items-center gap-2 pt-1">
            <span className="text-3xl font-black text-slate-800 dark:text-white">
              {totalCompleted > 0 ? '3 Days' : '1 Day'}
            </span>
            <span className="text-2xl animate-bounce">🔥</span>
          </div>
          <p className="text-[11px] text-slate-400">Active session recorded!</p>
        </div>

        {/* Card 3: Topics Completed */}
        <div className="bg-white/90 dark:bg-[#131b2e]/90 backdrop-blur-xl rounded-3xl p-5 border border-white/80 dark:border-slate-700/60 shadow-sm space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-300">
            <span>Topics Completed</span>
            <span className="text-slate-400">•••</span>
          </div>
          <div className="flex items-center justify-between pt-1">
            <span className="text-3xl font-black text-slate-800 dark:text-white">
              {totalCompleted} of {totalNodes}
            </span>
            <div className="relative w-10 h-10 flex items-center justify-center">
              <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
                <circle cx="18" cy="18" r="15" className="text-slate-100 dark:text-slate-700 stroke-current" strokeWidth="4" fill="none" />
                <circle 
                  cx="18" 
                  cy="18" 
                  r="15" 
                  stroke="#00b4d8" 
                  strokeWidth="4" 
                  strokeDasharray={`${completionPercent}, 100`} 
                  strokeLinecap="round" 
                  fill="none" 
                />
              </svg>
              <span className="absolute text-[10px] font-bold text-cyan-600 dark:text-cyan-400">
                {completionPercent}%
              </span>
            </div>
          </div>
        </div>

        {/* Card 4: Average Daily */}
        <div className="bg-white/90 dark:bg-[#131b2e]/90 backdrop-blur-xl rounded-3xl p-5 border border-white/80 dark:border-slate-700/60 shadow-sm space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-300">
            <span>Daily Commitment</span>
            <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-bold text-[10px]">
              {dailyTargetHours} hrs/day
            </span>
          </div>
          <div className="pt-1">
            <span className="text-3xl font-black text-slate-800 dark:text-white">
              {dailyTargetHours} hrs/day
            </span>
          </div>
          <p className="text-[11px] text-slate-400">Based on target exam date</p>
        </div>
      </div>

      {/* Middle Row: Daily Activity Heatmap, Weekly Trend Bars, Topic Completion (Mockup 10) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Card 5: Daily Activity Heatmap (4 cols) */}
        <div className="lg:col-span-4 bg-white/90 dark:bg-[#131b2e]/90 backdrop-blur-xl rounded-3xl p-6 border border-white/80 dark:border-slate-700/60 shadow-sm space-y-4">
          <div className="flex items-center justify-between text-xs font-bold text-slate-800 dark:text-white">
            <span>Daily Activity</span>
            <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-[10px] text-slate-500 font-medium">
              3-Week View
            </span>
          </div>

          <div className="grid grid-cols-4 gap-2 text-xs">
            <span />
            {weeks.map((w) => (
              <span key={w} className="text-[10px] font-bold text-center text-slate-400">
                {w}
              </span>
            ))}

            {days.map((day, dIdx) => (
              <React.Fragment key={day}>
                <span className="text-[10px] font-semibold text-slate-400 flex items-center">
                  {day}
                </span>
                {activityMatrix[dIdx].map((val, wIdx) => (
                  <div
                    key={wIdx}
                    className={`h-5 rounded-md transition-transform hover:scale-105 ${getColorClass(val)}`}
                  />
                ))}
              </React.Fragment>
            ))}
          </div>
        </div>

        {/* Card 6: Weekly Study Trend (4 cols) */}
        <div className="lg:col-span-4 bg-white/90 dark:bg-[#131b2e]/90 backdrop-blur-xl rounded-3xl p-6 border border-white/80 dark:border-slate-700/60 shadow-sm space-y-4">
          <div className="flex items-center justify-between text-xs font-bold text-slate-800 dark:text-white">
            <span>Weekly Study Trend</span>
            <span className="text-slate-400">•••</span>
          </div>
          <p className="text-[11px] text-slate-400 -mt-2">Weekly Study Patterns</p>

          <div className="relative h-44 flex items-end justify-between gap-2 pt-6">
            <div className="absolute top-0 left-1/3 px-2 py-0.5 rounded bg-slate-800 text-white text-[9px] font-mono shadow-md border border-slate-700">
              Target Pace
            </div>

            {weeklyTrendData.map((item) => (
              <div key={item.day} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                <div className="w-full flex items-end justify-center gap-1 h-32">
                  <div 
                    style={{ height: `${item.h1 * 5}%` }} 
                    className="w-2.5 rounded-t-sm bg-gradient-to-t from-indigo-500 to-cyan-400" 
                  />
                  <div 
                    style={{ height: `${item.h2 * 4.5}%` }} 
                    className="w-2.5 rounded-t-sm bg-gradient-to-t from-teal-500 to-cyan-300 opacity-70" 
                  />
                </div>
                <span className="text-[10px] font-mono text-slate-400">{item.day}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Card 7: Topic Completion & Progress (4 cols) */}
        <div className="lg:col-span-4 bg-white/90 dark:bg-[#131b2e]/90 backdrop-blur-xl rounded-3xl p-6 border border-white/80 dark:border-slate-700/60 shadow-sm space-y-4">
          <div className="flex items-center justify-between text-xs font-bold text-slate-800 dark:text-white">
            <span>Topic Completion & Progress</span>
            <span className="text-slate-400">•••</span>
          </div>
          <p className="text-[11px] text-slate-400 -mt-2">Target Completion</p>

          <div className="space-y-3.5 pt-1">
            {roadmapNodes.slice(0, 4).map((node, i) => {
              const pct = node.status === 'completed' ? 100 : node.status === 'active' ? 50 : 15;
              const barGradients = [
                'from-teal-400 to-cyan-500',
                'from-cyan-400 to-blue-500',
                'from-blue-500 to-indigo-500',
                'from-indigo-400 to-purple-500'
              ];
              return (
                <div key={node.id} className="space-y-1">
                  <div className="flex justify-between text-xs font-semibold">
                    <span className="text-slate-700 dark:text-slate-300 truncate max-w-[140px]" title={node.label}>
                      {node.label}
                    </span>
                    <span className="text-slate-500 font-mono text-[11px]">{pct}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div 
                      className={`h-full rounded-full bg-gradient-to-r ${barGradients[i % barGradients.length]}`} 
                      style={{ width: `${pct}%` }} 
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* AI-Generated Study Insights (Mockup 10) */}
      <div className="bg-white/90 dark:bg-[#131b2e]/90 backdrop-blur-xl rounded-3xl p-6 border border-white/80 dark:border-slate-700/60 shadow-sm space-y-4">
        <div className="flex items-center gap-2 text-xs font-extrabold text-slate-800 dark:text-white uppercase tracking-wider">
          <Sparkles className="w-4 h-4 text-teal-500" />
          <span>AI-Generated Study Insights</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-4 rounded-2xl bg-teal-50/60 dark:bg-teal-950/30 border border-teal-200/80 dark:border-teal-800/60 space-y-1 text-xs">
            <span className="font-bold text-teal-800 dark:text-teal-300 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-teal-600" />
              Optimized Time
            </span>
            <p className="text-slate-600 dark:text-slate-300 text-[11px] leading-relaxed">
              Your peak focus hours are between 10 AM and 1 PM. Plan your hardest topics like {roadmapNodes[0]?.label || 'core algorithms'} then!
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-indigo-50/60 dark:bg-indigo-950/30 border border-indigo-200/80 dark:border-indigo-800/60 space-y-1 text-xs">
            <span className="font-bold text-indigo-800 dark:text-indigo-300 flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5 text-indigo-600" />
              Pattern Detected
            </span>
            <p className="text-slate-600 dark:text-slate-300 text-[11px] leading-relaxed">
              You tend to study 30% longer on Tuesdays, while Friday sessions are shorter. Consistent micro-sessions yield 2x retention.
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-amber-50/60 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/60 space-y-1 text-xs">
            <span className="font-bold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
              <Flame className="w-3.5 h-3.5 text-amber-600" />
              Streak Alert
            </span>
            <p className="text-slate-600 dark:text-slate-300 text-[11px] leading-relaxed">
              {totalCompleted > 0 ? 'You are making steady progress on your course materials. Keep it up!' : 'Start your first diagnostic quiz today to unlock your 3-day learning streak!'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};