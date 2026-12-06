import React, { useState } from 'react';
import { 
  Paperclip, 
  Mic, 
  Send, 
  Sparkles, 
  FileText, 
  Check, 
  Plus, 
  Share2, 
  Bot, 
  User,
  ArrowRight,
  BrainCircuit,
  Loader2
} from 'lucide-react';
import { motion } from 'framer-motion';
import { useStore } from '../store/useStore';

export const ChatView: React.FC = () => {
  const { 
    chatMessages, 
    contextFiles, 
    toggleContextFile, 
    sendChatMessage, 
    isAiGenerating 
  } = useStore();

  const [inputVal, setInputVal] = useState('');

  const handleSend = () => {
    if (!inputVal.trim() || isAiGenerating) return;
    const txt = inputVal;
    setInputVal('');
    sendChatMessage(txt);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handlePromptClick = (prompt: string) => {
    sendChatMessage(prompt);
  };

  return (
    <div className="max-w-7xl mx-auto h-[calc(100vh-8.5rem)] flex flex-col lg:flex-row gap-6">
      {/* Main Chat Thread Pane (8 cols) */}
      <div className="flex-1 bg-white/90 dark:bg-[#12192b]/95 backdrop-blur-xl rounded-3xl p-6 border border-white/80 dark:border-slate-700/60 shadow-[0_15px_40px_rgba(0,0,0,0.04)] flex flex-col justify-between overflow-hidden">
        {/* Chat Status Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h2 className="text-xl font-extrabold text-slate-800 dark:text-white">
              AI Study Companion
            </h2>
            <div className="flex items-center gap-2 mt-1">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                Local AI Model - Active & Offline
              </span>
            </div>
          </div>

          <div className="px-3 py-1 rounded-full bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 text-xs font-bold border border-teal-200 dark:border-teal-800">
            Llama 3.2:3b
          </div>
        </div>

        {/* Messages Stream */}
        <div className="flex-1 overflow-y-auto py-6 space-y-6 pr-2">
          {chatMessages.map((msg: any) => {
            const isBot = msg.sender === 'ai';

            return (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className={`flex items-start gap-3.5 ${isBot ? 'justify-start' : 'justify-end'}`}
              >
                {/* Bot Avatar */}
                {isBot && (
                  <div className="w-9 h-9 rounded-2xl bg-gradient-to-tr from-cyan-400 to-teal-500 p-[2px] shadow-md flex-shrink-0">
                    <div className="w-full h-full rounded-[14px] bg-[#0d1424] flex items-center justify-center text-cyan-400">
                      <Bot className="w-5 h-5" />
                    </div>
                  </div>
                )}

                {/* Message Bubble Container */}
                <div className={`max-w-xl space-y-2 ${isBot ? 'items-start' : 'items-end flex flex-col'}`}>
                  <div className={`p-4 rounded-3xl text-xs leading-relaxed shadow-sm ${
                    isBot
                      ? 'bg-white dark:bg-slate-800/90 text-slate-800 dark:text-slate-100 border border-slate-200/80 dark:border-slate-700 rounded-tl-sm'
                      : 'bg-gradient-to-r from-teal-500 via-cyan-600 to-indigo-600 text-white rounded-tr-sm shadow-md'
                  }`}>
                    <p>{msg.text}</p>

                    {/* Embedded Diagram visual (if present) */}
                    {msg.diagram && (
                      <div className="mt-3 p-3 rounded-2xl bg-slate-900 text-white border border-slate-700/80 space-y-2">
                        <div className="flex items-center justify-between text-[10px] text-cyan-400 font-bold uppercase">
                          <span>Backpropagation Flow</span>
                          <span>Gradient ∇L</span>
                        </div>
                        <div className="h-20 flex items-center justify-around">
                          <div className="flex flex-col items-center">
                            <span className="w-6 h-6 rounded-full bg-teal-400 text-slate-900 font-bold text-[9px] flex items-center justify-center">In</span>
                          </div>
                          <span className="text-cyan-400">⟵ ⟵</span>
                          <div className="flex flex-col items-center">
                            <span className="w-6 h-6 rounded-full bg-cyan-400 text-slate-900 font-bold text-[9px] flex items-center justify-center">Hid</span>
                          </div>
                          <span className="text-purple-400">⟵ ⟵</span>
                          <div className="flex flex-col items-center">
                            <span className="w-6 h-6 rounded-full bg-purple-400 text-slate-900 font-bold text-[9px] flex items-center justify-center">Out</span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Reference Snippet Attachment (if user sent snippet) */}
                  {msg.snippet && (
                    <div className="p-3 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-sm flex items-center gap-3 text-xs max-w-sm">
                      <div className="w-9 h-10 rounded-xl bg-cyan-50 dark:bg-cyan-950/40 text-cyan-600 flex items-center justify-center flex-shrink-0">
                        <FileText className="w-5 h-5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-bold text-slate-800 dark:text-white truncate">
                          {msg.snippet.filename}
                        </p>
                        <p className="text-[10px] text-slate-400">
                          {msg.snippet.title} • Uploaded Reference
                        </p>
                      </div>
                    </div>
                  )}

                  <span className="text-[10px] text-slate-400 px-2 font-mono">
                    {msg.timestamp}
                  </span>
                </div>

                {/* User Avatar */}
                {!isBot && (
                  <img
                    src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80"
                    alt="User"
                    className="w-8 h-8 rounded-full object-cover ring-2 ring-teal-400 flex-shrink-0"
                  />
                )}
              </motion.div>
            );
          })}

          {/* AI Generating Indicator */}
          {isAiGenerating && (
            <div className="flex items-center gap-2 text-xs text-teal-600 dark:text-teal-400 pl-12 font-medium">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Llama 3.2 is analyzing your passage context...</span>
            </div>
          )}
        </div>

        {/* Bottom Chat Input Bar Pill */}
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
          <div className="relative rounded-full bg-slate-100 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80 p-1.5 flex items-center gap-2 shadow-inner">
            <button className="p-2 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors">
              <Paperclip className="w-4 h-4" />
            </button>

            <input
              type="text"
              value={inputVal}
              onChange={(e) => setInputVal(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask your study doubt here..."
              className="flex-1 bg-transparent text-xs text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none px-2"
            />

            <button className="p-2 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors">
              <FileText className="w-4 h-4" />
            </button>

            <button className="p-2 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors">
              <Mic className="w-4 h-4" />
            </button>

            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={handleSend}
              disabled={isAiGenerating}
              className="px-5 py-2 rounded-full bg-gradient-to-r from-teal-400 via-cyan-500 to-purple-600 text-white font-bold text-xs shadow-md flex items-center gap-1.5 disabled:opacity-50"
            >
              <span>Send</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </motion.button>
          </div>
        </div>
      </div>

      {/* Right Sidebar: Context & Files + Suggested Prompts (4 cols) */}
      <div className="w-full lg:w-72 space-y-6">
        {/* Context & Files Card */}
        <div className="bg-white/90 dark:bg-[#12192b]/95 backdrop-blur-xl rounded-3xl p-5 border border-white/80 dark:border-slate-700/60 shadow-sm space-y-4">
          <h3 className="font-bold text-xs text-slate-800 dark:text-white uppercase tracking-wider">
            Context & Files
          </h3>

          <div className="space-y-2">
            {contextFiles.map((file: any) => (
              <div
                key={file.name}
                onClick={() => toggleContextFile(file.name)}
                className="p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 flex items-center justify-between cursor-pointer hover:border-teal-400 transition-colors text-xs"
              >
                <div className="truncate pr-2">
                  <p className="font-semibold text-slate-800 dark:text-white truncate">
                    {file.name}
                  </p>
                  <p className="text-[10px] text-slate-400">Uploaded</p>
                </div>

                <div className={`w-5 h-5 rounded-full flex items-center justify-center transition-colors ${
                  file.checked 
                    ? 'bg-teal-500 text-white shadow-sm' 
                    : 'border-2 border-slate-300 dark:border-slate-600'
                }`}>
                  {file.checked && <Check className="w-3 h-3 stroke-[3]" />}
                </div>
              </div>
            ))}

            <button className="w-full py-2 rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:border-teal-400 hover:text-teal-500 transition-colors flex items-center justify-center gap-1.5">
              <Plus className="w-3.5 h-3.5" />
              <span>Add a Files</span>
            </button>
          </div>
        </div>

        {/* Suggested Prompts Card */}
        <div className="bg-white/90 dark:bg-[#12192b]/95 backdrop-blur-xl rounded-3xl p-5 border border-white/80 dark:border-slate-700/60 shadow-sm space-y-3">
          <h3 className="font-bold text-xs text-slate-800 dark:text-white uppercase tracking-wider">
            Suggested Prompts
          </h3>

          <div className="space-y-2">
            {[
              'Explain Gradient Descent',
              'Show me a quiz',
              'Summarize key formulas',
              'Break down backpropagation',
            ].map((promptText) => (
              <button
                key={promptText}
                onClick={() => handlePromptClick(promptText)}
                className="w-full text-left p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-teal-400 hover:bg-teal-50/50 dark:hover:bg-teal-950/20 transition-all shadow-sm"
              >
                {promptText}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
