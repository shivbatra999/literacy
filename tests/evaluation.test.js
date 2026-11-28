import test from "node:test"
import assert from "node:assert/strict"
import { assessLessonPrompt, evaluatePrompt, executeWorkflow, recordLessonCompletion, validateWorkflow } from "../lib/evaluation.ts"
import { appDataSchema, generationRequestSchema } from "../lib/data-schema.ts"
import { challenges, lessons, reference, templates, tracks } from "../lib/content.ts"

test("the published curriculum has the promised complete collections", () => {
  assert.equal(lessons.length, 40)
  assert.equal(tracks.length, 5)
  assert.equal(challenges.length, 24)
  assert.equal(reference.length, 35)
  assert.equal(templates.length, 15)
})

test("learning exports parse with defaults and reject malformed user data", () => {
  const imported = appDataSchema.parse({ completed: ["l1"], xp: 25, streak: 1, lastVisit: "2026-11-28", saved: [], history: [], theme: "dark", reducedMotion: false, fontSize: 14, mode: "simulation" })
  assert.deepEqual(imported.workflows, [])
  assert.equal(imported.xp, 25)
  assert.equal(appDataSchema.safeParse({ ...imported, xp: -1 }).success, false)
  assert.equal(appDataSchema.safeParse({ ...imported, xp: 50 }).success, false)
  assert.equal(appDataSchema.safeParse({ ...imported, completed: ["unknown-lesson"] }).success, false)
  assert.equal(appDataSchema.safeParse({ ...imported, completed: ["l1", "l1"] }).success, false)
  assert.equal(appDataSchema.safeParse({ ...imported, saved: [{ id: "bad", name: "Prompt", prompt: "x".repeat(12_001), category: "test", savedAt: "today" }] }).success, false)
})

test("live generation validates bounded input and supported output formats", () => {
  const valid = { system: "Be precise", prompt: "Summarize this", context: "A short report", outputFormat: "Plain text" }
  assert.equal(generationRequestSchema.safeParse(valid).success, true)
  assert.equal(generationRequestSchema.safeParse({ ...valid, prompt: "" }).success, false)
  assert.equal(generationRequestSchema.safeParse({ ...valid, outputFormat: "HTML with scripts" }).success, false)
  assert.equal(generationRequestSchema.safeParse({ ...valid, context: "x".repeat(12_001) }).success, false)
})

test("prompt critique explains signals from observable wording", () => {
  const signals = evaluatePrompt("Write a short summary for customers using this source. Return bullet points and cite evidence; ask if details are missing.")
  assert.deepEqual(signals.map((signal) => signal.title), ["Clarity", "Context", "Constraints", "Structure", "Reliability"])
  assert.ok(signals.every((signal) => signal.value === 4))
  assert.ok(signals.every((signal) => signal.reason.length > 10))
})

test("prompt critique does not reward length alone", () => {
  const short = evaluatePrompt("Do the thing")
  const long = evaluatePrompt("Please do this thing ".repeat(20))
  assert.deepEqual(short.map((item) => item.value), long.map((item) => item.value))
})

test("lesson checks require a minimum length and at least two observable signals", () => {
  assert.equal(assessLessonPrompt("Write this for customers; include a quote in the output.").pass, false)
  const complete = assessLessonPrompt("Write a summary for customers using the source. Include two evidence quotes in bullet format.")
  assert.equal(complete.pass, true)
  assert.equal(complete.checks.length, 3)
})

test("lesson XP is awarded once and streaks update by practice date", () => {
  const first = recordLessonCompletion({ completed: [], xp: 0, streak: 0, lastVisit: "" }, "l1", 25, "2026-11-28", "2026-11-27")
  assert.deepEqual(first, { completed: ["l1"], xp: 25, streak: 1, lastVisit: "2026-11-28" })
  assert.deepEqual(recordLessonCompletion(first, "l1", 25, "2026-11-28", "2026-11-27"), first)
  const nextDay = recordLessonCompletion(first, "l2", 25, "2026-11-29", "2026-11-28")
  assert.equal(nextDay.streak, 2)
})

test("workflow validation requires input and output boundaries and unique stages", () => {
  assert.deepEqual(validateWorkflow(["Input", "Prompt", "Validation", "Output"]), { valid: true })
  assert.equal(validateWorkflow(["Prompt", "Output"]).valid, false)
  assert.equal(validateWorkflow(["Input", "Prompt", "Prompt", "Output"]).valid, false)
  assert.equal(validateWorkflow(["Input", "Untrusted operation", "Output"]).valid, false)
  assert.equal(validateWorkflow(["Input", ...Array.from({ length: 11 }, (_, i) => `Stage ${i}`), "Output"]).valid, false)
})

test("workflow simulation returns inspectable intermediate values", () => {
  const run = executeWorkflow(["Input", "Classification", "Validation", "Output"], "My invoice payment is due tomorrow")
  assert.equal(run.valid, true)
  assert.equal(run.trace.length, 4)
  assert.equal(run.trace[1].value.includes('"label":"billing"'), true)
  assert.equal(run.trace[2].value.includes('"valid":true'), true)
  assert.equal(run.trace[3].value, run.trace[2].value)
})

test("workflow approval is a pause, not an external action", () => {
  const run = executeWorkflow(["Input", "Human approval", "Output"], "Approve invoice")
  assert.equal(run.valid, true)
  assert.equal(run.trace[1].note, "Approval checkpoint reached; no external action taken")
  assert.equal(run.trace[1].value.includes("awaiting-human-review"), true)
})
