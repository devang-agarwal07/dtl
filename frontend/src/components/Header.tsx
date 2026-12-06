import React, { useState } from 'react';
import { 
  Search, 
  Bell, 
  HelpCircle, 
  ExternalLink, 
  ChevronDown, 
  Sparkles, 
  Layers, 
  Check,
} from 'lucide-react';
import { useStore } from '../store/useStore';
import { ScreenView } from '../types';

const screenLabels: Record<ScreenView, { title: string; subtitle: string }> = {
  home: { title: 'Home', subtitle: 'Overview & daily focus' },
  upload: { title: 'Take the Shot', subtitle: 'Physics drag-and-drop document upload' },
  analysis: { title: 'Document Analysis in Progress', subtitle: 'Local AI extraction pipeline' },
  quiz: { title: 'Diagnostic Questions', subtitle: 'Adaptive assessment session' },
  feedback: { title: 'Question Feedback', subtitle: 'Detailed concept explanation' },
  'gap-analysis': { title: 'Knowledge Gap Analysis', subtitle: 'Mastery levels and weaknesses' },
  roadmap: { title: 'My Learning Roadmap', subtitle: 'Candy Crush gamified progression' },
  study: { title: 'Understanding Neural Networks', subtitle: 'AI-generated interactive study guide' },
  tracker: { title: 'Study Tracker', subtitle: 'Habits, heatmaps and analytics' },
  chat: { title: 'AI Study Companion', subtitle: 'Real-time assistant connected to local Llama' },
  library: { title: 'Study Library', subtitle: 'Course materials & categorized folders' },
  profile: { title: 'Student Profile', subtitle: 'Account details and learning progress' },
};

export const Header: React.FC = () => {
  const { currentView, setCurrentView, student } = useStore();
  const [showQuickSwitcher, setShowQuickSwitcher] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);

  const currentInfo = screenLabels[currentView as ScreenView] || screenLabels.home;

  return (
    <header className="h-16 px-6 bg-white/80 dark:bg-[#0d1424]/80 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800/80 flex items-center justify-between z-20 sticky top-0 transition-colors">
      {/* View Title & Breadcrumbs */}
      <div className="flex items-center gap-4">
        <div>
          <h2 className="text-base font-bold text-slate-800 dark:text-white flex items-center gap-2">
            {currentInfo.title}
          </h2>
          <p className="text-[11px] text-slate-400 font-medium hidden sm:block">
            {currentInfo.subtitle}
          </p>
        </div>

        {/* Quick View Switcher Pill (allows rapid navigation across all 12 mockup screens) */}
        <div className="relative">
          <button
            onClick={() => setShowQuickSwitcher(!showQuickSwitcher)}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 text-xs font-semibold border border-teal-200/60 dark:border-teal-800/40 hover:bg-teal-100/70 transition-all shadow-sm"
          >
            <Layers className="w-3.5 h-3.5 text-teal-500" />
            <span>Switch Screen</span>
            <ChevronDown className="w-3 h-3 ml-0.5 opacity-70" />
          </button>

          {showQuickSwitcher && (
            <div className="absolute left-0 mt-2 w-72 bg-white dark:bg-[#131b2e] rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700/80 p-2 z-50 animate-in fade-in zoom-in-95 duration-150">
              <div className="px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-slate-400 border-b border-slate-100 dark:border-slate-800">
                All 12 High-Fidelity UI Screens
              </div>
              <div className="max-h-80 overflow-y-auto py-1 space-y-0.5">
                {(Object.keys(screenLabels) as ScreenView[]).map((viewKey, idx) => (
                  <button
                    key={viewKey}
                    onClick={() => {
                      setCurrentView(viewKey);
                      setShowQuickSwitcher(false);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-left text-xs transition-colors ${
                      currentView === viewKey
                        ? 'bg-teal-500/10 text-teal-600 dark:text-teal-300 font-semibold'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <div className="truncate">
                      <span className="text-[10px] text-slate-400 mr-2 font-mono">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span>{screenLabels[viewKey].title}</span>
                    </div>
                    {currentView === viewKey && (
                      <Check className="w-3.5 h-3.5 text-teal-500 flex-shrink-0" />
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Center Search Bar */}
      <div className="hidden md:flex items-center flex-1 max-w-md mx-8">
        <div className="relative w-full">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search lessons, quizzes, citations, roadmaps..."
            className="w-full pl-9 pr-12 py-1.5 rounded-full bg-slate-100 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 text-xs text-slate-800 dark:text-slate-200 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-400/30 focus:border-teal-400 transition-all shadow-inner"
          />
          <kbd className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-mono text-slate-400 bg-white dark:bg-slate-700 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-600">
            ⌘K
          </kbd>
        </div>
      </div>

      {/* Right Header Actions */}
      <div className="flex items-center gap-3">
        {/* Notifications */}
        <div className="relative">
          <button 
            onClick={() => setShowNotifications(!showNotifications)}
            className="p-2 rounded-full text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 relative transition-colors"
          >
            <Bell className="w-4 h-4" />
            <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-white dark:ring-[#0d1424]" />
          </button>

          {showNotifications && (
            <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-[#131b2e] rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 p-3 z-50 text-xs animate-in fade-in zoom-in-95">
              <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100 dark:border-slate-800">
                <span className="font-semibold text-slate-800 dark:text-white">Notifications</span>
                <span className="text-[10px] text-teal-500 font-medium">Mark all read</span>
              </div>
              <div className="space-y-2">
                <div className="p-2 rounded-xl bg-teal-50/50 dark:bg-teal-950/20 border border-teal-100 dark:border-teal-900/30">
                  <p className="font-medium text-slate-800 dark:text-slate-200">Roadmap Updated!</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Control Flow node is unlocked and ready.</p>
                </div>
                <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/40">
                  <p className="font-medium text-slate-800 dark:text-slate-200">Local Llama 3.2:3b active</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Ready for instant document citations.</p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Link to the signed-in student's profile */}
        <button 
          onClick={() => setCurrentView('profile')}
          className="flex items-center gap-2 pl-2 pr-1 py-1 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800/60 transition-colors"
        >
          <span aria-hidden="true" className="w-7 h-7 rounded-full grid place-items-center bg-teal-600 text-white text-xs font-bold">
            {student?.name.charAt(0).toUpperCase()}
          </span>
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 max-w-36 truncate">
            {student?.name}
          </span>
        </button>
      </div>
    </header>
  );
};
