import React, { useState, useEffect } from 'react';
import { 
  ArrowLeft, 
  Sparkles, 
  Play, 
  ExternalLink, 
  Send, 
  BookOpen, 
  AlertCircle, 
  FileText, 
  Lightbulb,
  UploadCloud
} from 'lucide-react';
import { motion } from 'framer-motion';
import { useStore } from '../store/useStore';

export const StudyView: React.FC = () => {
  const { 
    setCurrentView, 
    roadmapNodes, 
    selectedRoadmapNode, 
    setSelectedRoadmapNode, 
    activeStudyGuide: loadedGuide,
    isLoadingGuide, 
    guideError,
    loadStudyGuide, 
    startQuizSession,
    materials 
  } = useStore();

  const [askAiInput, setAskAiInput] = useState('');

  const nodeId = selectedRoadmapNode?.id;
  const quizTaken = selectedRoadmapNode?.quizTaken;
  const activeStudyGuide = loadedGuide?.node_id === nodeId ? loadedGuide : null;

  useEffect(() => {
    if (nodeId) loadStudyGuide(nodeId);
  }, [nodeId, quizTaken, loadStudyGuide]);

  // Clean empty state if no topics/materials have been uploaded or processed yet
  if (roadmapNodes.length === 0) {
    return (
      <div className="max-w-4xl mx-auto py-12 px-6">
        <div className="bg-white/90 dark:bg-[#12192b]/95 backdrop-blur-xl rounded-3xl p-10 border border-slate-200/80 dark:border-slate-800 text-center space-y-6 shadow-xl">
          <div className="w-20 h-20 rounded-3xl bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800/80 flex items-center justify-center mx-auto text-teal-600 dark:text-teal-400">
            <BookOpen className="w-10 h-10" />
          </div>

          <div className="space-y-2 max-w-md mx-auto">
            <h2 className="text-2xl font-black text-slate-800 dark:text-white">
              No Study Guide Generated Yet
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Upload your course materials (PDF, PPTX) in "Take the Shot" to generate verified, slide-grounded study guides tailored to your syllabus.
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

  const currentTitle = activeStudyGuide?.name || selectedRoadmapNode?.label || 'Study Guide';
  const currentSkill = activeStudyGuide?.skill || selectedRoadmapNode?.topic || 'Course Material';

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Top Breadcrumb & Topic Selector Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setCurrentView('roadmap')}
            className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/80 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 transition-colors shadow-sm"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Roadmap</span>
          </button>

          {/* Subtopic Dropdown Selector */}
          <select
            value={selectedRoadmapNode?.id || (roadmapNodes[0]?.id ?? '')}
            onChange={(e) => {
              const node = roadmapNodes.find((n) => n.id === e.target.value);
              if (node) {
                setSelectedRoadmapNode(node);
              }
            }}
            className="px-3 py-1.5 rounded-xl bg-white/90 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-400 shadow-sm"
          >
            {roadmapNodes.map((n) => (
              <option key={n.id} value={n.id}>
                {n.label} ({n.topic})
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2 px-3.5 py-1 rounded-full bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 text-xs font-bold border border-teal-200 dark:border-teal-800">
          <Sparkles className="w-3.5 h-3.5 text-teal-500 animate-pulse" />
          <span>Mirrorify Grounded AI Guide</span>
        </div>
      </div>

      {/* Main Grid: Content (8 cols) + Study Resources (4 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Main Content Pane */}
        <div className="lg:col-span-8 bg-white/90 dark:bg-[#12192b]/95 backdrop-blur-xl rounded-3xl p-6 lg:p-8 border border-white/80 dark:border-slate-700/60 shadow-[0_15px_40px_rgba(0,0,0,0.04)] space-y-6 relative overflow-hidden">
          {/* Header Title with AI Tag & Study Monitor */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="text-[10px] font-bold text-teal-600 dark:text-teal-400 uppercase tracking-widest flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-teal-500" />
                AI Learning Guide • {currentSkill}
              </span>
              <h2 className="text-2xl lg:text-3xl font-extrabold text-slate-800 dark:text-white tracking-tight mt-1">
                {currentTitle}
              </h2>
            </div>

            {/* Floating Study Monitor Widget (Mockup 11) */}
            <div className="p-3.5 rounded-2xl bg-slate-900 text-white shadow-xl border border-slate-800 space-y-1.5 min-w-[190px]">
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-300">
                <span>Study Monitor</span>
                <span className="text-slate-500">•••</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400">Target Session:</span>
                <span className="font-mono font-bold text-cyan-400">
                  {quizTaken ? `${selectedRoadmapNode.minutes}m` : 'After quiz'}
                </span>
              </div>

              {/* Animated Heartbeat / Audio Frequency Wave */}
              <div className="h-6 flex items-center justify-between gap-1 px-1">
                {[12, 24, 8, 30, 16, 28, 10, 22, 14, 26, 18, 20].map((h, i) => (
                  <motion.div
                    key={i}
                    animate={{ height: [h, Math.max(4, (h * 1.5) % 26), h] }}
                    transition={{ duration: 1.4, repeat: Infinity, delay: i * 0.08 }}
                    className="w-1 bg-cyan-400 rounded-full"
                  />
                ))}
              </div>

              <div className="text-[10px] text-teal-400 font-semibold flex items-center gap-1 pt-0.5">
                <span className="w-1.5 h-1.5 rounded-full bg-teal-400 animate-pulse" />
                <span>{activeStudyGuide?.status === 'ok' ? 'Sources cited' : isLoadingGuide ? 'Preparing guide' : 'Guide unavailable'}</span>
              </div>
            </div>
          </div>

          {nodeId && !quizTaken && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 px-4 py-2 text-sm">
              <p>Your study-time estimate will appear after the topic quiz.</p>
              <button type="button" className="font-semibold text-teal-700 underline" onClick={() => startQuizSession(nodeId)}>
                Start or Resume Topic Quiz
              </button>
            </div>
          )}

          {isLoadingGuide ? (
            <div className="py-16 text-center space-y-3">
              <div className="w-10 h-10 border-4 border-teal-500/30 border-t-teal-500 rounded-full animate-spin mx-auto" />
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                Generating slide-grounded explanation and citations...
              </p>
            </div>
          ) : (
            <>
              {/* Concept Introduction */}
              <div className="space-y-2">
                <h3 className="text-sm font-bold text-slate-800 dark:text-white flex items-center gap-2">
                  <span>Concept Introduction</span>
                  <span className="text-xs">📚 📐 ⚛️</span>
                </h3>
                {activeStudyGuide?.explanation ? (
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">{activeStudyGuide.explanation}</p>
                ) : (
                  <p className="text-sm text-slate-600 dark:text-slate-300">
                    {guideError || activeStudyGuide?.missing || activeStudyGuide?.message || 'Preparing your guide…'}
                  </p>
                )}
                {nodeId && (guideError || activeStudyGuide?.status === 'ai_unavailable' || activeStudyGuide?.status === 'ai_invalid' || activeStudyGuide?.status === 'unverified') && (
                  <button className="text-sm underline" onClick={() => loadStudyGuide(nodeId)}>Retry guide</button>
                )}
              </div>

              {/* Grounded Slide Citations */}
              {activeStudyGuide?.sources && activeStudyGuide.sources.length > 0 && (
                <div className="p-4 rounded-2xl bg-teal-50/60 dark:bg-teal-950/30 border border-teal-200/80 dark:border-teal-800/60 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-bold text-teal-800 dark:text-teal-200">
                    <FileText className="w-4 h-4 text-teal-600" />
                    <span>Citations from Your Uploaded Notes & Slides</span>
                  </div>
                  <div className="space-y-2">
                    {activeStudyGuide.sources.map((src, i) => (
                      <div 
                        key={i} 
                        className="p-3 rounded-xl bg-white/90 dark:bg-slate-900/80 border border-teal-100 dark:border-teal-900 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between text-[11px] font-bold text-teal-700 dark:text-teal-300">
                          <span>{src.file} ({src.ref})</span>
                          <span className="px-2 py-0.5 rounded-full bg-teal-100 dark:bg-teal-900/60 text-[10px]">
                            {src.loc_type || 'slide'} {src.loc_start}{src.loc_end && src.loc_end !== src.loc_start ? `-${src.loc_end}` : ''}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-600 dark:text-slate-300 italic line-clamp-3">
                          "{src.snippet}"
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Common Pitfall / Struggle Alert */}
              {activeStudyGuide?.struggle && (
                <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs space-y-1">
                  <div className="flex items-center gap-2 font-bold text-amber-800 dark:text-amber-300">
                    <AlertCircle className="w-4 h-4 text-amber-600" />
                    <span>Common Misconceptions & Tricky Points</span>
                  </div>
                  <p className="text-amber-700 dark:text-amber-200/90 leading-relaxed">
                    {activeStudyGuide.struggle}
                  </p>
                </div>
              )}

              {/* Concrete Example or Code Viewer */}
              {activeStudyGuide?.example && (
                <div className="space-y-2">
                  <h3 className="text-sm font-bold text-slate-800 dark:text-white flex items-center gap-2">
                    <Lightbulb className="w-4 h-4 text-amber-500" />
                    <span>Practical Example / Formula</span>
                  </h3>
                  <div className="p-4 rounded-2xl bg-slate-900 text-slate-200 font-mono text-xs overflow-x-auto border border-slate-800 shadow-inner">
                    <pre className="whitespace-pre-wrap">{activeStudyGuide.example.text}</pre>
                    <p className="pt-2 text-slate-400">{activeStudyGuide.example.source.ref}</p>
                  </div>
                </div>
              )}

              {quizTaken && Boolean(selectedRoadmapNode?.parts?.length) && <div className="space-y-3">
                <h3 className="text-sm font-bold text-slate-800 dark:text-white">
                  Study plan
                </h3>

                <div className="space-y-3 text-xs">
                  {selectedRoadmapNode?.parts?.map((part, index) => {
                    const colors = [
                      'bg-teal-500',
                      'bg-cyan-500',
                      'bg-purple-500',
                      'bg-emerald-500'
                    ];
                    return (
                      <div 
                        key={index} 
                        className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80 flex items-start gap-3"
                      >
                        <span className={`w-6 h-6 rounded-full ${colors[index % colors.length]} text-white font-bold flex items-center justify-center flex-shrink-0 text-xs shadow-sm`}>
                          {index + 1}
                        </span>
                        <div className="flex-1">
                          <p className="font-bold text-slate-800 dark:text-white">{part.label}</p>
                          <p className="text-slate-500 dark:text-slate-400 text-[11px] mt-0.5">
                            Estimated duration: {part.minutes} minutes • Mastery goal for {currentSkill}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>}
            </>
          )}
        </div>

        {/* Right Pane: Study Resources */}
        <div className="lg:col-span-4 space-y-6">
          <div className="bg-white/90 dark:bg-[#12192b]/95 backdrop-blur-xl rounded-3xl p-6 border border-white/80 dark:border-slate-700/60 shadow-[0_15px_40px_rgba(0,0,0,0.04)] space-y-5">
            <h3 className="font-bold text-sm text-slate-800 dark:text-white flex items-center justify-between">
              <span>Study Resources</span>
              <span className="text-[10px] text-teal-600 dark:text-teal-400 font-semibold uppercase">
                {activeStudyGuide?.resources?.length || 0} Links
              </span>
            </h3>

            {/* Video Lecture / Vetted Resources */}
            <div className="space-y-3">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Curated Videos & References
              </span>

              {activeStudyGuide?.resources && activeStudyGuide.resources.length > 0 ? (
                activeStudyGuide.resources.map((res, i) => (
                  <a
                    key={i}
                    href={res.url}
                    target="_blank"
                    rel="noreferrer"
                    className="group block rounded-2xl bg-slate-900 text-white p-3 space-y-2 border border-slate-800 hover:border-teal-400 transition-all shadow-md"
                  >
                    <div className="h-20 rounded-xl bg-gradient-to-tr from-cyan-950 via-slate-900 to-indigo-950 flex items-center justify-center relative overflow-hidden">
                      <div className="w-8 h-8 rounded-full bg-white/20 backdrop-blur-md flex items-center justify-center group-hover:scale-110 transition-transform">
                        <Play className="w-4 h-4 fill-white stroke-none ml-0.5" />
                      </div>
                    </div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold leading-tight group-hover:text-cyan-300 transition-colors">
                          {res.title}
                        </p>
                        {res.desc && (
                          <p className="text-[10px] text-slate-400 line-clamp-1 mt-0.5">
                            {res.desc}
                          </p>
                        )}
                      </div>
                      <ExternalLink className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                    </div>
                  </a>
                ))
              ) : (
                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs text-slate-500">
                  Self-contained in student uploads.
                </div>
              )}
            </div>

            {/* Uploaded Materials Reference */}
            <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Course Source Files
              </span>
              <div className="space-y-1.5">
                {materials.map((mat) => (
                  <div 
                    key={mat.id}
                    className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-center justify-between text-xs"
                  >
                    <div className="flex items-center gap-2 truncate">
                      <span className="text-rose-500 font-bold uppercase text-[10px]">{mat.kind}</span>
                      <span className="font-semibold text-slate-800 dark:text-white truncate">{mat.filename}</span>
                    </div>
                    <span className="text-[10px] text-slate-400 flex-shrink-0">
                      {mat.passages} {mat.unit}s
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Ask AI Mini Widget */}
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-slate-800 dark:text-white">
                <span className="flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-teal-500" />
                  Ask AI About {currentTitle}
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Ask doubts grounded in your uploaded slides
              </p>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="text"
                  value={askAiInput}
                  onChange={(e) => setAskAiInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      setCurrentView('chat');
                    }
                  }}
                  placeholder="Ask your doubt here..."
                  className="flex-1 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-teal-400"
                />
                <button 
                  onClick={() => setCurrentView('chat')}
                  className="p-2 rounded-xl bg-gradient-to-r from-teal-500 to-cyan-500 text-white shadow-sm hover:opacity-90"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
