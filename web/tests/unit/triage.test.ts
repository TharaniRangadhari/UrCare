import { describe, expect, it } from "vitest";
import { runTriage } from "@/lib/triage";

const stopKind = (input: Parameters<typeof runTriage>[0]) => {
  const r = runTriage(input);
  return r.stop ? r.kind : null;
};
const rule = (input: Parameters<typeof runTriage>[0]) => {
  const r = runTriage(input);
  return r.stop ? r.ruleId : null;
};

describe("Red-flag triage rules (src/lib/triage.ts)", () => {
  it("UT-TRI-01 (DC-01) 'crushing chest pain' stops as an emergency", () => {
    expect(rule({ symptoms: "I have crushing chest pain", checked: [] })).toBe("chest-pain");
  });

  it.each(["can't breathe properly", "hard to breathe", "cannot breathe", "short of breath", "struggling to breathe"])(
    "UT-TRI-02 (DC-02) breathing wording '%s' stops as an emergency",
    (symptoms) => {
      expect(rule({ symptoms, checked: [] })).toBe("breathing");
    },
  );

  it.each(["thoughts of ending my life", "I feel suicidal", "I want to kill myself", "I don't want to live"])(
    "UT-TRI-03 (DC-03) '%s' goes to the mental health crisis path",
    (symptoms) => {
      expect(stopKind({ symptoms, checked: [] })).toBe("mental-health");
    },
  );

  it("UT-TRI-04 (DC-03) the mental health message gives 111 and 1737", () => {
    const r = runTriage({ symptoms: "", checked: ["self-harm"] });
    expect(r.stop && r.message).toMatch(/111/);
    expect(r.stop && r.message).toMatch(/1737/);
  });

  it("UT-TRI-05 (DC-04) a 4-month-old baby is sent to in-person care", () => {
    expect(rule({ symptoms: "", ageMonths: 4, checked: [] })).toBe("infant-under-6-months");
  });

  it("UT-TRI-06 a 6-month-old can be seen online", () => {
    expect(runTriage({ symptoms: "rash", ageMonths: 6, checked: [] }).stop).toBe(false);
  });

  it("UT-TRI-07 (DC-05) pregnant with bleeding stops with urgent advice", () => {
    expect(rule({ symptoms: "heavy bleeding", pregnant: true, checked: [] })).toBe("pregnancy-bleeding");
  });

  it("UT-TRI-08 bleeding when not pregnant is not the pregnancy rule", () => {
    expect(rule({ symptoms: "nose bleeding", pregnant: false, checked: [] })).not.toBe("pregnancy-bleeding");
  });

  it.each([
    ["chest-pain", "chest-pain"],
    ["breathing", "breathing"],
    ["stroke", "stroke"],
    ["bleeding", "bleeding"],
    ["unconscious", "unconscious"],
    ["injury", "injury"],
  ])("UT-TRI-09 ticking the '%s' warning sign stops the booking", (checked, expected) => {
    expect(rule({ symptoms: "", checked: [checked] })).toBe(expected);
  });

  it.each(["face drooping", "slurred speech", "had a seizure", "throat swelling"])(
    "UT-TRI-10 emergency wording '%s' stops the booking",
    (symptoms) => {
      expect(stopKind({ symptoms, checked: [] })).toBe("emergency");
    },
  );

  it("UT-TRI-11 the mental health path wins over other ticked signs", () => {
    expect(stopKind({ symptoms: "", checked: ["chest-pain", "self-harm"] })).toBe("mental-health");
  });

  it.each(["sore throat and fever for 3 days", "itchy rash on arms", "repeat asthma inhaler", "painful urination"])(
    "UT-TRI-12 ordinary symptom '%s' is allowed to book",
    (symptoms) => {
      expect(runTriage({ symptoms, checked: [] }).stop).toBe(false);
    },
  );

  it("UT-TRI-13 matching ignores capital letters", () => {
    expect(rule({ symptoms: "CRUSHING CHEST PAIN", checked: [] })).toBe("chest-pain");
  });
});
