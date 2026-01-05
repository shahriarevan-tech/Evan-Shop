
export interface WordResult {
  word: string;
  syllables: string[];
  phoneticTranscription: string;
  ipa: string;
  meaning: string;
  rulesApplied: { ruleName: string; description: string }[];
  examples: string[];
  commonMistakes: string[];
  correctedFrom?: string;
  stressPattern?: string;
}

export interface VoiceFeedback {
  score: number;
  feedback: string;
  detectedTranscription: string;
  suggestions: string[];
  visualFeedback?: string;
}

export interface Rule {
  id: string;
  title: string;
  description: string;
  example: string;
}

export interface SargamAnalysis {
  pitchAccuracy: number;
  octaveMatch: boolean;
  resonanceFeedback: string;
  suggestions: string[];
}

export interface TrainingExercise {
  id: string;
  category: 'breath' | 'warmup' | 'articulation';
  title: string;
  description: string;
  instruction: string;
  target: string;
}

export interface ExerciseAnalysis {
  score: number;
  fluency: string;
  technicalFeedback: string;
  improvementTips: string[];
}
