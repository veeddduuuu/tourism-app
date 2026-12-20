const QWEN_MODEL = 'qwen/qwen4-35b-a3b';
const DEEPSEEK_MODEL = 'deepseek/deepseek-v4.1-flash-1214';

export function getAiModel(purpose: 'routine' | 'planner' | 'vision'): string {
  switch (purpose) {
    case 'routine':
      return process.env.OPENROUTER_TEXT_MODEL?.trim() || QWEN_MODEL;
    case 'planner':
      return process.env.OPENROUTER_PLANNER_MODEL?.trim() || DEEPSEEK_MODEL;
    case 'vision':
      return process.env.OPENROUTER_VISION_MODEL?.trim() || QWEN_MODEL;
  }
}
