const isText = (value) => typeof value === 'string' && value.trim().length > 0;

function isTextList(value) {
  return Array.isArray(value) && [...value].every(isText);
}

export function align(input, previous) {
  const { goal, criteria, risk, delivery, questions = [], decisions = [] } = input ?? {};
  if (!isText(goal) || !isTextList(criteria) || criteria.length === 0) {
    throw new TypeError('Alignment requires a goal and at least one acceptance criterion');
  }
  if (!['low', 'high'].includes(risk) || !['local', 'git'].includes(delivery)) {
    throw new TypeError('Alignment requires a valid risk and delivery mode');
  }

  const previousQuestions = previous?.questions ?? [];
  if (!isTextList(questions) || !isTextList(previousQuestions)) {
    throw new TypeError('Alignment questions must be nonempty strings');
  }
  const previousDecisions = previous?.decisions ?? [];
  if (!Array.isArray(decisions) || !Array.isArray(previousDecisions)) {
    throw new TypeError('Alignment decisions must be arrays');
  }

  const answers = new Map();
  for (const decision of [...previousDecisions, ...decisions]) {
    const { question, answer } = decision ?? {};
    if (!isText(question) || !isText(answer)) {
      throw new TypeError('Alignment decisions require a nonempty question and answer');
    }
    if (answers.has(question) && answers.get(question) !== answer) {
      throw new Error(`Conflicting answers for alignment question: ${question}`);
    }
    answers.set(question, answer);
  }

  const pending = [...new Set([...previousQuestions, ...questions])]
    .filter((question) => !answers.has(question));
  const analysis=input.requiresAnalysis ?? previous?.requiresAnalysis ?? false;
  if (typeof analysis!=='boolean') throw Error('Invalid analysis flag');
  return {
    goal,
    criteria: [...criteria],
    risk,
    delivery,
    ...(analysis?{requiresAnalysis:true}:{}),
    route: risk === 'low' && !analysis ? 'short' : 'full',
    questions: pending,
    decisions: [...answers].map(([question, answer]) => ({ question, answer })),
    status: pending.length === 0 ? 'READY' : 'BLOCKED',
  };
}
