import { createElement, type ComponentPropsWithRef, type ComponentPropsWithoutRef } from "react";

export const system = {
  version: "v1.1 · Prototype addendum",
  palette: [
    ["Brand teal", "#0E7C86", "bg-brand text-white"],
    ["Soft teal", "#E3F1F0", "bg-soft-teal text-ink"],
    ["Ink", "#0B2E3A", "bg-ink text-white"],
    ["Admin slate", "#071C25", "bg-admin text-white"],
    ["Amber", "#F2B84B", "bg-amber text-ink"],
    ["Coral", "#E0674F", "bg-coral"],
    ["Success", "#2E9E6B", "bg-success text-ink"],
    ["Canvas", "#F6F8F7", "bg-canvas text-ink"],
    ["Surface", "#FFFFFF", "bg-surface text-ink"],
    ["Border", "#E2E8E6", "bg-line text-ink"],
    ["Muted text", "#5B6F76", "bg-muted text-white"],
  ],
  additions: [
    ["Access notice", "Compose the existing information card and info icon. Explain the distinction between browsing, signing in, and having access before showing a learning action. Keep the notice as text, not color alone."],
    ["Preview-only confirmation", "Compose the existing status message and bordered surface. Keep the result in the current session, announce it, and state that the enquiry was not sent. This is not a production submission state."],
    ["Assessment status badges", "Reuse text-labelled badges for availability and attempt status. Scheduled and frozen use amber with dark text; submitted uses soft teal with dark text. A frozen attempt is not a submission, and a submitted attempt is not an evaluation result."],
    ["Goal reference rows", "Use a labelled row for linked learning or recorded evidence, with a plain-language fallback when no item is linked. A link never implies that a goal is complete, on track, or at risk."],
    ["Evidence history and source checks", "Use a dated timeline for recorded facts and a separate status list for source checks. Label unchecked and unresolved sources in text, explain what is missing, and never count those sources as recorded evidence."],
    ["Shared sign-in destination", "Use mutually exclusive destination cards above one authentication action. The selection expresses where the person wants to go, not their account type or permissions. Keep staff access separate and do not show personal activity before sign-in."],
    ["Account entry layout", "Use the existing split layout for desktop registration and sign-in, and the compact brand header on mobile. Keep the existing-account action easy to find. Leave registration, credentials, and verification to the approved identity provider; the canvas does not collect them."],
    ["Application stepper", "Pair the current step with its name and position. Use a numbered rail on wide layouts and a compact segmented indicator on narrow layouts. Completed sections remain reviewable; only editable sections offer an edit action."],
    ["Evidence card and review status", "Show the evidence title, required or optional label, current file or action, and text status. For additional information or rejection, put the specific reason before the available action. Display only the editing and resubmission options granted for the current application."],
    ["Reusable verification dialog", "Use the same accessible code entry pattern for contact confirmation and MFA, with purpose-specific instructions. Announce errors, allow a new code where available, and return focus to the trigger when the dialog closes."],
    ["Save and resume draft", "Confirm whether the save succeeded, retain edits on failure, and return the applicant to the last saved step when they resume. Distinguish a saved draft from a submitted application."],
  ],
};

export const panel = "rounded-panel border border-line bg-surface";
export const wrap = "mx-auto w-full max-w-content px-4 @min-[64rem]:max-w-page @min-[64rem]:px-8";
const action = "inline-flex min-h-11 items-center justify-center gap-2 rounded-action px-4 py-2 text-center text-sm font-semibold";
const tones = {
  primary: "bg-brand text-white hover:bg-ink",
  secondary: "border border-line bg-surface text-ink hover:bg-soft-teal",
  amber: "bg-amber text-ink hover:bg-amber/90",
  quiet: "text-brand hover:bg-soft-teal",
};
const control = "w-full min-w-0 rounded-control border border-line bg-surface px-3 py-2.5 text-sm text-ink placeholder:text-muted";

export function Button({ tone = "primary", className = "", type = "button", ...props }: ComponentPropsWithoutRef<"button"> & { tone?: keyof typeof tones }) {
  return createElement("button", { ...props, type, className: `${action} ${tones[tone]} ${className}` });
}
export function IconButton({ className = "", ...props }: ComponentPropsWithRef<"button">) {
  return createElement("button", { ...props, type: "button", className: `grid size-11 place-items-center rounded-action border border-line hover:bg-soft-teal ${className}` });
}
export function Link({ className = "", ...props }: ComponentPropsWithRef<"a">) {
  return createElement("a", { ...props, className: `inline-flex min-h-11 items-center gap-2 underline-offset-4 hover:underline ${className}` });
}
export function Heading({ level = 2, className = "", ...props }: ComponentPropsWithoutRef<"h2"> & { level?: 1 | 2 | 3 }) {
  const sizes = { 1: "text-3xl font-extrabold leading-tight tracking-tight @min-[64rem]:text-4xl", 2: "text-xl font-bold", 3: "text-lg font-bold leading-snug" };
  return createElement(`h${level}`, { ...props, className: `font-heading ${sizes[level]} ${className}` });
}
export function Input({ className = "", ...props }: ComponentPropsWithRef<"input">) {
  return createElement("input", { ...props, className: props.type === "checkbox" || props.type === "radio" ? `size-5 shrink-0 accent-brand ${className}` : `${control} min-h-11 ${className}` });
}
export function Select({ className = "", ...props }: ComponentPropsWithoutRef<"select">) {
  return createElement("select", { ...props, className: `${control} min-h-11 ${className}` });
}
export function TextArea({ className = "", ...props }: ComponentPropsWithoutRef<"textarea">) {
  return createElement("textarea", { ...props, className: `${control} min-h-28 resize-y ${className}` });
}
