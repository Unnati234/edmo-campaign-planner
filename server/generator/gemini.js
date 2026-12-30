import { templateGenerator } from './template.js';
import { LIMITS, sameShape } from '../checks.js';

// Optional provider. The template draft is sent as the required JSON shape,
// and it is also the fallback if the call fails.
export const geminiGenerator = (apiKey, model = 'gemini-flash-latest') => ({
  name: 'gemini',
  async generate(request) {
    const draft = await templateGenerator.generate(request);
    if (request.kind === 'form') return draft; // consent wording stays fixed
    const prompt = `Rewrite this ${request.channel ?? 'landing page'} marketing copy for a university event.
Return only JSON with exactly the same keys and value types.
Never promise admission, jobs, salaries or other outcomes. Do not invent facts.
Character limits: ${JSON.stringify(LIMITS[request.channel] ?? {})}
Event: ${JSON.stringify(request.brief)}
Draft: ${JSON.stringify(draft)}`;
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: 'application/json' },
        }),
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) throw new Error(`Gemini returned ${res.status}`);
      const data = await res.json();
      const content = JSON.parse(data.candidates[0].content.parts[0].text);
      if (!sameShape(draft, content)) throw new Error('Unexpected shape');
      return content;
    } catch (err) {
      console.warn('LLM failed, using the template:', err.message);
      return draft;
    }
  },
});
