import React from 'react';
import { Home, Upload, BarChart3, Map, BookOpen, HelpCircle, BrainCircuit, FileSearch } from 'lucide-react';
import { useStore } from '../store/useStore';
import { ScreenView } from '../types';

interface NavItem {
  id: ScreenView;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
}

const navItems: NavItem[] = [
  { id: 'home', label: 'Dashboard', icon: Home },
  { id: 'upload', label: 'Take the Shot', icon: Upload, badge: 'Multi' },
  { id: 'analysis', label: 'Processing', icon: FileSearch, badge: 'AI' },
  { id: 'roadmap', label: 'Roadmap', icon: Map, badge: 'Path' },
  { id: 'study', label: 'Study Guide', icon: BookOpen },
  { id: 'quiz', label: 'Questions', icon: HelpCircle },
  { id: 'gap-analysis', label: 'Gap Analysis', icon: BrainCircuit },
  { id: 'tracker', label: 'Study Tracker', icon: BarChart3 },
];

export const Sidebar: React.FC = () => {
  const { currentView, setCurrentView, student } = useStore();

  return (
    <aside className="w-64 flex-shrink-0 bg-[#0d1322] text-slate-300 flex flex-col border-r border-slate-800/80 shadow-2xl z-30 select-none">
      {/* Brand Header */}
      <div className="p-5 flex items-center justify-between border-b border-slate-800/60">
        <div 
          onClick={() => setCurrentView('home')}
          className="flex items-center gap-3 cursor-pointer group"
        >
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#00d2c4] via-[#00b4d8] to-[#8b5cf6] p-[2px] shadow-lg shadow-teal-500/20 group-hover:scale-105 transition-transform duration-200">
            <div className="w-full h-full bg-[#0d1322] rounded-[10px] flex items-center justify-center">
              <span className="text-transparent bg-clip-text bg-gradient-to-tr from-[#00d2c4] to-[#8b5cf6] font-black text-xl tracking-tighter">
                M
              </span>
            </div>
          </div>
          <div>
            <h1 className="font-bold text-lg text-white tracking-tight flex items-center gap-1.5">
              Mirrorify
              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-teal-500/10 text-teal-400 font-semibold border border-teal-500/20">
                AI
              </span>
            </h1>
            <p className="text-[11px] text-slate-400 font-medium">Adaptive Learning</p>
          </div>
        </div>
      </div>

      <button type="button" onClick={() => setCurrentView('profile')}
        className="mx-3 my-3 p-2.5 rounded-xl bg-slate-800/60 hover:bg-slate-800 border border-slate-700/60 flex items-center gap-3 text-left">
        <span aria-hidden="true" className="w-9 h-9 shrink-0 rounded-full bg-gradient-to-tr from-cyan-400 to-indigo-500 flex items-center justify-center font-bold text-white">
          {student?.name.charAt(0).toUpperCase()}
        </span>
        <span className="min-w-0">
          <span className="block text-xs font-semibold text-white truncate">{student?.name}</span>
          <span className="block text-[10px] text-teal-400 truncate">Year {student?.academic_year} · {student?.user_id}</span>
        </span>
      </button>

      {/* Navigation List */}
      <div className="flex-1 overflow-y-auto px-3 py-2 space-y-1">
        <div className="text-[10px] font-bold text-slate-400 tracking-wider uppercase px-3 py-1">
          Learning Journey
        </div>
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentView === item.id;

          return (
            <button
              key={item.id}
              onClick={() => setCurrentView(item.id)}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-medium transition-all duration-150 group relative ${
                isActive
                  ? 'bg-gradient-to-r from-teal-500/20 via-cyan-500/15 to-transparent text-teal-300 font-semibold border-l-[3px] border-teal-400 shadow-[inset_0_1px_12px_rgba(20,184,166,0.15)]'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
              }`}
            >
              <div className="flex items-center gap-3">
                <Icon className={`w-4 h-4 transition-colors ${
                  isActive ? 'text-teal-400' : 'text-slate-400 group-hover:text-slate-200'
                }`} />
                <span>{item.label}</span>
              </div>
              {item.badge && (
                <span className={`text-[10px] px-1.5 py-0.5 rounded font-semibold ${
                  isActive
                    ? 'bg-teal-400/20 text-teal-300 border border-teal-400/30'
                    : 'bg-slate-800 text-slate-400 group-hover:bg-slate-700'
                }`}>
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Footer Profile & Settings */}
      <div className="p-3 border-t border-slate-800/80 space-y-1 bg-[#0b101c]">
        <div className="pt-2 px-3 pb-1 flex items-center justify-between text-[11px] text-slate-400">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            Llama 3.2:3b Local
          </span>
          <span className="text-teal-400 font-mono text-[10px]">Connected</span>
        </div>
      </div>
    </aside>
  );
};
