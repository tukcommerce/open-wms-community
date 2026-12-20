/** 활동 점수 규칙 (화면·서버 공용 — 서버 의존성 없는 순수 상수) */
export const POINTS = {
  post: 10,
  comment: 5,
  action_log: 15,
  recipe: 30,
  recipe_helped: 50,
  recipe_success: 20,
  recipe_saved_minutes: 15,
  solution_adopted: 40,
  bonus_answer: 20,
  mission_greeting: 20,
  mission_agent: 30,
  mission_success: 20,
} as const;

export interface MissionState {
  greeting: boolean;
  agent: boolean;
  success: boolean;
  doneCount: number;
}
