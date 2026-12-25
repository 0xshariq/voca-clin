import { Label } from "@/components/ui/label";
import { Button } from "@/components/vocaclin/button";
import { Input } from "@/components/vocaclin/input";
import { createOrganizationAction } from "@/server/actions/organizations/create-organization";

export function OrganizationForm({ error }: { error?: string }) {
  return (
    <form action={createOrganizationAction} className="flex flex-col gap-6">
      <div className="rounded-2xl border border-border bg-card p-6 md:p-8">
        <p className="text-sm leading-relaxed text-muted-foreground">
          Create a workspace for your institution. Organization registration
          does not represent verification or approval.
        </p>
        <div className="mt-6 flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <Label htmlFor="organization-name">Organization name</Label>
            <Input
              id="organization-name"
              name="name"
              autoComplete="organization"
              minLength={2}
              maxLength={120}
              required
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="legal-name">
              Legal name{" "}
              <span className="font-normal text-muted-foreground">
                (optional)
              </span>
            </Label>
            <Input id="legal-name" name="legalName" maxLength={160} />
          </div>
        </div>
        {error ? (
          <p
            className="mt-4 rounded-lg border border-coral/40 bg-coral/10 px-3 py-2 text-sm text-foreground"
            role="alert"
          >
            {error === "invalid"
              ? "Enter a name between 2 and 120 characters."
              : "We could not save this organization. Please try again."}
          </p>
        ) : null}
        <div className="mt-6 flex justify-end">
          <Button type="submit" size="lg">
            Create organization
          </Button>
        </div>
      </div>
    </form>
  );
}
