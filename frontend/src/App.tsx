import React, { useEffect } from 'react';
import { Layout } from './components/Layout';
import { useStore } from './store/useStore';
import { HomeView } from './views/HomeView';
import { UploadView } from './views/UploadView';
import { AnalysisView } from './views/AnalysisView';
import { QuizView } from './views/QuizView';
import { FeedbackView } from './views/FeedbackView';
import { GapAnalysisView } from './views/GapAnalysisView';
import { RoadmapView } from './views/RoadmapView';
import { StudyView } from './views/StudyView';
import { TrackerView } from './views/TrackerView';
import { ChatView } from './views/ChatView';
import { LibraryView } from './views/LibraryView';
import { ProfileView } from './views/ProfileView';
import { LoginView } from './views/LoginView';

export function App() {
  const { currentView, initSession, sessionReady, student } = useStore();

  useEffect(() => {
    void initSession();
  }, [initSession]);

  if (!sessionReady) return <main className="min-h-screen grid place-items-center" role="status">Checking your session…</main>;
  if (!student) return <LoginView />;

  const renderCurrentView = () => {
    switch (currentView) {
      case 'home':
        return <HomeView />;
      case 'upload':
        return <UploadView />;
      case 'analysis':
        return <AnalysisView />;
      case 'quiz':
        return <QuizView />;
      case 'feedback':
        return <FeedbackView />;
      case 'gap-analysis':
        return <GapAnalysisView />;
      case 'roadmap':
        return <RoadmapView />;
      case 'study':
        return <StudyView />;
      case 'tracker':
        return <TrackerView />;
      case 'chat':
        return <ChatView />;
      case 'library':
        return <LibraryView />;
      case 'profile':
        return <ProfileView />;
      default:
        return <HomeView />;
    }
  };

  return (
    <Layout>
      {renderCurrentView()}
    </Layout>
  );
}

export default App;
