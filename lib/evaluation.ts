export type PromptSignal = { title: string; value: number; reason: string }

const wordCount = (text: string) => text.trim().split(/\s+/).filter(Boolean).length

export function evaluatePrompt(text: string): PromptSignal[] {
  const checks = [
    { title: "Clarity", pattern: /\b(write|summarize|extract|classify|explain|compare|create|identify|analyze|review|translate|draft|return|list|find|build)\b/i, positive: "A recognizable action makes the task easier to interpret.", negative: "Name the action the model should take." },
    { title: "Context", pattern: /\b(for|about|given|using|audience|customer|source|context|situation|team|user)\b/i, positive: "The wording signals a use case or source.", negative: "Add who this is for or what material it should use." },
    { title: "Constraints", pattern: /\b(do not|don't|only|must|avoid|under|exactly|if|when|limit)\b/i, positive: "At least one boundary or condition is explicit.", negative: "Add a boundary or describe what to do when details are missing." },
    { title: "Structure", pattern: /\b(format|json|bullet|table|subject|include|return|output|structure|list)\b/i, positive: "The expected response shape is signaled.", negative: "Say what a usable answer should look like." },
    { title: "Reliability", pattern: /\b(evidence|source|uncertain|ask|cite|verify|guess|unknown|quote|support)\b/i, positive: "The prompt contains a cue for evidence or uncertainty.", negative: "Specify how to handle uncertainty or unsupported claims." },
  ]
  return checks.map(({ title, pattern, positive, negative }) => ({ title, value: pattern.test(text) ? 4 : 1, reason: pattern.test(text) ? positive : negative }))
}

export function assessLessonPrompt(text: string) {
  const checks = [
    { text: "A specific action is named", pass: /\b(write|summarize|extract|classify|explain|compare|create|identify|analyze|review|draft|return|list|find|build)\b/i.test(text) },
    { text: "Context or audience is included", pass: /\b(for|using|given|customer|audience|source|context|team|user|based on)\b/i.test(text) },
    { text: "An observable requirement is included", pass: /\b(must|include|only|under|format|bullet|table|json|evidence|quote|if|do not|don't|ask)\b/i.test(text) },
  ]
  const enoughWords = wordCount(text) >= 12
  const pass = enoughWords && checks.filter((check) => check.pass).length >= 2
  const message = pass
    ? "Your instruction gives the model a clear action and useful guardrails. Review the criteria, then refine it as you like."
    : !enoughWords
      ? "Add enough detail to show the task, context, and a success condition. There is no single right wording."
      : "The task is underway. Add a clearer audience or source and at least one checkable requirement."
  return { pass, enoughWords, checks, message }
}

export type LessonProgress = { completed: string[]; xp: number; streak: number; lastVisit: string }
export function recordLessonCompletion(progress: LessonProgress, lessonId: string, xp: number, date: string, yesterday: string): LessonProgress {
  if (progress.completed.includes(lessonId)) return progress
  return {
    completed: [...progress.completed, lessonId],
    xp: progress.xp + xp,
    streak: progress.lastVisit === date ? progress.streak : progress.lastVisit === yesterday ? progress.streak + 1 : 1,
    lastVisit: date,
  }
}

export type WorkflowCheck = { valid: true } | { valid: false; reason: string }
export function validateWorkflow(steps: string[]): WorkflowCheck {
  const allowed = new Set(["Input", "Prompt", "Document retrieval", "Summarization", "Information extraction", "Classification", "Validation", "Data transformation", "Calculation", "Conditional decision", "Human approval", "Output"])
  if (steps.length < 2 || steps.length > allowed.size || steps[0] !== "Input" || steps.at(-1) !== "Output") {
    return { valid: false, reason: "Keep one Input first and one Output last, with no more than ten processing steps." }
  }
  if (steps.some((step) => !allowed.has(step))) return { valid: false, reason: "This sequence contains an unsupported operation." }
  if (new Set(steps).size !== steps.length) return { valid: false, reason: "Remove duplicate steps to avoid an ambiguous or circular sequence." }
  return { valid: true }
}

export function simulateWorkflowStep(step: string, input: string) {
  const sampleInvoice = { invoice: "INV-2048", vendor: "Northstar Supply", total: 1284.5, currency: "USD", due: "2026-12-15" }
  switch (step) {
    case "Input": return { value: input, note: "Sample text received" }
    case "Prompt": {
      const excerpt = input.match(/\[Retrieved excerpt: ([^\]]+)\]/)?.[1]
      return excerpt
        ? { value: `Answer using only the retrieved evidence: ${excerpt}`, note: "Answer grounded in the retrieved sample; no outside facts added" }
        : { value: input.trim(), note: "Instruction applied to supplied example" }
    }
    case "Document retrieval": return { value: `${input}\n\n[Retrieved excerpt: Service maintenance is scheduled for Sunday, 02:00–03:00 UTC. No data will be lost.]`, note: "One relevant predefined excerpt selected" }
    case "Summarization": {
      const excerpt = input.match(/\[Retrieved excerpt: ([^\]]+)\]/)?.[1] ?? input
      const summary = excerpt.length > 240 ? `${excerpt.slice(0, 237).trimEnd()}…` : excerpt
      return { value: `Summary: ${summary}`, note: "Extractive summary kept within a short character budget" }
    }
    case "Information extraction": {
      const invoice = input.match(/\bINV-\d+\b/i)?.[0] ?? sampleInvoice.invoice
      const amount = input.match(/(?:\$|USD\s*)([\d,]+(?:\.\d{1,2})?)/i)?.[1]?.replaceAll(",", "")
      const vendor = input.match(/\b(?:vendor|from)\s*:?\s*([A-Z][\w& -]{1,40})/i)?.[1]?.trim()
      const extracted = { ...sampleInvoice, invoice, vendor: vendor ?? sampleInvoice.vendor, total: amount ? Number(amount) : sampleInvoice.total }
      return { value: JSON.stringify(extracted, null, 2), note: "Invoice fields extracted from the supplied text with explicit sample fallbacks" }
    }
    case "Classification": {
      const lower = input.toLowerCase()
      const label = /invoice|payment|refund|billing|charge/.test(lower) ? "billing" : /login|sign.?in|access|password/.test(lower) ? "access" : /crash|outage|incident|latency|error|failed/.test(lower) ? "incident" : "other"
      return { value: JSON.stringify({ label, evidence: input.slice(0, 100) }), note: `Sample classified as ${label}` }
    }
    case "Validation": {
      let isStructured = true
      try { JSON.parse(input) } catch { isStructured = false }
      const valid = input.trim().length > 0
      return { value: JSON.stringify({ valid, structured: isStructured, checked: input.trim().length ? "non-empty sample" : "required input" }), note: valid ? isStructured ? "Non-empty structured example validated" : "Non-empty text example validated" : "Example validation found an empty value" }
    }
    case "Data transformation": return { value: input.trim().replace(/\s+/g, " "), note: "Whitespace normalized in sample" }
    case "Calculation": {
      const amount = input.match(/(?:\$|USD\s*)([\d,]+(?:\.\d{1,2})?)/i)?.[1]?.replaceAll(",", "")
      const subtotal = amount ? Number(amount) : sampleInvoice.total
      const tax = Math.round(subtotal * 0.0875 * 100) / 100
      return { value: JSON.stringify({ subtotal, tax, total: Math.round((subtotal + tax) * 100) / 100, currency: "USD" }), note: amount ? "Tax calculated from the amount in the supplied example" : "Tax calculated from the fixed invoice sample" }
    }
    case "Conditional decision": {
      const requiresReview = /refund|chargeback|urgent|critical|breach|overdue/i.test(input) || Number(input.match(/(?:\$|USD\s*)([\d,]+)/i)?.[1]?.replaceAll(",", "") ?? 0) > 1000
      return { value: JSON.stringify({ decision: requiresReview ? "review" : "standard", reason: requiresReview ? "Sample matched an explicit review condition" : "No review condition matched the sample" }), note: `Example routed to the ${requiresReview ? "review" : "standard"} branch` }
    }
    case "Human approval": return { value: JSON.stringify({ status: "awaiting-human-review", actionTaken: false }), note: "Approval checkpoint reached; no external action taken" }
    case "Output": return { value: input, note: "Example output ready" }
    default: return { value: input, note: "Unknown step passed through unchanged" }
  }
}

export function executeWorkflow(steps: string[], input: string) {
  const check = validateWorkflow(steps)
  if (!check.valid) return { valid: false as const, reason: check.reason, trace: [] as { step: string; value: string; note: string }[] }
  let value = input
  const trace = steps.map((step) => {
    const result = simulateWorkflowStep(step, value)
    value = result.value
    return { step, value, note: result.note }
  })
  return { valid: true as const, trace, output: value }
}
