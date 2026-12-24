import { useState } from "react";
import { Button, Input, Link } from "./design-system";
import { Card, Tag } from "./InstitutionDetails";

export const organizationSettingsView = { id: "organization-settings-editor", name: "Organization settings editor", parent: "institution-settings" } as const;
export type OrganizationProfile = { name: string; email: string };
const profileSections = [
  { name: "Membership", body: "Accepted memberships and invitations are separate. Domain auto-join, commercial plans and seat limits are not configured." },
  { name: "Roles & permissions", body: "Institution roles remain read-only. This editor cannot assign roles, grant access, or change staff permissions." },
  { name: "Data & privacy", body: "Personal learning stays private by default. This editor cannot ask for, approve, or change access to learner data." },
] as const;

export function OrganizationSettingsLink({ name, open }: { name: string; open: () => void }) {
  return <Card title="Sample organization profile">
    <p className="break-words font-semibold">{name}</p>
    <Link href="#organization-settings-editor" className="w-fit font-semibold text-brand" onClick={(event) => { event.preventDefault(); open(); }}>Open profile editor <span aria-hidden="true">→</span></Link>
  </Card>;
}

export default function OrganizationSettingsPreview({ profile, save }: { profile: OrganizationProfile; save: (value: OrganizationProfile) => void }) {
  const [section, setSection] = useState("General");
  const [edit, setEdit] = useState(profile);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);
  const active = profileSections.find(({ name }) => name === section);
  return <div className="grid gap-4">
    <div role="group" aria-label="Organization settings sections" className="flex flex-wrap gap-2 border-b border-line pb-3">
      {["General", ...profileSections.map(({ name }) => name)].map((name) => <Button key={name} aria-pressed={section === name} tone={section === name ? "primary" : "secondary"} onClick={() => setSection(name)}>{name}</Button>)}
    </div>
    {active ? <Card title={active.name}><Tag caution>Changes unavailable</Tag><p className="text-muted">{active.body}</p></Card> : <Card title="General profile">
      <Tag>Sample profile</Tag>
      <p className="text-muted">Edit fictional details only. Nothing is sent to an institution or used to verify it.</p>
      <form className="grid gap-4" onSubmit={(event) => {
        event.preventDefault();
        if (!edit.name.trim()) { setError(true); setMessage("Enter an organization name."); return; }
        const next = { name: edit.name.trim(), email: edit.email.trim() };
        save(next); setEdit(next); setError(false); setMessage("Sample profile saved. Changes reset on reload.");
      }}>
        <div className="grid gap-4 @min-[64rem]:grid-cols-2">
          <label className="grid gap-2 font-semibold">Organization name<Input required maxLength={120} value={edit.name} aria-invalid={error || undefined} onChange={(event) => { setEdit({ ...edit, name: event.target.value }); setError(false); setMessage(""); }} /></label>
          <label className="grid gap-2 font-semibold">Contact email<Input type="email" maxLength={120} value={edit.email} onChange={(event) => { setEdit({ ...edit, email: event.target.value }); setMessage(""); }} /></label>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="submit">Save preview profile</Button>
          <Button tone="secondary" onClick={() => { setEdit(profile); setError(false); setMessage("Unsaved changes discarded."); }}>Discard changes</Button>
        </div>
        <p role={error ? "alert" : "status"} className="text-muted">{message}</p>
      </form>
    </Card>}
  </div>;
}
