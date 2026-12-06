import axios from 'axios';
import { LoginCredentials, Material, QuizAnswerResult, Registration, RoadmapData, StudyGuide, Student, StudentProfile, TopicQuizSession } from '../types';

const API_BASE = '/api';

const client = axios.create({
  baseURL: API_BASE,
  headers: {
    'Content-Type': 'application/json',
    'X-TaskLens-Request': '1',
  },
});

export const legacyProfileToken = () => localStorage.getItem('tasklens_token');

export function setActiveStudent(studentId: string) {
  client.defaults.headers.common['X-TaskLens-Student'] = studentId;
}

client.interceptors.response.use(undefined, (error) => {
  const url = error.config?.url;
  if (error.response?.status === 401 && url && url !== '/me' && !url.startsWith('/auth/')) {
    window.location.reload();
  }
  return Promise.reject(error);
});

export const api = {
  // Health
  checkHealth: async () => {
    try {
      const res = await client.get('/health');
      return res.data;
    } catch {
      return { ok: false, model: { backend: 'offline', available: false } };
    }
  },

  // Student auth
  register: async (details: Registration, importProfile: boolean): Promise<Student> => {
    const token = importProfile ? legacyProfileToken() : null;
    const res = await client.post('/auth/register', details, { headers: token ? { 'X-Legacy-Token': token } : {} });
    if (token) localStorage.removeItem('tasklens_token');
    return res.data;
  },

  signIn: async (details: LoginCredentials): Promise<Student> => {
    const res = await client.post('/auth/login', details);
    return res.data;
  },

  signOut: async () => {
    await client.post('/auth/logout');
  },

  getMe: async (): Promise<Student> => {
    const res = await client.get('/me');
    return res.data;
  },

  getProfile: async (): Promise<StudentProfile> => {
    const res = await client.get('/profile');
    return res.data;
  },

  // Materials / Upload
  uploadMaterial: async (file: File): Promise<Material> => {
    const formData = new FormData();
    formData.append('file', file);
    const res = await client.post('/materials', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data;
  },

  listMaterials: async (): Promise<Material[]> => {
    const res = await client.get('/materials');
    return res.data;
  },

  // Topic pipeline
  extractTopics: async () => {
    const res = await client.post('/topics/extract');
    return res.data;
  },

  confirmTopics: async (payload: any) => {
    const res = await client.post('/topics/confirm', payload);
    return res.data;
  },

  // Quiz
  startTopicQuiz: async (nodeId: string): Promise<TopicQuizSession> => {
    const res = await client.post(`/quiz/topic/${encodeURIComponent(nodeId)}`);
    return res.data;
  },

  submitAnswer: async (
    attemptId: number,
    questionId: number,
    choice: number,
    submissionId?: string
  ): Promise<QuizAnswerResult> => {
    const res = await client.post('/quiz/answer', {
      attempt_id: attemptId,
      question_id: questionId,
      choice,
      submission_id: submissionId || `sub_${Date.now()}`,
    });
    return res.data;
  },

  // Roadmap
  getRoadmap: async (): Promise<RoadmapData> => {
    const res = await client.get('/roadmap');
    return res.data;
  },

  updateSettings: async (examDate: string, dailyMinutes: number): Promise<RoadmapData> => {
    const res = await client.post('/settings', { exam_date: examDate, daily_minutes: dailyMinutes });
    return res.data;
  },

  analyzeDifficulty: async () => {
    const res = await client.post('/roadmap/analyze-difficulty');
    return res.data;
  },

  // Study Guide
  getGuide: async (nodeId: string): Promise<StudyGuide> => {
    const res = await client.get(`/guide/${encodeURIComponent(nodeId)}`);
    return res.data;
  },

  // Chat AI
  sendChatMessage: async (message: string, contextFiles: string[] = []) => {
    try {
      const res = await client.post('/chat', { message, context_files: contextFiles });
      return res.data;
    } catch {
      return null;
    }
  },
};
