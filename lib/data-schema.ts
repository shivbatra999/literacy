import { z } from "zod"
import { lessons } from "./content.ts"

export const generationRequestSchema = z.object({
  system: z.string().max(2_000),
  prompt: z.string().trim().min(1).max(8_000),
  context: z.string().max(12_000),
  outputFormat: z.enum(["Concise email", "Bullet points", "JSON", "Plain text"]),
})

const savedItemSchema = z.object({
  id: z.string().min(1).max(100),
  name: z.string().max(200),
  prompt: z.string().max(12000),
  category: z.string().max(80),
  savedAt: z.string().max(80),
  favorite: z.boolean().optional(),
})

export const appDataSchema = z.object({
  completed: z.array(z.string().max(120)).max(40),
  xp: z.number().int().min(0).max(1_000_000),
  streak: z.number().int().min(0).max(100_000),
  lastVisit: z.string().max(20),
  saved: z.array(savedItemSchema).max(500),
  workflows: z.array(savedItemSchema).max(200).default([]),
  history: z.array(z.string().max(300)).max(100),
  theme: z.enum(["light", "dark", "system"]),
  reducedMotion: z.boolean(),
  fontSize: z.number().int().min(12).max(20),
  mode: z.enum(["simulation", "live"]),
}).superRefine((data, ctx) => {
  const knownLessonIds = new Set(lessons.map((lesson) => lesson.id))
  const uniqueCompleted = new Set(data.completed)
  if (uniqueCompleted.size !== data.completed.length || data.completed.some((id) => !knownLessonIds.has(id))) {
    ctx.addIssue({ code: "custom", path: ["completed"], message: "Completed lessons must be unique, valid lesson IDs." })
  }
  const earnedXp = lessons.filter((lesson) => uniqueCompleted.has(lesson.id)).reduce((total, lesson) => total + lesson.xp, 0)
  if (data.xp !== earnedXp) {
    ctx.addIssue({ code: "custom", path: ["xp"], message: "XP must match the completed lessons." })
  }
})

export type AppDataRecord = z.infer<typeof appDataSchema>
