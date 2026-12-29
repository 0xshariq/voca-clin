import { Label } from "@/components/ui/label";
import { Button } from "@/components/vocaclin/button";
import { Input } from "@/components/vocaclin/input";
import { createOrganizationAction } from "@/server/actions/organizations/create-organization";
import {
  applicationFields,
  institutionTypes,
} from "@/shared/contracts/organizations/create-organization";
export function OrganizationForm({
  error,
  values,
  id,
}: {
  error?: string;
  values?: Record<string, string>;
  id?: string;
}) {
  return (
    <form
      action={createOrganizationAction}
      className="grid gap-5 rounded-2xl border bg-card p-6"
    >
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="country" value="IN" />
      <p>
        India · Pilot participation requires independent approval. Use a
        verified work email from your account.
      </p>
      {Object.entries(applicationFields).map(([key, label]) => (
        <Label key={key} className="grid gap-2">
          {label}
          {key === "institutionType" ? (
            <select
              className="rounded border bg-background p-3"
              required
              name={key}
              defaultValue={values?.[key]}
            >
              {institutionTypes.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
          ) : (
            <Input
              name={key}
              defaultValue={values?.[key]}
              required={
                !["legalName", "website", "officialEmail"].includes(key)
              }
              placeholder={key === "learnerRange" ? "50-100" : undefined}
              type={
                key === "email" ? "email" : key === "website" ? "url" : "text"
              }
            />
          )}
        </Label>
      ))}
      <Label>
        <input
          type="checkbox"
          name="adult"
          value="yes"
          required
          defaultChecked={values?.adult === "yes"}
        />{" "}
        I am at least 18 years old.
      </Label>
      <Label>
        <input
          type="checkbox"
          name="declaration"
          value="yes"
          required
          defaultChecked={values?.declaration === "yes"}
        />{" "}
        I am authorized to represent this institution.
      </Label>
      {error && (
        <p role="alert">
          Check all required fields, your verified email and the current
          application status.
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" name="operation" value="submit">
          Submit application
        </Button>
        <Button
          type="submit"
          name="operation"
          value="draft"
          formNoValidate
          variant="outline"
        >
          Save draft
        </Button>
      </div>
    </form>
  );
}
