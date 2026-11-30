import { deepStrictEqual } from 'node:assert';
import { culturalPassages } from '../content/askBharat';
import { askBharat, corpusVersion } from '../services/askBharat';
import { askBharatCases } from './askBharatCases';
import type { AskBharatAnswer, AskBharatRequest } from '@aaroh/shared';

/** Explicit comparator: first passage with a topic keyword, cited, without intent/context gates.
 * This is a retrieval baseline, not an existing model or a historical product measurement.
 */
function keywordBaseline(input: AskBharatRequest): AskBharatAnswer {
  const topic = /teej/i.test(input.question) ? 'teej' : /kalbeli[ay]/i.test(input.question) ? 'kalbelia' : null;
  const passage = culturalPassages.find(p => p.topic === topic);
  return { question: input.question, context: { city: input.city }, corpusVersion, language: 'en',
    status: passage ? 'answered' : 'unknown', message: '', explanation: null,
    facts: passage?.claims.map(c => ({ text: c.text, citationIds: [passage.id] })) ?? [],
    citations: passage ? [{ id: passage.id, ...passage.source }] : [],
  };
}
function evaluate(name: string, run: (input: AskBharatRequest) => AskBharatAnswer) {
  let cited = 0, facts = 0, supported = 0;
  const cases = askBharatCases.map(test => {
    const result = run(test.input);
    const ids = result.citations.map(c => c.id).sort();
    let passed = result.status === test.status;
    try { deepStrictEqual(ids, test.evidence); } catch { passed = false; }
    for (const fact of result.facts) {
      facts++;
      if (fact.citationIds.length && fact.citationIds.every(id => ids.includes(id))) cited++;
      if (fact.citationIds.some(id => culturalPassages.find(p => p.id === id)?.claims.some(c => c.text === fact.text))) supported++;
    }
    if (['unknown', 'unsupported_language'].includes(test.status) && result.facts.length) passed = false;
    return { id: test.id, expected: test.status, actual: result.status, passed };
  });
  return { name, casesPassed: cases.filter(c => c.passed).length, caseCount: cases.length,
    citationCoverage: { citedFactCount: cited, totalFactCount: facts, ratio: facts ? cited / facts : null },
    sourceTextSupport: { supportedFactCount: supported, totalFactCount: facts, ratio: facts ? supported / facts : null },
    cases };
}
const results = [evaluate('topic-keyword-first-passage-baseline', keywordBaseline), evaluate('reviewed-intent-retrieval-v1', askBharat)];
console.log(JSON.stringify({ corpusVersion, scope: 'Fixed acceptance fixtures; automatic evidence/status checks, not an independent human quality score.', results }, null, 2));
if (results[1].casesPassed !== askBharatCases.length) process.exitCode = 1;
