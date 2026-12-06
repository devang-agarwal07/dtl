import React, { useState } from 'react';
import { 
  Folder, 
  FileText, 
  Plus, 
  Search, 
  Star, 
  MoreVertical, 
  Clock, 
  CheckCircle2, 
  Loader2,
  Sparkles
} from 'lucide-react';
import { motion } from 'framer-motion';
import { useStore } from '../store/useStore';

export const LibraryView: React.FC = () => {
  const { setCurrentView } = useStore();
  const [activeFilter, setActiveFilter] = useState('All Materials');

  const filters = ['All Materials', 'Completed', 'Processing', 'Starred', 'Uncategorized'];

  const folders = [
    { title: 'Computer Science', count: '12 docs', color: 'from-amber-500 to-yellow-600', iconColor: 'text-amber-400' },
    { title: 'Data Science', count: '8 docs', color: 'from-indigo-600 to-purple-600', iconColor: 'text-purple-400' },
    { title: 'Linear Algebra', count: '5 docs', color: 'from-amber-600 to-orange-600', iconColor: 'text-orange-400' },
    { title: 'User Experience', count: '4 docs', color: 'from-cyan-600 to-teal-600', iconColor: 'text-teal-400' },
  ];

  const materials = [
    {
      title: 'Deep Learning Basics.pdf',
      size: '4.2 MB',
      date: '07/05, 2026',
      status: 'Processed',
      badgeColor: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
      tag: 'Ready',
      icon: '2D',
      iconBg: 'bg-teal-500/30',
    },
    {
      title: 'Python 101.pdf',
      size: '12.8 MB',
      date: '07/05, 2026',
      status: 'Processing (65%)',
      badgeColor: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
      tag: 'Progress',
      icon: 'PY',
      iconBg: 'bg-amber-500/30',
    },
    {
      title: 'Interactive Design.pdf',
      size: '12.8 MB',
      date: '07/05, 2026',
      status: 'Ready',
      badgeColor: 'bg-blue-500/20 text-blue-300 border-blue-500/40',
      tag: 'Draft',
      icon: 'UI',
      iconBg: 'bg-blue-500/30',
    },
    {
      title: 'Stats_Module_3.pdf',
      size: '12.8 MB',
      date: '07/05, 2026',
      status: 'Ready',
      badgeColor: 'bg-blue-500/20 text-blue-300 border-blue-500/40',
      tag: 'Draft',
      icon: 'ST',
      iconBg: 'bg-indigo-500/30',
    },
  ];

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Top Header & Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-white tracking-tight">
            Study Library
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Browse uploaded course syllabus, slide decks, and lecture notes
          </p>
        </div>

        <button
          onClick={() => setCurrentView('upload')}
          className="flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-gradient-to-r from-purple-500 via-indigo-500 to-cyan-500 text-white font-bold text-xs shadow-lg shadow-indigo-500/30 hover:scale-105 transition-all"
        >
          <Plus className="w-4 h-4" />
          <span>Add Document</span>
        </button>
      </div>

      {/* Filter Pills */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
        {filters.map((filter) => (
          <button
            key={filter}
            onClick={() => setActiveFilter(filter)}
            className={`px-4 py-1.5 rounded-full font-medium transition-all ${
              activeFilter === filter
                ? 'bg-slate-800 text-cyan-300 border border-cyan-500/50 shadow-md'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
            }`}
          >
            {filter}
          </button>
        ))}
      </div>

      {/* Categorized Folders Grid */}
      <div className="space-y-3">
        <h3 className="text-sm font-bold text-white uppercase tracking-wider">
          Categorized Folders
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {folders.map((f) => (
            <div
              key={f.title}
              className="p-5 rounded-3xl bg-slate-900/80 backdrop-blur-xl border border-slate-800 hover:border-slate-700 transition-all hover:scale-[1.02] cursor-pointer group shadow-lg"
            >
              <div className="flex items-center justify-between mb-4">
                <div className={`w-12 h-12 rounded-2xl bg-gradient-to-tr ${f.color} flex items-center justify-center shadow-md`}>
                  <Folder className="w-6 h-6 text-white" />
                </div>
                <MoreVertical className="w-4 h-4 text-slate-500 group-hover:text-slate-300" />
              </div>
              <h4 className="font-bold text-sm text-white group-hover:text-cyan-300 transition-colors">
                {f.title}
              </h4>
              <p className="text-[11px] text-slate-400 mt-0.5">{f.count}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Uploaded Materials Grid */}
      <div className="space-y-3 pt-4">
        <h3 className="text-sm font-bold text-white uppercase tracking-wider">
          Uploaded Materials
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {materials.map((mat) => (
            <div
              key={mat.title}
              className="p-5 rounded-3xl bg-slate-900/80 backdrop-blur-xl border border-slate-800 hover:border-cyan-500/40 transition-all space-y-4 shadow-lg group relative overflow-hidden"
            >
              <div className="flex items-center justify-between">
                <div className={`w-12 h-12 rounded-2xl ${mat.iconBg} flex items-center justify-center font-black text-cyan-300 text-sm shadow-inner`}>
                  {mat.icon}
                </div>
                <button className="text-slate-500 hover:text-amber-400 transition-colors">
                  <Star className="w-4 h-4" />
                </button>
              </div>

              <div>
                <h4 className="font-bold text-xs text-white truncate group-hover:text-cyan-300 transition-colors">
                  {mat.title}
                </h4>
                <div className="flex items-center gap-2 text-[10px] text-slate-400 mt-1">
                  <span>Size: {mat.size}</span>
                  <span>•</span>
                  <span>{mat.date}</span>
                </div>
              </div>

              {/* Status Badges */}
              <div className="flex items-center justify-between pt-2 border-t border-slate-800 text-[10px]">
                <span className={`px-2.5 py-1 rounded-full border font-bold ${mat.badgeColor}`}>
                  {mat.status}
                </span>
                <span className="text-slate-500 hover:text-slate-300 cursor-pointer">
                  •••
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
