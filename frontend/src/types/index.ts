export type ScreenView = 
  | 'home'
  | 'upload'
  | 'analysis'
  | 'quiz'
  | 'feedback'
  | 'gap-analysis'
  | 'roadmap'
  | 'study'
  | 'tracker'
  | 'chat'
  | 'library'
  | 'profile';

export interface Student {
  student_id: string;
  name: string;
  user_id: string;
  email: string;
  academic_year: number;
  created_at: string;
  exam_date: string | null;
  daily_minutes: number | null;
  topics_confirmed: boolean;
}

export interface LoginCredentials {
  user_id: string;
  email: string;
  password: string;
}

export interface Registration extends LoginCredentials {
  name: string;
  academic_year: number;
}

export interface StudentProfile extends Student {
  uploads: number;
  quizzes_completed: number;
  quiz_accuracy: number | null;
}

export interface Material {
  id: number;
  filename: string;
  kind: string;
  size: number;
  passages: number;
  unit: string;
  status: string;
  uploaded_at: string;
}

export interface QuizQuestion {
  id: number;
  stem: string;
  options: string[];
  node_id: string;
  topic: string;
  subtopic: string;
  skill: string;
  source: string;
  kind: string;
}

export interface TopicQuizScore {
  correct: number;
  total: number;
}

export interface TopicQuizSession {
  attempt_id: number;
  question: QuizQuestion | null;
  answered: number;
  total_questions: number;
  topic_quiz: TopicQuizScore | null;
  roadmap: RoadmapData;
}

export interface QuizAnswerResult {
  attempt_id?: number;
  question_id?: number;
  chosen_index?: number;
  correct_index?: number;
  correct?: boolean;
  explanation?: string;
  correct_choice?: number;
  topic?: string;
  skill?: string;
  source: string;
  node_id?: string;
  kind?: string;
  duplicate?: boolean;
  next?: QuizQuestion | null;
  done?: boolean;
  answered?: number;
  topic_quiz?: TopicQuizScore | null;
  is_followup?: boolean;
  complete?: boolean;
  roadmap?: any;
  roadmap_summary?: {
    planned_minutes: number;
    available_minutes: number;
    unplaced_count: number;
  };
}

export interface RoadmapNode {
  id: string;
  topic: string;
  subtopic: string;
  skill: string;
  status: 'completed' | 'active' | 'locked' | 'passed' | 'review' | 'practice' | 'check' | 'prereq';
  day?: number;
  duration?: number;
  priority_reason?: string;
  difficulty?: string;
  videos_count?: number;
  quizzes_count?: number;
  games_count?: number;
}

export interface RoadmapData {
  steps?: any[];
  cards?: Record<string, any>;
  deferred?: any[];
  done?: any[];
  budget?: any;
  topics?: {
    name: string;
    subtopics: RoadmapNode[];
  }[];
  planned_minutes?: number;
  available_minutes?: number;
  deferred_count?: number;
}

export interface StudyGuide {
  node_id: string;
  name?: string;
  topic?: string;
  subtopic?: string;
  kind?: string;
  skill?: string;
  status?: string;
  explanation: string | null;
  message?: string;
  struggle?: string | null;
  common_pitfall?: string;
  example?: { text: string; source: { ref: string } } | null;
  missing?: string;
  closest_source?: any;
  sources?: {
    passage_id?: number;
    ref: string;
    file: string;
    loc_type?: string;
    loc_start?: number;
    loc_end?: number;
    snippet: string;
  }[];
  citations?: {
    ref: string;
    text: string;
  }[];
  resources?: {
    title: string;
    url: string;
    desc?: string;
    kind?: string;
  }[];
  recommended_links?: {
    title: string;
    url: string;
    desc: string;
  }[];
}

export interface ChatMessage {
  id: string;
  sender: 'ai' | 'user';
  text: string;
  timestamp: string;
  snippet?: {
    filename: string;
    title: string;
    snippetText: string;
  };
  diagram?: boolean;
}
