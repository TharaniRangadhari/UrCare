import { describe, expect, it } from "vitest";
import { getVisitSummary } from "@/lib/api";
import {
  approveSummary,
  completeConsult,
  getClinicalRecord,
  logRecordViewed,
  saveNotes,
  saveSummaryDraft,
  sendSummary,
} from "@/lib/clinician";
import { appointment, auditActions } from "./support/helpers";

const ID = "apt-1043"; // Ana Lopez-Hēmi with Dr Aroha Ngata (the demo clinician)
const TEXT = "We talked about your urinary symptoms and agreed a plan together.";

describe("Clinician notes and summaries (src/lib/clinician.ts)", () => {
  it("UT-CLN-01 notes are saved and audited", () => {
    expect(saveNotes(ID, "S: dysuria 1/7")).toMatchObject({ ok: true });
    expect(getClinicalRecord(ID)?.notes).toBe("S: dysuria 1/7");
    expect(auditActions(ID)).toContain("notes.saved");
  });

  it("UT-CLN-02 (DC-16) a summary can't be sent before it's written", () => {
    expect(sendSummary(ID)).toMatchObject({ ok: false });
  });

  it("UT-CLN-03 (DC-16) a saved but unapproved draft can't be sent, and the attempt is audited", () => {
    saveSummaryDraft(ID, TEXT, ["Drink water"]);
    expect(sendSummary(ID)).toMatchObject({ ok: false, error: expect.stringMatching(/Approve/) });
    expect(auditActions(ID)).toContain("summary.send_blocked_unapproved");
  });

  it("UT-CLN-04 the AI placeholder must be replaced before approving", () => {
    expect(approveSummary(ID, "Text here. [Clinician: add your assessment]", [])).toMatchObject({ ok: false });
  });

  it("UT-CLN-05 a summary that is too short can't be approved", () => {
    expect(approveSummary(ID, "Short", [])).toMatchObject({ ok: false });
  });

  it("UT-CLN-06 editing an approved summary un-approves it", () => {
    approveSummary(ID, TEXT, []);
    expect(getClinicalRecord(ID)?.summary?.approved).toBe(true);
    saveSummaryDraft(ID, `${TEXT} Edited.`, []);
    expect(getClinicalRecord(ID)?.summary?.approved).toBe(false);
    expect(sendSummary(ID)).toMatchObject({ ok: false });
  });

  it("UT-CLN-07 approve then send releases it to the patient", async () => {
    expect(await getVisitSummary(ID)).toBeNull(); // hidden while a draft
    approveSummary(ID, TEXT, ["Drink water", "  ", "Book again if worse"]);
    expect(sendSummary(ID)).toMatchObject({ ok: true });
    const s = await getVisitSummary(ID);
    expect(s?.plainEnglish).toBe(TEXT);
    expect(s?.nextSteps).toEqual(["Drink water", "Book again if worse"]); // blank lines dropped
    expect(auditActions(ID)).toEqual(expect.arrayContaining(["summary.approved", "summary.sent"]));
  });

  it("UT-CLN-08 a sent summary can't be changed, re-approved or sent again", () => {
    approveSummary(ID, TEXT, []);
    sendSummary(ID);
    expect(saveSummaryDraft(ID, "Changed after sending", [])).toMatchObject({ ok: false });
    expect(approveSummary(ID, `${TEXT} again`, [])).toMatchObject({ ok: false });
    expect(sendSummary(ID)).toMatchObject({ ok: false });
  });

  it("UT-CLN-09 a clinician can't touch another clinician's appointment", () => {
    // apt-0981 belongs to Mei Chen
    expect(saveNotes("apt-0981", "x")).toMatchObject({ ok: false });
    expect(approveSummary("apt-0981", TEXT, [])).toMatchObject({ ok: false });
    expect(getClinicalRecord("apt-0981")).toBeNull();
  });

  it("UT-CLN-10 completing a consult sets the status and is audited; repeating is harmless", () => {
    expect(completeConsult(ID)).toMatchObject({ ok: true });
    expect(appointment(ID)?.status).toBe("completed");
    expect(completeConsult(ID)).toMatchObject({ ok: true });
    expect(auditActions(ID).filter((a) => a === "appointment.completed")).toHaveLength(1);
  });

  it("UT-CLN-11 opening a patient's record is audited", () => {
    logRecordViewed(ID);
    expect(auditActions(ID)).toContain("intake.viewed");
  });
});
