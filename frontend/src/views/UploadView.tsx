import React, { useState, useRef } from 'react';
import { 
  FolderOpen, 
  Upload, 
  FileText, 
  CheckCircle2, 
  Sparkles, 
  ArrowRight,
  X,
  FileCheck,
  Plus
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import confetti from 'canvas-confetti';
import { useStore } from '../store/useStore';

export const UploadView: React.FC = () => {
  const { 
    uploadMultipleFiles, 
    materials, 
    isUploading, 
    uploadProgress, 
    uploadStatusText 
  } = useStore();

  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isShooting, setIsShooting] = useState(false);
  const [swishActive, setSwishActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFilesAdded = (files: FileList | File[]) => {
    const fileArray = Array.from(files);
    setSelectedFiles((prev) => [...prev, ...fileArray]);
  };

  const removeFile = (index: number) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const triggerBasketballShot = async () => {
    if (isShooting || isUploading) return;

    let filesToUpload = selectedFiles;

    // If no files selected manually, fetch and load the real sample file from backend
    if (filesToUpload.length === 0) {
      try {
        const resp = await fetch('/samples/queues_wraparound_modulo.pdf');
        const blob = await resp.blob();
        const sampleFile = new File([blob], 'queues_wraparound_modulo.pdf', { type: 'application/pdf' });
        filesToUpload = [sampleFile];
        setSelectedFiles([sampleFile]);
      } catch {
        const fallbackBlob = new Blob(['Queues, Wraparound and Modulo Operator principles in Data Structures.'], { type: 'application/pdf' });
        filesToUpload = [new File([fallbackBlob], 'queues_wraparound_modulo.pdf', { type: 'application/pdf' })];
      }
    }

    setIsShooting(true);
    setSwishActive(false);

    // Timeline: 1100ms ball arc -> 1200ms swish & confetti -> uploadMultipleFiles
    setTimeout(() => {
      setSwishActive(true);
      confetti({
        particleCount: 90,
        spread: 65,
        origin: { x: 0.35, y: 0.4 },
        colors: ['#00d2c4', '#ff6b00', '#6366f1', '#10b981'],
      });
    }, 1100);

    // Call multi-file upload
    setTimeout(async () => {
      await uploadMultipleFiles(filesToUpload);
      setIsShooting(false);
    }, 1400);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFilesAdded(e.dataTransfer.files);
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Main Upload Card */}
      <div className="relative rounded-3xl bg-white/90 dark:bg-[#11192b]/95 backdrop-blur-2xl border border-white/60 dark:border-slate-700/60 shadow-[0_20px_50px_rgba(0,0,0,0.06)] p-8 lg:p-12 overflow-hidden">
        {/* Soft Ambient Glows */}
        <div className="absolute -top-24 -left-24 w-96 h-96 bg-cyan-400/15 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -right-24 w-96 h-96 bg-orange-400/15 rounded-full blur-3xl pointer-events-none" />

        <div className="flex items-center justify-between mb-8 z-10 relative">
          <div>
            <h2 className="text-2xl font-bold text-slate-800 dark:text-white tracking-tight">
              Upload & Analyze
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Select or drop multiple course slide decks (PDF, PPTX, TXT) to generate your adaptive plan
            </p>
          </div>
          <span className="text-xs font-semibold px-3 py-1 rounded-full bg-teal-50 dark:bg-teal-950/40 text-teal-600 dark:text-teal-300 border border-teal-200 dark:border-teal-800/40">
            Multi-Document Mode
          </span>
        </div>

        {/* Interactive Play Arena */}
        <div className="relative min-h-[380px] grid grid-cols-1 md:grid-cols-2 gap-8 items-center z-10">
          {/* Left Column: 3D Hoop Target */}
          <div className="flex flex-col items-center justify-center relative select-none">
            <div className="relative w-72 h-72 flex items-center justify-center">
              {/* Backboard */}
              <div className="absolute top-6 w-44 h-28 rounded-2xl bg-white/40 dark:bg-slate-800/60 backdrop-blur-md border-2 border-orange-400/60 shadow-lg flex items-center justify-center">
                <div className="w-24 h-16 border-2 border-orange-500/80 rounded-lg" />
              </div>

              {/* The Orange Rim */}
              <div className="absolute top-28 z-20">
                <motion.div 
                  animate={swishActive ? { rotate: [-2, 4, -3, 2, 0], y: [0, 6, -2, 2, 0] } : {}}
                  transition={{ duration: 0.6 }}
                  className="w-36 h-10 rounded-[100%] border-[6px] border-[#ff5a00] shadow-[0_4px_15px_rgba(255,90,0,0.6)] relative flex items-center justify-center"
                />
              </div>

              {/* Net with Swish Physics */}
              <motion.div
                animate={swishActive ? {
                  scaleX: [1, 1.35, 0.85, 1.15, 1],
                  scaleY: [1, 1.25, 0.9, 1.1, 1],
                } : {}}
                transition={{ duration: 0.8, ease: "easeOut" }}
                className="absolute top-34 z-10 w-28 h-32 flex flex-col items-center pointer-events-none"
              >
                <svg className="w-full h-full text-slate-300 dark:text-slate-400/80 filter drop-shadow" viewBox="0 0 100 120" fill="none">
                  <path d="M10,0 L20,30 L10,60 L25,90 L35,120" stroke="currentColor" strokeWidth="2.5" />
                  <path d="M30,0 L40,30 L30,60 L45,90 L45,120" stroke="currentColor" strokeWidth="2.5" />
                  <path d="M50,0 L50,30 L50,60 L50,90 L50,120" stroke="currentColor" strokeWidth="2.5" />
                  <path d="M70,0 L60,30 L70,60 L55,90 L55,120" stroke="currentColor" strokeWidth="2.5" />
                  <path d="M90,0 L80,30 L90,60 L75,90 L65,120" stroke="currentColor" strokeWidth="2.5" />
                  <ellipse cx="50" cy="30" rx="38" ry="6" stroke="currentColor" strokeWidth="2" strokeDasharray="4 2" />
                  <ellipse cx="50" cy="60" rx="30" ry="6" stroke="currentColor" strokeWidth="2" strokeDasharray="4 2" />
                  <ellipse cx="50" cy="90" rx="22" ry="4" stroke="currentColor" strokeWidth="2" strokeDasharray="4 2" />
                  <ellipse cx="50" cy="115" rx="14" ry="3" stroke="#ff5a00" strokeWidth="2" />
                </svg>
              </motion.div>

              {swishActive && (
                <motion.div 
                  initial={{ opacity: 0, scale: 0.5 }}
                  animate={{ opacity: 1, scale: 1.3 }}
                  className="absolute top-36 z-30 pointer-events-none"
                >
                  <span className="px-3 py-1 rounded-full bg-emerald-500 text-white font-black text-xs shadow-lg animate-bounce">
                    SWISH! 🏀
                  </span>
                </motion.div>
              )}
            </div>

            <div className="mt-2 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="px-2.5 py-0.5 rounded-full bg-orange-100 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300 font-bold">
                🏀 PDF-basketball
              </span>
              <span>⇢ Parabolic trajectory into rim</span>
            </div>
          </div>

          {/* Right Column: Dropzone & Selected Files Queue */}
          <div className="space-y-4">
            <div
              onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`min-h-[220px] rounded-3xl border-2 border-dashed transition-all duration-300 flex flex-col items-center justify-center p-6 text-center cursor-pointer relative overflow-hidden group ${
                isDragging
                  ? 'border-teal-400 bg-teal-50/50 dark:bg-teal-950/20 scale-[1.01]'
                  : 'border-slate-300 dark:border-slate-700/80 hover:border-teal-400/80 bg-slate-50/50 dark:bg-slate-800/30'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".pdf,.pptx,.txt"
                className="hidden"
                onChange={(e) => e.target.files && handleFilesAdded(e.target.files)}
              />

              <div className="w-16 h-16 rounded-2xl bg-white dark:bg-slate-800 shadow-lg border border-slate-100 dark:border-slate-700 flex items-center justify-center mb-3 text-cyan-600 dark:text-cyan-400">
                <FolderOpen className="w-8 h-8" />
              </div>

              <h4 className="font-extrabold text-xs text-slate-700 dark:text-slate-200 tracking-wider uppercase mb-1">
                DRAG & DROP MULTIPLE PDFS HERE
              </h4>
              <p className="text-[11px] text-slate-400 max-w-xs mb-3">
                Upload 1, 2, 3 or 5+ slide decks at once (PDF, PPTX, TXT)
              </p>

              <button
                type="button"
                className="px-4 py-1.5 rounded-xl bg-cyan-100/80 dark:bg-cyan-950/50 text-cyan-700 dark:text-cyan-300 text-xs font-semibold hover:bg-cyan-200/80 transition-colors border border-cyan-200 dark:border-cyan-800"
              >
                Browse Files
              </button>
            </div>

            {/* List of Selected Files Queue */}
            {selectedFiles.length > 0 && (
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300">
                  <span>Selected Files Queue ({selectedFiles.length})</span>
                  <button 
                    onClick={() => setSelectedFiles([])}
                    className="text-[10px] text-rose-500 hover:underline"
                  >
                    Clear All
                  </button>
                </div>

                <div className="max-h-28 overflow-y-auto space-y-1.5 pr-1">
                  {selectedFiles.map((f, i) => (
                    <div 
                      key={i}
                      className="p-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs flex items-center justify-between"
                    >
                      <div className="flex items-center gap-2 truncate">
                        <FileText className="w-3.5 h-3.5 text-teal-500 flex-shrink-0" />
                        <span className="truncate font-medium text-slate-800 dark:text-slate-200">{f.name}</span>
                        <span className="text-[10px] text-slate-400">({(f.size / 1024).toFixed(0)} KB)</span>
                      </div>
                      <button 
                        onClick={(e) => { e.stopPropagation(); removeFile(i); }}
                        className="text-slate-400 hover:text-rose-500"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Flying Basketball Animation Element */}
        <AnimatePresence>
          {isShooting && (
            <motion.div
              initial={{ x: 480, y: -100, scale: 1, rotate: 0 }}
              animate={{ 
                x: [480, 360, 200, 70, 70],
                y: [-100, -220, -260, -140, 20],
                scale: [1, 1.15, 1, 0.85, 0.7],
                rotate: [0, 180, 360, 540, 720],
              }}
              transition={{ 
                duration: 1.25, 
                ease: [0.25, 0.46, 0.45, 0.94],
                times: [0, 0.3, 0.6, 0.85, 1]
              }}
              className="absolute z-50 pointer-events-none flex flex-col items-center"
            >
              <div className="w-16 h-16 rounded-full bg-gradient-to-tr from-[#d35400] via-[#e67e22] to-[#f39c12] shadow-[0_10px_25px_rgba(211,84,0,0.6)] relative flex items-center justify-center border border-orange-400 overflow-hidden">
                <div className="absolute inset-0 border-2 border-black/40 rounded-full" />
                <div className="absolute w-full h-[2px] bg-black/40" />
                <div className="absolute h-full w-[2px] bg-black/40" />
                <span className="text-[10px] font-black text-white drop-shadow">PDF</span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Upload Progress Display */}
        {isUploading && (
          <div className="mt-4 p-4 rounded-2xl bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800 text-xs space-y-2">
            <div className="flex justify-between font-bold text-teal-800 dark:text-teal-200">
              <span>{uploadStatusText}</span>
              <span>{uploadProgress}%</span>
            </div>
            <div className="h-2 rounded-full bg-teal-200 dark:bg-teal-900 overflow-hidden">
              <div className="h-full bg-teal-500 rounded-full transition-all duration-300" style={{ width: `${uploadProgress}%` }} />
            </div>
          </div>
        )}

        {/* Bottom Actions */}
        <div className="mt-8 pt-6 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4 z-10 relative">
          <div className="flex items-center gap-3">
            <motion.button
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              onClick={triggerBasketballShot}
              disabled={isShooting || isUploading}
              className="flex items-center gap-2.5 px-6 py-3 rounded-2xl bg-gradient-to-r from-[#ff6b00] to-[#ffa000] text-white font-bold text-xs shadow-[0_8px_25px_rgba(255,107,0,0.45)] hover:shadow-[0_12px_32px_rgba(255,107,0,0.55)] transition-all disabled:opacity-50"
            >
              <span className="text-base">🏀</span>
              <span>{selectedFiles.length > 0 ? `Take the Shot for ${selectedFiles.length} File${selectedFiles.length > 1 ? 's' : ''}` : 'Take the Shot for Me'}</span>
            </motion.button>

            <button
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-2 px-5 py-3 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs shadow-md transition-colors"
            >
              <FileText className="w-4 h-4" />
              <span>Browse Files</span>
            </button>
          </div>

          <div className="flex items-center gap-3 text-xs text-slate-600 dark:text-slate-300">
            <div className="flex items-center gap-1.5 font-bold">
              <span className="text-base text-slate-800 dark:text-white font-extrabold">{materials.length}</span>
              <span>Documents In Course</span>
            </div>
            <FileCheck className="w-4 h-4 text-teal-600" />
          </div>
        </div>
      </div>
    </div>
  );
};
