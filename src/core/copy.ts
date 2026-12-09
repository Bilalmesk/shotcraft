/**
 * Copywriting formulas for store screenshots — inspiration for the AI-agent
 * workflow and the inspector's "Copy ideas" menu. Based on ASO best practices.
 */

export interface CopyFormula {
  id: string;
  label: string;
  template: string;
  example: string;
}

export const COPY_FORMULAS: CopyFormula[] = [
  { id: "outcome", label: "Outcome", template: "[Verb] [thing] in [time]", example: "Track every train, live" },
  { id: "pain", label: "Pain killer", template: "No more [pain point]", example: "No more missed connections" },
  { id: "proof", label: "Social proof", template: "Join [number]+ [people] who [benefit]", example: "Join 2M+ travelers who never wait" },
  { id: "speed", label: "Speed", template: "[Action] in seconds", example: "Book in seconds" },
  { id: "exclusive", label: "Exclusive", template: "Only on [App Name]", example: "Only on Trailhead" },
  { id: "contrast", label: "Before/after", template: "From [before] to [after]", example: "From chaos to clarity" },
  { id: "question", label: "Question", template: "What if [ideal state]?", example: "What if planning felt effortless?" },
  { id: "command", label: "Command", template: "[Verb] [object] [context]", example: "Master your money" },
  { id: "number", label: "Numbered", template: "[N] ways to [benefit]", example: "7 ways to deepen focus" },
  { id: "ai", label: "AI angle", template: "AI that [concrete task]", example: "AI that writes your first draft" }
];

export const EYEBROW_IDEAS = [
  "NEW", "FEATURED", "AI-POWERED", "LOVED BY USERS", "4.9★ RATED",
  "FAST", "PRIVATE", "OFFLINE", "FREE FOREVER", "V2.0", "EDITOR'S CHOICE"
];

/** Per-slide narrative arc for a 5-slide deck. */
export const DECK_ARC = [
  { role: "hook", guidance: "The promise. One outcome, bold type." },
  { role: "problem", guidance: "The pain your app removes." },
  { role: "solution", guidance: "The core feature in action." },
  { role: "proof", guidance: "Social proof, ratings, or results." },
  { role: "cta", guidance: "Close with the brand and the ask." }
];
