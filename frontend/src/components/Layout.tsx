import React from 'react';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { useStore } from '../store/useStore';

interface LayoutProps {
  children: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({ children }) => {
  const { currentView } = useStore();

  // Dark screens as pictured in mockups: Roadmap, Study Library, Chat AI, Take the Shot
  const isDarkCanvas = ['roadmap', 'library', 'upload'].includes(currentView);

  return (
    <div className={`flex h-screen w-screen overflow-hidden ${
      isDarkCanvas ? 'bg-[#080d19] text-white' : 'bg-[#eef3f9] text-slate-800'
    } transition-colors duration-300 font-sans`}>
      {/* Persistent Left Sidebar */}
      <Sidebar />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden relative">
        <Header />
        
        {/* Ambient Glow Orbs for SaaS Depth */}
        <div className="absolute top-12 left-1/4 w-96 h-96 bg-teal-400/10 rounded-full blur-3xl pointer-events-none -z-0" />
        <div className="absolute bottom-12 right-1/4 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none -z-0" />

        <main className="flex-1 overflow-y-auto overflow-x-hidden relative z-10 p-4 md:p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
};
