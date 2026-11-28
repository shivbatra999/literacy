import { generateText } from "ai"
import { generationRequestSchema } from "@/lib/data-schema"

export const runtime = "nodejs"
export const maxDuration = 60

const requestWindowMs = 60_000
const requestLimit = 10
const requestsByAddress = new Map<string, { count: number; resetAt: number }>()

function isRateLimited(address: string, now = Date.now()) {
  for (const [key, entry] of requestsByAddress) {
    if (entry.resetAt <= now) requestsByAddress.delete(key)
  }
  const current = requestsByAddress.get(address)
  if (!current || current.resetAt <= now) {
    requestsByAddress.set(address, { count: 1, resetAt: now + requestWindowMs })
    return false
  }
  if (current.count >= requestLimit) return true
  current.count += 1
  return false
}

async function readBoundedJson(request: Request) {
  const maxBytes = 24_000
  const declaredLength = Number(request.headers.get("content-length") ?? 0)
  if (declaredLength > maxBytes || !request.body) return null

  const reader = request.body.getReader()
  const chunks: Uint8Array[] = []
  let totalBytes = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      totalBytes += value.byteLength
      if (totalBytes > maxBytes) {
        await reader.cancel()
        return null
      }
      chunks.push(value)
    }
  } finally {
    reader.releaseLock()
  }

  const bytes = new Uint8Array(totalBytes)
  let offset = 0
  for (const chunk of chunks) {
    bytes.set(chunk, offset)
    offset += chunk.byteLength
  }
  return JSON.parse(new TextDecoder().decode(bytes)) as unknown
}

export async function POST(request: Request) {
  const address = request.headers.get("x-real-ip") ?? "unknown"
  if (isRateLimited(address)) {
    return Response.json({ error: "Too many requests. Wait a minute before trying again." }, { status: 429 })
  }

  try {
    let raw: unknown
    try {
      raw = await readBoundedJson(request)
    } catch {
      return Response.json({ error: "Request body must be valid JSON." }, { status: 400 })
    }
    if (!raw) return Response.json({ error: "Request is empty or too large." }, { status: 413 })
    const parsed = generationRequestSchema.safeParse(raw)
    if (!parsed.success) return Response.json({ error: "Check that the prompt and output format are valid." }, { status: 400 })

    const { system, prompt, context, outputFormat } = parsed.data
    const result = await generateText({
      model: "openai/gpt-4.1-mini",
      system: system || "You are a precise, helpful assistant. Be clear about uncertainty.",
      prompt: [
        `User instruction:\n${prompt}`,
        context ? `Context and input:\n${context}` : "",
        `Requested output format: ${outputFormat}`,
      ].filter(Boolean).join("\n\n"),
      maxOutputTokens: 700,
      abortSignal: AbortSignal.timeout(45_000),
    })

    return Response.json({ text: result.text, model: result.response.modelId })
  } catch (error) {
    const authenticationFailure = error instanceof Error && error.name === "GatewayAuthenticationError"
    console.error("[v0] Live generation failed:", error instanceof Error ? error.name : "Unknown error")
    const message = authenticationFailure
      ? "Live AI needs an authenticated Vercel AI Gateway runtime. Your draft is still on this device; use a Vercel preview or deployment, or switch to Simulation."
      : "Live generation is unavailable right now. Your draft is still on this device; try again or switch to Simulation."
    return Response.json({ error: message }, { status: authenticationFailure ? 503 : 502 })
  }
}
