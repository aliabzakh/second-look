import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { BetaContentBlockParam } from "@anthropic-ai/sdk/resources/beta/messages/messages";
import type { z } from "zod";

export const MODEL = "claude-opus-5-6";

/** Reads .env again each time, so adding a key doesn't need a restart. */
export function aiReady(): boolean {
  if (!process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_AUTH_TOKEN) {
    try {
      process.loadEnvFile(".env");
    } catch {
      // No .env yet. The app says so on screen.
    }
  }
  return Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
}

let client: Anthropic | null = null;

/** Everything the app asks an AI goes through this one shape, so tests can swap it. */
export type Ask = <T extends z.ZodType>(request: {
  schema: T;
  system: string;
  content: string | BetaContentBlockParam[];
}) => Promise<z.infer<T>>;

export const askClaude: Ask = async ({ schema, system, content }) => {
  client ??= new Anthropic({ maxRetries: 4, timeout: 90_000 });
  const reply = await client.beta.messages.parse({
    model: MODEL,
    max_tokens: 8000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system,
    messages: [{ role: "user", content }],
    output_config: { effort: "low", format: betaZodOutputFormat(schema) },
  });
  if (reply.stop_reason !== "end_turn" || !reply.parsed_output) {
    throw new Error(`The AI gave no usable answer (${reply.stop_reason}).`);
  }
  return reply.parsed_output as z.infer<typeof schema>;
};

/** A short message a property manager can act on. */
export function explain(e: unknown): string {
  if (e instanceof Anthropic.AuthenticationError) return "The API key was refused. Check it in .env.";
  if (e instanceof Anthropic.PermissionDeniedError) return "This API key isn’t allowed to use the model.";
  if (e instanceof Anthropic.RateLimitError) return "Too many requests at once. Try again in a minute.";
  if (e instanceof Anthropic.APIConnectionError) return "Couldn’t reach the AI. Check the connection and try again.";
  if (e instanceof Anthropic.APIError) return `The AI service returned an error (${e.status}). ${e.message}`;
  return e instanceof Error ? e.message : "Something went wrong.";
}

/** Runs jobs a few at a time. */
export async function pool<A, B>(list: A[], size: number, job: (a: A) => Promise<B>): Promise<B[]> {
  const out: B[] = new Array(list.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(size, list.length) }, async () => {
      while (next < list.length) {
        const i = next++;
        out[i] = await job(list[i]!);
      }
    }),
  );
  return out;
}
