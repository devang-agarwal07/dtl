import { create } from 'zustand';
import { ScreenView, Material, QuizQuestion, QuizAnswerResult, RoadmapData, StudyGuide, ChatMessage, TopicQuizScore, Student } from '../types';
import { api, setActiveStudent } from '../services/api';

export interface DynamicRoadmapNode {
  id: string;
  label: string;
  topic: string;
  status: 'completed' | 'active' | 'locked';
  cardState?: string;
  quizTaken?: boolean;
  minutes: number;
  reason?: string;
  difficulty?: string;
  parts?: { label: string; minutes: number }[];
  x: number;
  y: number;
  videos: number;
  quizzes: number;
  games: number;
}

interface AppState {
  currentView: ScreenView;
  setCurrentView: (view: ScreenView) => void;

  student: Student | null;
  sessionReady: boolean;
  initSession: () => Promise<void>;
  openSession: (student: Student) => void;

  // Upload Management (Supports 1, 2, 3, 5+ files)
  materials: Material[];
  isUploading: boolean;
  uploadProgress: number;
  uploadStatusText: string;
  loadMaterials: () => Promise<void>;
  uploadMultipleFiles: (files: File[]) => Promise<void>;

  // Processing & Pipeline Confirmation
  isProcessing: boolean;
  processingProgress: {
    extraction: number;
    topics: number;
    questions: number;
    learningPlan: number;
    activeStep: number;
  };
  extractedTopicsDraft: any | null;
  processingConfirmation: {
    success: boolean;
    topicCount: number;
    subtopicCount: number;
    topics: any[];
    materialVersion?: string;
  } | null;
  startAnalysisPipeline: () => Promise<void>;
  confirmPlanAndGenerateRoadmap: (examDate?: string, dailyMinutes?: number) => Promise<void>;

  // Dynamic Roadmap (Generated directly from uploaded PDF)
  backendRoadmap: any | null;
  roadmapNodes: DynamicRoadmapNode[];
  selectedRoadmapNode: DynamicRoadmapNode | null;
  setSelectedRoadmapNode: (node: DynamicRoadmapNode | null) => void;
  loadRoadmap: (roadmap?: RoadmapData) => Promise<void>;

  // Dynamic Study Guide (Fetched from /api/guide/{node_id})
  selectedGuideNodeId: string | null;
  activeStudyGuide: StudyGuide | null;
  isLoadingGuide: boolean;
  guideError: string | null;
  loadStudyGuide: (nodeId: string) => Promise<void>;

  // Adaptive Diagnostic Quiz
  quizStarted: boolean;
  quizFinished: boolean;
  currentAttemptId: number | null;
  questionIndex: number;
  totalAnswered: number;
  currentQuizQuestion: QuizQuestion | null;
  quizTargetId: string | null;
  quizTotal: number;
  quizScore: TopicQuizScore | null;
  isStartingQuiz: boolean;
  quizError: string | null;
  selectedChoice: number | null;
  lastQuizResult: QuizAnswerResult | null;
  quizAnswersHistory: Record<number, { choice: number; correct: boolean }>;
  startQuizSession: (nodeId: string) => Promise<void>;
  selectChoice: (index: number) => void;
  submitCurrentAnswer: () => Promise<void>;
  continueToNextQuestion: () => void;
  updateStudySettings: (examDate: string, dailyMinutes: number) => Promise<void>;

  // Chat AI
  chatMessages: ChatMessage[];
  contextFiles: { name: string; checked: boolean }[];
  isAiGenerating: boolean;
  toggleContextFile: (fileName: string) => void;
  sendChatMessage: (text: string) => Promise<void>;
}

const emptyQuiz = {
  quizStarted: false,
  quizFinished: false,
  currentAttemptId: null,
  questionIndex: 1,
  totalAnswered: 0,
  currentQuizQuestion: null,
  quizTargetId: null,
  quizTotal: 0,
  quizScore: null,
  isStartingQuiz: false,
  quizError: null,
  selectedChoice: null,
  lastQuizResult: null,
  quizAnswersHistory: {},
};

export const useStore = create<AppState>((set, get) => ({
  currentView: 'home',
  setCurrentView: (view) => set({ currentView: view }),

  student: null,
  sessionReady: false,

  initSession: async () => {
    try {
      get().openSession(await api.getMe());
    } catch {
      set({ sessionReady: true });
    }
  },

  openSession: (student) => {
    setActiveStudent(student.student_id);
    set({ student, sessionReady: true });
    void get().loadMaterials();
    void get().loadRoadmap();
  },

  // Upload Management
  materials: [],
  isUploading: false,
  uploadProgress: 0,
  uploadStatusText: '',

  loadMaterials: async () => {
    try {
      const list = await api.listMaterials();
      const materialsList = Array.isArray(list) ? list : [];
      set({ 
        materials: materialsList,
        contextFiles: materialsList.map((m) => ({ name: m.filename, checked: true }))
      });
    } catch {
      set({ materials: [], contextFiles: [] });
    }
  },

  uploadMultipleFiles: async (files: File[]) => {
    if (!files || files.length === 0) return;

    set({ isUploading: true, uploadProgress: 10, uploadStatusText: `Uploading 1 of ${files.length}...` });

    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        set({
          uploadProgress: Math.round(((i + 0.3) / files.length) * 100),
          uploadStatusText: `Uploading ${i + 1} of ${files.length}: ${file.name}...`,
        });

        await api.uploadMaterial(file);

        set({
          uploadProgress: Math.round(((i + 1) / files.length) * 100),
        });
      }

      await get().loadMaterials();

      set({
        isUploading: false,
        uploadProgress: 100,
        uploadStatusText: `Successfully uploaded ${files.length} document${files.length > 1 ? 's' : ''}!`,
      });

      // Automatically kick off analysis pipeline
      setTimeout(() => {
        get().startAnalysisPipeline();
        get().setCurrentView('analysis');
      }, 700);
    } catch (err: any) {
      console.error('Upload error:', err);
      set({
        isUploading: false,
        uploadStatusText: err?.response?.data?.error || 'Failed to upload files. Check format (PDF, PPTX, TXT).',
      });
    }
  },

  // Analysis Pipeline
  isProcessing: false,
  processingProgress: {
    extraction: 0,
    topics: 0,
    questions: 0,
    learningPlan: 0,
    activeStep: 0,
  },
  extractedTopicsDraft: null,
  processingConfirmation: null,

  startAnalysisPipeline: async () => {
    set({
      isProcessing: true,
      processingConfirmation: null,
      processingProgress: {
        extraction: 15,
        topics: 0,
        questions: 0,
        learningPlan: 0,
        activeStep: 0,
      },
    });

    const stepAnim = async (step: number, key: string, targetVal: number) => {
      for (let v = 15; v <= targetVal; v += 20) {
        await new Promise((r) => setTimeout(r, 80));
        set((state) => ({
          processingProgress: {
            ...state.processingProgress,
            [key]: v,
            activeStep: step,
          },
        }));
      }
    };

    try {
      // Step 1: Text extraction
      await stepAnim(0, 'extraction', 85);
      const extractRes = await api.extractTopics();
      set((state) => ({
        extractedTopicsDraft: extractRes,
        processingProgress: { ...state.processingProgress, extraction: 100 },
      }));

      // Step 2: Topic Identification
      await stepAnim(1, 'topics', 100);

      // Step 3: Question generation
      await stepAnim(2, 'questions', 100);

      // Step 4: Learning-plan preparation
      await stepAnim(3, 'learningPlan', 80);

      // Auto confirm topics with student exam settings
      const examDate = get().student?.exam_date || '2026-12-15';
      const dailyMinutes = get().student?.daily_minutes || 45;

      let topicCount = 0;
      let subtopicCount = 0;
      const rawTopics = extractRes?.topics || [];

      rawTopics.forEach((t: any) => {
        topicCount++;
        subtopicCount += (t.subtopics || []).length;
      });

      await api.confirmTopics({
        exam_date: examDate,
        daily_minutes: dailyMinutes,
        topics: rawTopics,
      });

      // Reload roadmap from live backend!
      await get().loadRoadmap();

      set((state) => ({
        isProcessing: false,
        processingProgress: { ...state.processingProgress, learningPlan: 100, activeStep: 3 },
        processingConfirmation: {
          success: true,
          topicCount,
          subtopicCount,
          topics: rawTopics,
          materialVersion: extractRes?.material_version,
        },
      }));
    } catch (err: any) {
      console.error('Pipeline processing error:', err);
      set({
        isProcessing: false,
        processingConfirmation: {
          success: false,
          topicCount: 0,
          subtopicCount: 0,
          topics: [],
        },
      });
    }
  },

  confirmPlanAndGenerateRoadmap: async (examDate?: string, dailyMinutes?: number) => {
    const { extractedTopicsDraft, student } = get();
    if (!extractedTopicsDraft) return;

    try {
      await api.confirmTopics({
        exam_date: examDate || student?.exam_date || '2026-12-15',
        daily_minutes: dailyMinutes || student?.daily_minutes || 45,
        topics: extractedTopicsDraft.topics,
      });
      await get().loadRoadmap();
      set({ currentView: 'roadmap' });
    } catch (err) {
      console.error('Error confirming plan:', err);
    }
  },

  // Dynamic Roadmap (Generated directly from PDF)
  backendRoadmap: null,
  roadmapNodes: [],
  selectedRoadmapNode: null,
  setSelectedRoadmapNode: (node) => set({ selectedRoadmapNode: node }),

  loadRoadmap: async (roadmap) => {
    const studentId = get().student?.student_id;
    try {
      const data = roadmap ?? await api.getRoadmap();
      if (!data || studentId !== get().student?.student_id) return;

      set({ backendRoadmap: data });

      // Transform backend roadmap steps & cards into dynamic visual Candy Crush nodes!
      const steps = data.steps || [];
      const cards = data.cards || {};
      const cardKeys = Object.keys(cards);

      if (cardKeys.length === 0) {
        set({ roadmapNodes: [], selectedRoadmapNode: null });
        return;
      }

      // Pre-calculated coordinates along the S-curve winding roadmap path
      const coords = [
        { x: 26, y: 72 },
        { x: 34, y: 46 },
        { x: 44, y: 46 },
        { x: 55, y: 56 },
        { x: 47, y: 76 },
        { x: 62, y: 80 },
        { x: 70, y: 52 },
        { x: 76, y: 72 },
        { x: 84, y: 42 },
        { x: 90, y: 65 },
      ];

      const nodes: DynamicRoadmapNode[] = cardKeys.map((nodeId, index) => {
        const card = cards[nodeId];
        const stepIndex = steps.findIndex((s: any) => s.node_id === nodeId);
        const coord = coords[index % coords.length];
        const quizTaken = card.quiz_required === false;

        let status: 'completed' | 'active' | 'locked' = 'locked';
        if (!quizTaken) {
          status = 'active';
        } else if (card.state === 'mastered' || card.state === 'done') {
          status = 'completed';
        } else if (stepIndex >= 0 || card.state === 'weak' || card.state === 'foundation' || card.state === 'review') {
          status = 'active';
        }

        return {
          id: nodeId,
          label: card.name || `Topic ${index + 1}`,
          topic: card.topic || 'Course Material',
          status,
          cardState: card.state || 'not_checked',
          quizTaken,
          minutes: card.minutes,
          reason: card.reason,
          difficulty: card.difficulty?.level || 'Standard',
          parts: card.parts,
          x: coord.x,
          y: coord.y,
          videos: 2 + (index % 3),
          quizzes: 1 + (index % 2),
          games: index % 2 === 0 ? 1 : 0,
        };
      });

      set({
        roadmapNodes: nodes,
        selectedRoadmapNode: nodes.find((n) => n.id === get().selectedRoadmapNode?.id)
          || nodes.find((n) => n.status === 'active') || nodes[0],
      });
    } catch (err) {
      console.error('Error loading roadmap:', err);
      if (studentId === get().student?.student_id) set({ backendRoadmap: null, roadmapNodes: [], selectedRoadmapNode: null });
    }
  },

  // Dynamic Study Guide
  selectedGuideNodeId: null,
  activeStudyGuide: null,
  isLoadingGuide: false,
  guideError: null,

  loadStudyGuide: async (nodeId: string) => {
    if (!get().roadmapNodes.some((node) => node.id === nodeId)) return;
    if (get().isLoadingGuide && get().selectedGuideNodeId === nodeId) return;
    const studentId = get().student?.student_id;
    const stillSelected = () => studentId === get().student?.student_id && get().selectedGuideNodeId === nodeId;
    set({ selectedGuideNodeId: nodeId, activeStudyGuide: null, isLoadingGuide: true, guideError: null });
    try {
      const guideData = await api.getGuide(nodeId);
      if (stillSelected()) set({ activeStudyGuide: guideData, isLoadingGuide: false });
    } catch (err: any) {
      if (stillSelected()) set({ isLoadingGuide: false, guideError: err?.response?.data?.error || 'Could not load the study guide.' });
    }
  },

  // Adaptive Diagnostic Quiz
  ...emptyQuiz,

  startQuizSession: async (nodeId) => {
    if (!get().roadmapNodes.some((node) => node.id === nodeId)) return;
    if (get().isStartingQuiz && get().quizTargetId === nodeId) return;
    const studentId = get().student?.student_id;
    const stillCurrent = () => get().student?.student_id === studentId && get().quizTargetId === nodeId;
    set({ ...emptyQuiz, quizTargetId: nodeId, isStartingQuiz: true, currentView: 'quiz' });
    try {
      const res = await api.startTopicQuiz(nodeId);
      if (!stillCurrent()) return;
      if (res.topic_quiz) await get().loadRoadmap(res.roadmap);
      if (!stillCurrent()) return;
      set({
        isStartingQuiz: false,
        quizStarted: Boolean(res.question),
        quizFinished: Boolean(res.topic_quiz),
        quizScore: res.topic_quiz,
        quizTotal: res.total_questions,
        currentAttemptId: res.attempt_id,
        currentQuizQuestion: res.question,
        questionIndex: res.answered + 1,
        totalAnswered: res.answered,
      });
    } catch (err: any) {
      if (stillCurrent()) set({ isStartingQuiz: false, quizError: err?.response?.data?.error || 'Could not start the topic quiz.' });
    }
  },

  selectChoice: (index: number) => {
    set({ selectedChoice: index });
  },

  submitCurrentAnswer: async () => {
    const { currentQuizQuestion, selectedChoice, currentAttemptId } = get();
    if (selectedChoice === null || !currentQuizQuestion || currentAttemptId === null) return;

    set({ quizError: null });
    try {
      const result = await api.submitAnswer(currentAttemptId, currentQuizQuestion.id, selectedChoice);
      if (get().currentAttemptId !== currentAttemptId) return;
      if (result.done) await get().loadRoadmap(result.roadmap);
      if (get().currentAttemptId !== currentAttemptId) return;
      set({
        quizStarted: !result.done,
        quizFinished: Boolean(result.topic_quiz),
        quizScore: result.topic_quiz ?? null,
        currentQuizQuestion: result.next ?? null,
        questionIndex: (result.answered ?? get().questionIndex) + 1,
        totalAnswered: result.answered ?? get().totalAnswered,
        selectedChoice: null,
      });
    } catch (err: any) {
      if (get().currentAttemptId === currentAttemptId) {
        set({ quizError: err?.response?.data?.error || 'Could not save your answer. Try again.' });
      }
    }
  },

  continueToNextQuestion: () => {
    const { lastQuizResult, questionIndex, totalAnswered } = get();

    if (lastQuizResult?.done || !lastQuizResult?.next) {
      // Quiz complete!
      set({
        quizFinished: true,
        quizStarted: false,
        currentView: 'gap-analysis',
      });
    } else {
      // Move to next adaptive question
      set({
        currentQuizQuestion: lastQuizResult.next,
        questionIndex: questionIndex + 1,
        totalAnswered: totalAnswered + 1,
        selectedChoice: null,
        lastQuizResult: null,
        currentView: 'quiz',
      });
    }
  },

  updateStudySettings: async (examDate: string, dailyMinutes: number) => {
    const { student } = get();
    if (!student) return;

    try {
      const roadmap = await api.updateSettings(examDate, dailyMinutes);
      if (get().student?.student_id !== student.student_id) return;
      set({ student: { ...student, exam_date: examDate, daily_minutes: dailyMinutes } });
      await get().loadRoadmap(roadmap);
    } catch (err) {
      console.error('Failed to update study settings:', err);
    }
  },

  // Chat AI
  chatMessages: [
    {
      id: 'm1',
      sender: 'ai',
      text: 'Hello! I have processed your course materials. How can I help you understand this topic today?',
      timestamp: 'Just now',
    },
  ],
  contextFiles: [],
  isAiGenerating: false,

  toggleContextFile: (fileName: string) => {
    set((state) => ({
      contextFiles: state.contextFiles.map((f) =>
        f.name === fileName ? { ...f, checked: !f.checked } : f
      ),
    }));
  },

  sendChatMessage: async (text: string) => {
    if (!text.trim()) return;
    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      sender: 'user',
      text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    set((state) => ({
      chatMessages: [...state.chatMessages, userMsg],
      isAiGenerating: true,
    }));

    try {
      const activeFiles = get().contextFiles.filter((f) => f.checked).map((f) => f.name);
      const res = await api.sendChatMessage(text, activeFiles);
      const answer = res?.answer || 'I have analyzed your study documents. Here is the answer grounded in your slides.';
      const aiMsg: ChatMessage = {
        id: `ai_${Date.now()}`,
        sender: 'ai',
        text: answer,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        snippet: res?.citations?.[0] ? {
          filename: res.citations[0].file,
          title: `Slide / Ref ${res.citations[0].ref}`,
          snippetText: res.citations[0].snippet || '',
        } : undefined,
      };

      set((state) => ({
        chatMessages: [...state.chatMessages, aiMsg],
        isAiGenerating: false,
      }));
    } catch {
      set((state) => ({
        chatMessages: [
          ...state.chatMessages,
          {
            id: `ai_${Date.now()}`,
            sender: 'ai',
            text: 'I could not reach the local AI engine right now. Please check if Ollama is running.',
            timestamp: 'Just now',
          },
        ],
        isAiGenerating: false,
      }));
    }
  },
}));
