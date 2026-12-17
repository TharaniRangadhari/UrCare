// Safety triage rules.
//
// PLACEHOLDER RULES FOR THE UI PROTOTYPE. The real stop list is written and
// signed off by the medical director (plan: 2 Design / 3 Build). These are
// fixed rules, not an AI guess, and every rule needs a unit test. Move this to
// the backend so it cannot be bypassed from the browser, and keep a copy here
// only for instant feedback.

export type TriageOutcome =
  | { stop: false }
  | {
      stop: true;
      kind: "emergency" | "mental-health" | "in-person";
      ruleId: string;
      title: string;
      message: string;
    };

export interface TriageInput {
  symptoms: string;
  ageMonths?: number;
  pregnant?: boolean;
  checked: string[]; // ids from redFlagQuestions
}

export const redFlagQuestions = [
  { id: "chest-pain", label: "Chest pain, pressure or tightness" },
  { id: "breathing", label: "Severe difficulty breathing" },
  { id: "stroke", label: "Face drooping, arm weakness or slurred speech" },
  { id: "bleeding", label: "Heavy bleeding that will not stop" },
  { id: "unconscious", label: "Fainting, seizure or hard to wake" },
  { id: "self-harm", label: "Thoughts of ending my life or harming myself" },
  { id: "injury", label: "A serious injury, burn or possible broken bone" },
] as const;

const emergencyPhrases: { ruleId: string; patterns: RegExp[] }[] = [
  {
    ruleId: "chest-pain",
    patterns: [/chest\s*(pain|pressure|tight)/i, /crushing/i, /heart attack/i],
  },
  {
    ruleId: "breathing",
    patterns: [
      /can'?t\s*breathe/i,
      /cannot\s*breathe/i,
      /hard\s*to\s*breathe/i,
      /struggling\s*to\s*breathe/i,
      /short(ness)?\s*of\s*breath/i,
    ],
  },
  { ruleId: "stroke", patterns: [/slurred/i, /face\s*droop/i, /stroke/i] },
  { ruleId: "unconscious", patterns: [/seizure/i, /fit(ting)?\b/i, /unconscious/i, /passed out/i] },
  { ruleId: "anaphylaxis", patterns: [/throat\s*(closing|swelling)/i, /anaphyla/i] },
];

const mentalHealthPhrases = [
  /suicid/i,
  /end(ing)?\s*my\s*life/i,
  /kill\s*myself/i,
  /harm(ing)?\s*myself/i,
  /don'?t\s*want\s*to\s*live/i,
];

const pregnancyBleeding = /bleed/i;

export function runTriage(input: TriageInput): TriageOutcome {
  const text = input.symptoms ?? "";

  // Mental health crisis first: calm message, no booking, no AI reply.
  if (
    input.checked.includes("self-harm") ||
    mentalHealthPhrases.some((p) => p.test(text))
  ) {
    return {
      stop: true,
      kind: "mental-health",
      ruleId: "mental-health-crisis",
      title: "You don't have to go through this alone",
      message:
        "If you are in danger right now, call 111. You can call or text 1737 any time, day or night, to talk with a trained counsellor. It's free.",
    };
  }

  const checkedEmergency = input.checked.find((c) => c !== "self-harm");
  if (checkedEmergency) {
    return emergency(checkedEmergency);
  }

  for (const rule of emergencyPhrases) {
    if (rule.patterns.some((p) => p.test(text))) return emergency(rule.ruleId);
  }

  if (input.pregnant && pregnancyBleeding.test(text)) {
    return {
      stop: true,
      kind: "emergency",
      ruleId: "pregnancy-bleeding",
      title: "Please get urgent care now",
      message:
        "Bleeding in pregnancy needs to be checked in person straight away. Call your midwife or LMC now. If bleeding is heavy or you feel faint, call 111.",
    };
  }

  if (input.ageMonths !== undefined && input.ageMonths < 6) {
    return {
      stop: true,
      kind: "in-person",
      ruleId: "infant-under-6-months",
      title: "Babies under 6 months need to be seen in person",
      message:
        "We can't safely assess babies under 6 months online. Call Healthline on 0800 611 116 for free advice any time, or contact your GP or Plunket. If your baby is floppy, hard to wake or struggling to breathe, call 111.",
    };
  }

  return { stop: false };
}

function emergency(ruleId: string): TriageOutcome {
  return {
    stop: true,
    kind: "emergency",
    ruleId,
    title: "This needs urgent care, not an online consult",
    message:
      "Based on what you've told us, please call 111 now or go to your nearest emergency department. Don't wait for an online appointment.",
  };
}
