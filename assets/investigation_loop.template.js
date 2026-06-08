export const meta = {
  name: 'autoinvestigation-loop',
  description: 'Long-running non-ML research: propose → critique → investigate → verify → share, looping until budget/stagnation/sufficient answer',
  phases: [
    { title: 'Propose', detail: 'parallel proposer agents read the shared board and suggest new investigation threads' },
    { title: 'Critique', detail: 'critic panel scores threads for novelty, usefulness and verifiability before spending context' },
    { title: 'Investigate', detail: 'one subagent per surviving thread gathers evidence and extracts claims' },
    { title: 'Verify', detail: 'important claims are checked against stronger or independent evidence' },
    { title: 'Share', detail: 'update FINDINGS.md, CLAIMS.md, CONTRADICTIONS.md, THREADS.md and board.jsonl' },
  ],
}

// ---------------------------------------------------------------------------
// PLACEHOLDERS — the skill substitutes these before running:
//   __RUN_DIR__              absolute path to ~/investigation-runs/<slug>
//   __THREADS_JSON__         seed threads from INVESTIGATION_PLAN.md
//   __MAX_GENERATIONS__      hard cap for this workflow batch
//   __THREADS_PER_GEN__      how many threads survive critique each generation
//   __PROPOSERS__            parallel proposer agents per generation
//   __CRITICS__              peer critics per generation
//   __STAGNATION__           climb the investigation ladder after this many dry generations
//   __SOURCE_BUDGET__        approximate total number of sources/files to inspect
// ---------------------------------------------------------------------------

const RUN_DIR = '__RUN_DIR__'
const SEED_THREADS = __THREADS_JSON__
const MAX_GENERATIONS = __MAX_GENERATIONS__
const K = __THREADS_PER_GEN__
const PROPOSERS = __PROPOSERS__
const CRITICS = __CRITICS__
const STAGNATION = __STAGNATION__
const SOURCE_BUDGET = __SOURCE_BUDGET__

const norm = (s) => (s || '').toLowerCase().replace(/\s+/g, ' ').trim()

const THREAD_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    threads: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        properties: {
          question: { type: 'string', description: 'one concrete investigation question' },
          why: { type: 'string', description: 'why this thread may change the final answer' },
          source_targets: { type: 'string', description: 'sources/files/search angles to inspect' },
          expected_evidence: { type: 'string', description: 'what evidence would resolve this thread' },
          reframe_level: { type: 'string', description: 'narrow | orthogonal | structural' },
        },
        required: ['question', 'why', 'source_targets'],
      },
    },
  },
  required: ['threads'],
}

const CRITIQUE_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    verdicts: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        properties: {
          id: { type: 'string' },
          score: { type: 'number', description: '0-10 expected value of investigating this thread' },
          novel: { type: 'boolean', description: 'false if it duplicates prior work on the board' },
          verifiable: { type: 'boolean', description: 'can the thread produce checkable evidence?' },
          reason: { type: 'string' },
        },
        required: ['id', 'score', 'novel', 'verifiable'],
      },
    },
  },
  required: ['verdicts'],
}

const RESULT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    thread_id: { type: 'string' },
    useful: { type: 'boolean', description: 'did this thread materially improve the answer?' },
    confidence_gain: { type: 'number', description: '0-10 subjective improvement in answer confidence or coverage' },
    summary: { type: 'string', description: 'compact summary of what was learned' },
    claims: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        properties: {
          claim: { type: 'string' },
          confidence: { type: 'string', description: 'high | medium | low | unknown' },
          sources: { type: 'string', description: 'compact source references, URLs, file paths, or citations' },
          caveat: { type: 'string' },
        },
        required: ['claim', 'confidence', 'sources'],
      },
    },
    evidence: {
      type: 'array',
      description: 'atomic evidence records to append to EVIDENCE.jsonl',
      items: {
        type: 'object',
        additionalProperties: false,
        properties: {
          evidence_id: { type: 'string' },
          relation: { type: 'string', description: 'supports | contradicts | context | source-note' },
          source_type: { type: 'string', description: 'repo_file | docs | paper | benchmark | issue | release | web | standard | dataset | other' },
          source: { type: 'string', description: 'URL, file path, paper id, issue URL, etc.' },
          locator: { type: 'string', description: 'line range, section, page, commit/tag, timestamp, or empty' },
          quote_or_summary: { type: 'string' },
          supports_or_contradicts: { type: 'string', description: 'claim id or compact claim text' },
        },
        required: ['relation', 'source_type', 'source', 'quote_or_summary'],
      },
    },
    sources_inspected: {
      type: 'array',
      description: 'unique source URLs/files/papers/repo files actually inspected',
      items: { type: 'string' },
    },
    contradictions: {
      type: 'array',
      items: { type: 'string' },
    },
    open_questions: {
      type: 'array',
      items: { type: 'string' },
    },
    error: { type: ['string', 'null'] },
  },
  required: ['thread_id', 'useful', 'confidence_gain', 'summary', 'claims'],
}

const VERIFY_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    thread_id: { type: 'string' },
    verified_claims: { type: 'number' },
    downgraded_claims: { type: 'number' },
    unresolved_contradictions: { type: 'number' },
    note: { type: 'string' },
    trustworthy: { type: 'boolean', description: 'true if central claims are adequately supported' },
  },
  required: ['thread_id', 'verified_claims', 'downgraded_claims', 'unresolved_contradictions', 'trustworthy'],
}

const seen = new Set()
const board = []
let dryRounds = 0
let stagnant = 0
let sourcesUsed = 0

function boardSummary() {
  const recent = board.slice(-12).map((b) => `- ${b.thread_id}: ${b.summary}`).join('\n')
  return recent || 'No completed threads yet.'
}

function triedSummary() {
  const items = [...seen].slice(-30).map((s) => `- ${s}`).join('\n')
  return items || 'No prior thread questions recorded.'
}

function investigatePrompt(gen, thread) {
  return [
    `You are investigating one bounded research thread in ${RUN_DIR}.`,
    `Read TASK.md, SOURCE_PLAN.md, INVESTIGATION_PLAN.md, BUDGET.md, FINDINGS.md, CLAIMS.md, EVIDENCE.jsonl, HYPOTHESES.md and CONTRADICTIONS.md before acting.`,
    `Do not dump full sources into your reply; extract claims, atomic evidence records, and caveats.`,
    `Generation ${gen}, thread ${thread.id}: ${thread.question}`,
    `Why it matters: ${thread.why || ''}`,
    `Source targets: ${thread.source_targets || ''}`,
    `Expected evidence: ${thread.expected_evidence || ''}`,
    `Return only the structured result, including sources_inspected and evidence records for central claims.`,
  ].join('\n')
}

function verifyPrompt(gen, thread, result) {
  return [
    `Verify the important claims from thread ${thread.id} in ${RUN_DIR}.`,
    `Thread summary: ${result.summary}`,
    `Claims JSON: ${JSON.stringify(result.claims || [])}`,
    `Evidence JSON: ${JSON.stringify(result.evidence || [])}`,
    `Check central, surprising, numerical, recent, or decision-relevant claims.`,
    `Prefer primary sources, independent corroboration, date/version checks, and counter-evidence search.`,
    `Downgrade claims when evidence is weak or contradictory.`,
    `Return only the structured verification result.`,
  ].join('\n')
}

async function runThreads(gen, threads) {
  const results = await pipeline(
    threads,
    (thread) => agent(investigatePrompt(gen, thread), { label: `g${gen}/thread:${thread.id}`, phase: 'Investigate', schema: RESULT_SCHEMA }),
    (result, thread) => {
      if (!result || !result.useful || !result.claims || result.claims.length === 0) return result
      return agent(verifyPrompt(gen, thread, result), { label: `g${gen}/verify:${thread.id}`, phase: 'Verify', schema: VERIFY_SCHEMA })
        .then((v) => ({ ...result, verification: v }))
    },
  )
  return results.filter(Boolean)
}

function ingest(gen, results) {
  let useful = false
  for (const r of results) {
    const trustworthy = !r.verification || r.verification.trustworthy
    board.push({
      gen,
      thread_id: r.thread_id,
      useful: r.useful,
      trustworthy,
      confidence_gain: r.confidence_gain || 0,
      summary: r.summary,
      claims: (r.claims || []).length,
      evidence: (r.evidence || []).length,
      sources_inspected: (r.sources_inspected || []).length,
      contradictions: (r.contradictions || []).length + (r.verification?.unresolved_contradictions || 0),
    })
    if (r.useful && trustworthy && (r.confidence_gain || 0) >= 3) useful = true
  }
  return useful
}

log(`autoinvestigation loop: seed=${SEED_THREADS.length}, max_gen=${MAX_GENERATIONS}, K=${K}, proposers=${PROPOSERS}, critics=${CRITICS}, source_budget=${SOURCE_BUDGET}`)

SEED_THREADS.forEach((t, i) => {
  const question = norm(t.question || t.title || `seed-${i}`)
  seen.add(question)
  if (!t.id) t.id = `g0-${i}`
})

ingest(0, await runThreads(0, SEED_THREADS))
await agent(
  [
    `Record generation 0 in ${RUN_DIR}.`,
    `Append board updates to board.jsonl. Append atomic evidence to EVIDENCE.jsonl. Update FINDINGS.md, CLAIMS.md, HYPOTHESES.md, CONTRADICTIONS.md, THREADS.md and BUDGET.md.`,
    `Results JSON: ${JSON.stringify(board.filter((b) => b.gen === 0))}`,
  ].join('\n'),
  { label: 'g0/share', phase: 'Share' },
)

let gen = 1
while (gen < MAX_GENERATIONS && dryRounds < 2 && sourcesUsed < SOURCE_BUDGET) {
  const rung = stagnant < STAGNATION ? 'narrow' : stagnant < 2 * STAGNATION ? 'orthogonal' : 'structural'
  const N = Math.max(2, Math.ceil((K * 1.5) / PROPOSERS))

  const proposePrompt = (p) => [
    `You are proposer #${p} for generation ${gen} of a non-ML investigation in ${RUN_DIR}.`,
    `Read FINDINGS.md, CLAIMS.md, CONTRADICTIONS.md, THREADS.md and SOURCE_PLAN.md.`,
    `Current board summary:\n${boardSummary()}`,
    `Already tried questions:\n${triedSummary()}`,
    rung === 'narrow'
      ? `Propose ${N} narrow verification or evidence-gathering threads that would strengthen or weaken the current answer.`
      : rung === 'orthogonal'
        ? `The current line is stale. Propose ${N} threads using orthogonal source families or different angles.`
        : `The investigation is stuck. Propose ${N} structural reframes: competing explanations, alternative taxonomies, different comparison axes, or a better decomposition of the question.`,
    `Each thread must be concrete, source-targeted and non-redundant.`,
  ].join('\n')

  const batches = await parallel(
    Array.from({ length: PROPOSERS }, (_, p) => () =>
      agent(proposePrompt(p), { label: `g${gen}/propose:${p}`, phase: 'Propose', schema: THREAD_SCHEMA })),
  )

  const candidates = []
  for (const b of batches.filter(Boolean)) {
    for (const t of b.threads || []) {
      const key = norm(t.question)
      if (!key || seen.has(key)) continue
      seen.add(key)
      candidates.push({ ...t, id: `g${gen}-${candidates.length}` })
    }
  }

  if (!candidates.length) {
    log(`gen ${gen}: no fresh candidate threads at rung=${rung}`)
    if (rung === 'structural') dryRounds++
    stagnant++
    gen++
    continue
  }

  const critiquePrompt = (c) => [
    `You are critic #${c} for generation ${gen} of a non-ML investigation in ${RUN_DIR}.`,
    `Score candidate threads before context/source budget is spent.`,
    `Reject duplicates, vague questions, unverifiable claims, and threads unlikely to change the answer.`,
    `Use FINDINGS.md, CLAIMS.md, CONTRADICTIONS.md and THREADS.md as the record of prior work.`,
    `Candidates JSON: ${JSON.stringify(candidates.map((t) => ({ id: t.id, question: t.question, why: t.why, source_targets: t.source_targets })))}`,
  ].join('\n')

  const panels = await parallel(
    Array.from({ length: CRITICS }, (_, c) => () =>
      agent(critiquePrompt(c), { label: `g${gen}/critique:${c}`, phase: 'Critique', schema: CRITIQUE_SCHEMA })),
  )

  const agg = {}
  for (const panel of panels.filter(Boolean)) {
    for (const v of panel.verdicts || []) {
      const a = agg[v.id] || (agg[v.id] = { sum: 0, n: 0, novel: 0, verifiable: 0 })
      a.sum += v.score || 0
      a.n += 1
      if (v.novel) a.novel += 1
      if (v.verifiable) a.verifiable += 1
    }
  }

  const survivors = candidates
    .map((t) => ({ t, a: agg[t.id] }))
    .filter(({ a }) => a && a.n && a.sum / a.n >= 6 && a.novel * 2 >= a.n && a.verifiable * 2 >= a.n)
    .sort((x, y) => y.a.sum / y.a.n - x.a.sum / x.a.n)
    .slice(0, K)
    .map(({ t }) => t)

  log(`gen ${gen}: ${candidates.length} proposed → ${survivors.length} survive critique (rung=${rung})`)
  if (!survivors.length) {
    if (rung === 'structural') dryRounds++
    stagnant++
    gen++
    continue
  }

  const results = await runThreads(gen, survivors)
  const resultSources = results.reduce((n, r) => n + new Set(r.sources_inspected || []).size, 0)
  sourcesUsed += resultSources || survivors.length
  const useful = ingest(gen, results)
  stagnant = useful ? 0 : stagnant + 1
  dryRounds = useful ? 0 : dryRounds

  await agent(
    [
      `Record generation ${gen} in ${RUN_DIR}.`,
      `Append board updates to board.jsonl. Append atomic evidence to EVIDENCE.jsonl. Update FINDINGS.md, CLAIMS.md, HYPOTHESES.md, CONTRADICTIONS.md, THREADS.md and BUDGET.md.`,
      `Maintain a Next levers section for unresolved or reframed research directions.`,
      `Results JSON: ${JSON.stringify(board.filter((b) => b.gen === gen))}`,
      useful ? `This generation materially improved the answer.` : `No major improvement; stagnation=${stagnant}.`,
    ].join('\n'),
    { label: `g${gen}/share`, phase: 'Share' },
  )

  gen++
}

const stop = sourcesUsed >= SOURCE_BUDGET ? 'source_budget' : dryRounds >= 2 ? 'converged' : 'batch_end'
log(`autoinvestigation loop done after ${gen} generations (stop=${stop})`)

return {
  generations: gen,
  stop_reason: stop,
  relaunch: stop === 'batch_end',
  board,
  useful_threads: board.filter((b) => b.useful && b.trustworthy),
  unresolved: board.filter((b) => b.contradictions > 0),
}
