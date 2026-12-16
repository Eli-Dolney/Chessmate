import type { LessonExercise } from './types';
import catalog from './data/academy.json' with { type: 'json' };

export type AcademyCategory = 'opening' | 'tactics' | 'strategy' | 'endgame' | 'mate' | 'defense';
export interface AcademyGoal {
  kind: 'mate' | 'material' | 'promote' | 'survive' | 'develop' | 'castle';
  /** Maximum number of moves by the learner, excluding the opponent's turns. */
  moves: number;
  target?: number;
  bonusMoves?: number;
  description: string;
}
export interface AcademyExercise extends LessonExercise {
  category: AcademyCategory;
  tags: string[];
  goal?: AcademyGoal;
}

export const academyCatalog: AcademyExercise[] = catalog as AcademyExercise[];
