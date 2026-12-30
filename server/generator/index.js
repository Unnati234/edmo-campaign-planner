import { templateGenerator } from './template.js';
import { geminiGenerator } from './gemini.js';

export const getGenerator = (env = process.env) =>
  env.GEMINI_API_KEY ? geminiGenerator(env.GEMINI_API_KEY, env.GEMINI_MODEL || undefined) : templateGenerator;
