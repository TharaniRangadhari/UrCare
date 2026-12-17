import type { Metadata } from "next";

export const metadata: Metadata = { title: "AI & privacy" };

export default function AiAndPrivacy() {
  return (
    <div className="container-page max-w-3xl py-14">
      <p className="eyebrow">AI &amp; privacy</p>
      <h1 className="mt-2 text-4xl font-bold">How we use AI, and how we protect your information</h1>
      <p className="mt-4 rounded-xl bg-kowhai-300/40 p-4 text-sm text-ink-900">
        Draft wording for the prototype. Final text will be reviewed by our medical director,
        privacy officer and lawyer.
      </p>

      <section className="mt-10 space-y-4">
        <h2 className="text-2xl font-bold">What AI does</h2>
        <ul className="space-y-2 text-ink-700">
          <li>• Drafts a short summary of your intake answers for your clinician.</li>
          <li>• Turns the clinician&apos;s notes into a plain-English summary for you.</li>
          <li>• Answers simple questions about booking and prices.</li>
        </ul>
        <h2 className="pt-4 text-2xl font-bold">What AI never does</h2>
        <ul className="space-y-2 text-ink-700">
          <li>✕ Diagnose you</li>
          <li>✕ Prescribe medicine or tell you a dose</li>
          <li>✕ Tell you your symptoms are safe or nothing to worry about</li>
          <li>✕ Send anything to you or your GP without a clinician checking and approving it</li>
        </ul>
        <p className="text-ink-700">
          AI is <strong>off unless you say yes</strong>. You can change your mind any time in
          your account. Saying no doesn&apos;t change your care or price.
        </p>
      </section>

      <section id="privacy" className="mt-12 scroll-mt-24 space-y-4">
        <h2 className="text-2xl font-bold">Your health information</h2>
        <ul className="space-y-2 text-ink-700">
          <li>• We follow the Health Information Privacy Code 2020 and the Privacy Act 2020.</li>
          <li>• We collect only what your clinician needs, and store it encrypted.</li>
          <li>• We aim to host data in New Zealand or Australia, and tell you where.</li>
          <li>• Our AI providers may not train on your information or keep it.</li>
          <li>• Reminders by text or email never include health details.</li>
          <li>• You can ask to see or correct your information at any time.</li>
        </ul>
      </section>

      <section id="rights" className="mt-12 scroll-mt-24 space-y-4">
        <h2 className="text-2xl font-bold">Your rights and complaints</h2>
        <p className="text-ink-700">
          You have rights under the Code of Health and Disability Services Consumers&apos;
          Rights, including the right to be treated with respect, to clear information, and to
          make a complaint. Contact us first and we&apos;ll respond within 10 working days. You
          can also contact the Health and Disability Commissioner or a free advocate.
        </p>
      </section>
    </div>
  );
}
