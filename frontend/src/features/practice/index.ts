// Server-side barrel for app/ pages. Client components import siblings directly,
// so the question JSON (via practice.data) is never pulled into a client bundle.
export { default as PracticeExplorer } from "./components/PracticeExplorer";
export { default as QuestionDetail } from "./components/QuestionDetail";
export { default as DifficultyChip } from "./components/DifficultyChip";
export {
  DIFFICULTY_ORDER,
  PRACTICE_PATH,
  bankPath,
  getBankInfo,
  getBankSlugs,
  getBankStats,
  getBanks,
  getFacets,
  getNeighbours,
  getQuestion,
  getQuestions,
  getSummaries,
} from "./practice.data";
export type { BankInfo, Difficulty, Question, QuestionSummary } from "./practice.type";
