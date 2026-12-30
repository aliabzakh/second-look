import type { Cause } from "../src/shared/types.ts";

/**
 * The simple rule the AI has to beat. The words were picked by reading the sample's own notes,
 * so on those notes this is about as good as a keyword rule can get.
 */
export function rule(note: string): Cause {
  if (/torn|hole|burn|snapped|chip|dent|missing|gone|broken|pulled/i.test(note) && !/nail/i.test(note)) return "damage";
  if (/leak|drip|stain|shuts off|barely|loose|wet|black spots/i.test(note)) return "maintenance";
  return "wear";
}
