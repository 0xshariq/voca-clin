export const articles = [
  {
    slug: "practising-a-clear-handover",
    title: "Practising a clear handover in English",
    summary:
      "A short speaking exercise for introducing a situation, checking understanding and agreeing on the next step.",
    sections: [
      [
        "Set the scene",
        "Imagine you are handing over to a colleague at the end of a shift. Use a fictional situation. Begin with one sentence that explains what the other person needs to know.",
      ],
      [
        "Make the next step clear",
        "Try saying, “The family is waiting for an update. Could you let them know when the team will be available?” Notice how the second sentence gives your colleague a specific task.",
      ],
      [
        "Check understanding",
        "Ask your practice partner to repeat the next step in their own words. If the meaning changes, try a shorter sentence and practise again.",
      ],
    ],
  },
] as const;

export type Opening = {
  slug: string;
  title: string;
  location: string;
  description: string;
  deadline: string;
};
// Only company-confirmed openings belong in the public listing.
export const openings: readonly Opening[] = [];
