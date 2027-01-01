import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { assistantRateLimit } from "@/lib/ratelimit";
import { buildSystemPrompt } from "@/lib/assistant/knowledge";
import { runTool, toolsFor, type Viewer } from "@/lib/assistant/tools";
import { CARD_MARK, encodeCard } from "@/lib/assistant/orderCard";

export const dynamic = "force-dynamic";

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
// ASSISTANT_MODEL lists up to 3 models, comma-separated: free ones first, a paid
// one last. OpenRouter tries them in order, and if the request is refused
// outright (e.g. the free daily limit is used up) we retry on the last one.
const DEFAULT_MODELS = "z-ai/glm-5.3:free,nvidia/nemotron-3.5-lightning:free,anthropic/claude-haiku-5.5";

function modelList() {
  return (process.env.ASSISTANT_MODEL || DEFAULT_MODELS)
    .split(",")
    .map((m) => m.trim())
    .filter(Boolean)
    .slice(0, 3);
}

// After free models refuse us, go straight to the paid fallback for a while
// instead of waiting for the same refusal on every message.
const SKIP_FREE_MS = 10 * 60 * 1000;
let skipFreeUntil = 0;
// Only the latest turns are sent: enough context, fewer tokens, faster replies.
const MAX_HISTORY = 12;
// Most questions need 0 or 1 lookup; this stops a model from looping.
const MAX_TOOL_ROUNDS = 3;

const BodySchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().trim().min(1).max(2000),
      }),
    )
    .min(1)
    .max(50),
});

type ToolCall = { id: string; type: "function"; function: { name: string; arguments: string } };
type ChatMessage =
  | { role: "system" | "user"; content: string }
  | { role: "assistant"; content: string | null; tool_calls?: ToolCall[] }
  | { role: "tool"; tool_call_id: string; content: string };

function plain(message: string, status: number) {
  return new Response(message, {
    status,
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}

class UpstreamError extends Error {
  /** True when nothing was shown to the customer yet, so a retry is safe. */
  beforeOutput: boolean;
  constructor(message: string, beforeOutput: boolean) {
    super(message);
    this.beforeOutput = beforeOutput;
  }
}

type RoundOptions = {
  apiKey: string;
  messages: ChatMessage[];
  tools: ReturnType<typeof toolsFor>;
  allowTools: boolean;
  signal: AbortSignal;
  onText: (text: string) => void;
};

/** Runs one round on the configured models, falling back to the last (paid) one. */
async function streamRound(opts: RoundOptions): Promise<{ text: string; toolCalls: ToolCall[] }> {
  const models = modelList();
  const fallback = models[models.length - 1];
  const hasFallback = models.length > 1;

  if (hasFallback && Date.now() < skipFreeUntil) {
    return streamOnce(opts, { model: fallback });
  }
  try {
    return await streamOnce(opts, hasFallback ? { models } : { model: models[0] });
  } catch (err) {
    if (!hasFallback || !(err instanceof UpstreamError) || !err.beforeOutput || opts.signal.aborted) throw err;
    console.warn(`Assistant: ${err.message}; retrying on ${fallback}`);
    skipFreeUntil = Date.now() + SKIP_FREE_MS;
    return streamOnce(opts, { model: fallback });
  }
}

/**
 * Sends one request to OpenRouter and streams its text through onText.
 * Returns the tool calls the model asked for (empty when it answered directly).
 */
async function streamOnce(
  opts: RoundOptions,
  modelParams: { model: string } | { models: string[] },
): Promise<{ text: string; toolCalls: ToolCall[] }> {
  const res = await fetch(OPENROUTER_URL, {
    method: "POST",
    signal: opts.signal, // stop generating (and paying) if the user closes the chat
    headers: {
      Authorization: `Bearer ${opts.apiKey}`,
      "Content-Type": "application/json",
      "HTTP-Referer": process.env.NEXTAUTH_URL || "https://www.nexabundles.com",
      "X-Title": "NexaBundles Assistant",
    },
    body: JSON.stringify({
      ...modelParams,
      stream: true,
      max_tokens: 600,
      // Route to the provider that starts answering fastest.
      provider: { sort: "latency" },
      tools: opts.tools,
      tool_choice: opts.allowTools ? "auto" : "none",
      messages: opts.messages,
    }),
  });

  if (!res.ok || !res.body) {
    const detail = await res.text().catch(() => "");
    console.error(`Assistant: OpenRouter returned ${res.status}`, detail.slice(0, 500));
    throw new UpstreamError(`OpenRouter returned ${res.status}`, true);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let text = "";
  // Tool calls arrive in pieces, keyed by index.
  const calls: { id: string; name: string; args: string }[] = [];

  outer: while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";

    for (const raw of lines) {
      const line = raw.trim();
      // Lines starting with ":" are keep-alive comments.
      if (!line.startsWith("data:")) continue;
      const data = line.slice(5).trim();
      if (data === "[DONE]") break outer;

      let json;
      try {
        json = JSON.parse(data);
      } catch {
        continue; // ignore a malformed event
      }
      if (json.error) {
        console.error("Assistant: OpenRouter stream error", json.error);
        // Safe to retry only if nothing has been shown or requested yet.
        throw new UpstreamError("OpenRouter stream error", !text && calls.length === 0);
      }
      const delta = json.choices?.[0]?.delta;
      if (!delta) continue;

      if (typeof delta.content === "string" && delta.content) {
        text += delta.content;
        opts.onText(delta.content);
      }
      for (const tc of delta.tool_calls ?? []) {
        const i = typeof tc.index === "number" ? tc.index : calls.length;
        calls[i] ??= { id: "", name: "", args: "" };
        if (tc.id) calls[i].id = tc.id;
        if (tc.function?.name) calls[i].name += tc.function.name;
        if (tc.function?.arguments) calls[i].args += tc.function.arguments;
      }
    }
  }
  await reader.cancel().catch(() => {});

  const toolCalls = calls
    .filter((c) => c && c.name)
    .map((c, i) => ({
      id: c.id || `call_${i}`,
      type: "function" as const,
      function: { name: c.name, arguments: c.args || "{}" },
    }));
  return { text, toolCalls };
}

export async function POST(req: Request) {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    console.error("Assistant: OPENROUTER_API_KEY is not set");
    return plain("The assistant isn't available right now. Please contact WhatsApp support.", 503);
  }

  let body: z.infer<typeof BodySchema>;
  try {
    const parsed = BodySchema.safeParse(await req.json());
    if (!parsed.success) return plain("Invalid message.", 400);
    body = parsed.data;
  } catch {
    return plain("Invalid message.", 400);
  }

  const history = body.messages.slice(-MAX_HISTORY);
  if (history[history.length - 1].role !== "user") return plain("Invalid message.", 400);

  // Who is asking comes ONLY from the session, never from the chat.
  const session = await getServerSession(authOptions);
  const sessionUser = session?.user as { id?: string; name?: string | null; role?: string } | undefined;
  const viewer: Viewer = sessionUser?.id
    ? { id: sessionUser.id, name: sessionUser.name, role: sessionUser.role }
    : null;

  // Rate limit per account when signed in, otherwise per IP address.
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const limitKey = viewer?.id ? `user:${viewer.id}` : `ip:${ip}`;
  try {
    const { success } = await assistantRateLimit.limit(limitKey);
    if (!success) {
      return plain("You're sending messages too fast. Please wait a few minutes and try again.", 429);
    }
  } catch (err) {
    // Don't block customers if Redis is briefly unreachable.
    console.error("Assistant: rate limit check failed", err);
  }

  let systemPrompt: string;
  try {
    systemPrompt = await buildSystemPrompt(viewer);
  } catch (err) {
    console.error("Assistant: could not load site facts", err);
    return plain("The assistant isn't available right now. Please contact WhatsApp support.", 503);
  }

  const tools = toolsFor(viewer);
  const messages: ChatMessage[] = [{ role: "system", content: systemPrompt }, ...history];
  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (t: string) => controller.enqueue(encoder.encode(t));
      let sentAny = false;
      const onText = (t: string) => {
        sentAny = true;
        // Only the server may create order cards, never the model's text.
        send(t.replaceAll(CARD_MARK, ""));
      };

      try {
        for (let round = 0; round <= MAX_TOOL_ROUNDS; round++) {
          // On the last round the model must answer instead of looking up more.
          const { text, toolCalls } = await streamRound({
            apiKey,
            messages,
            tools,
            allowTools: round < MAX_TOOL_ROUNDS,
            signal: req.signal,
            onText,
          });
          if (toolCalls.length === 0) break;

          // Keep any text already shown apart from the answer that follows.
          if (text.trim()) send("\n\n");

          messages.push({ role: "assistant", content: text || null, tool_calls: toolCalls });
          const results = await Promise.all(
            toolCalls.map((tc) => runTool(viewer, tc.function.name, tc.function.arguments)),
          );
          toolCalls.forEach((tc, i) =>
            messages.push({ role: "tool", tool_call_id: tc.id, content: results[i].content }),
          );
          // Order cards go straight to the chat; the model only sees a summary.
          for (const r of results) {
            if (r.card) {
              sentAny = true;
              send(encodeCard(r.card));
            }
          }
        }
        if (!sentAny) send("Sorry, I couldn't find an answer. Please try again or contact WhatsApp support.");
      } catch (err) {
        if (req.signal.aborted) {
          try { controller.close(); } catch {}
          return;
        }
        if (!(err instanceof UpstreamError)) console.error("Assistant: request failed", err);
        send(
          sentAny
            ? "\n\nSorry, something went wrong. Please try again."
            : "The assistant is busy right now. Please try again shortly.",
        );
      }
      controller.close();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no", // stop Nginx from holding the stream back
    },
  });
}
