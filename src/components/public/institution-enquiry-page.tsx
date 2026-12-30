import { Landmark, ListChecks, LockKeyhole, UsersRound } from "lucide-react";
import Link from "next/link";
import { ExperienceShell } from "@/components/shell/experience-shell";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Field,
  FieldContent,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Badge } from "@/components/vocaclin/badge";
import { Button, buttonVariants } from "@/components/vocaclin/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/vocaclin/card";
import { Input } from "@/components/vocaclin/input";
import { Textarea } from "@/components/vocaclin/textarea";
import { submitEnquiry } from "@/server/actions/submit-enquiry";
import { publicNavigation } from "./navigation";

const serviceAreas = [
  {
    icon: UsersRound,
    title: "Members and cohorts",
    detail: "Invite learners and organise them into cohorts.",
  },
  {
    icon: ListChecks,
    title: "Assigned learning",
    detail: "Assign platform-owned programmes and track completion.",
  },
  {
    icon: LockKeyhole,
    title: "Private examinations",
    detail: "Run examinations that stay within your organisation.",
  },
];

function EnquiryFooter() {
  return (
    <footer className="enquiry-footer">
      <div className="site-container enquiry-footer-inner">
        <span>© VocaClin</span>
        <nav aria-label="Legal and contact links">
          <Link href="/contact">Contact us</Link>
          <Link href="/privacy">Privacy Policy</Link>
          <Link href="/terms">Terms of Service</Link>
        </nav>
      </div>
    </footer>
  );
}

function EnquiryField({
  id,
  label,
  placeholder,
  type = "text",
  required = false,
  className,
}: {
  id: "organisation" | "country" | "contact-person" | "work-email";
  label: string;
  placeholder: string;
  type?: string;
  required?: boolean;
  className?: string;
}) {
  return (
    <Field className={["enquiry-field", className].filter(Boolean).join(" ")}>
      <FieldLabel htmlFor={id}>
        {label}
        {required ? " *" : ""}
      </FieldLabel>
      <Input
        maxLength={
          {
            organisation: 160,
            country: 100,
            "contact-person": 120,
            "work-email": 254,
          }[id]
        }
        id={id}
        name={id}
        placeholder={placeholder}
        required={required}
        type={type}
      />
    </Field>
  );
}

export function InstitutionEnquiryPage({ status }: { status?: string }) {
  return (
    <ExperienceShell
      navigation={publicNavigation}
      activePath="/institutions/enquiry"
      footer={<EnquiryFooter />}
    >
      <main className="enquiry-page" id="main-content">
        <div className="site-container enquiry-layout">
          <section aria-labelledby="enquiry-title" className="enquiry-story">
            <Breadcrumb aria-label="Breadcrumb" className="breadcrumb">
              <BreadcrumbList>
                <BreadcrumbItem>
                  <BreadcrumbLink render={<Link href="/" />}>
                    Home
                  </BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem>
                  <BreadcrumbPage>For institutions</BreadcrumbPage>
                </BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>
            <Badge className="eyebrow-pill enquiry-tag" variant="secondary">
              <Landmark aria-hidden="true" data-icon="inline-start" />
              Institutional enquiry
            </Badge>
            <h1 id="enquiry-title">
              Talk to us about supporting your healthcare teams.
            </h1>
            <p className="enquiry-intro">
              Tell us about your organisation and what your team needs.
            </p>
            <ul className="enquiry-services">
              {serviceAreas.map(({ icon: Icon, title, detail }) => (
                <li key={title}>
                  <Badge className="enquiry-service-icon" variant="secondary">
                    <Icon aria-hidden="true" />
                  </Badge>
                  <span>
                    <strong>{title}</strong>
                    <small>{detail}</small>
                  </span>
                </li>
              ))}
            </ul>
            <Card className="enquiry-privacy-note" role="note">
              <CardContent>
                <UsersRound aria-hidden="true" />
                <span>
                  We only ask for what we need to respond. Please do not include
                  learner or patient information in your message.
                </span>
              </CardContent>
            </Card>
          </section>

          <Card
            aria-labelledby="enquiry-form-title"
            className="enquiry-card"
            role="group"
          >
            <CardHeader className="enquiry-card-header">
              <CardTitle>
                <h2 id="enquiry-form-title">Your enquiry</h2>
              </CardTitle>
              <CardDescription className="required-note">
                <p>Fields marked * are required.</p>
              </CardDescription>
            </CardHeader>
            <CardContent className="enquiry-card-content">
              {status === "received" ? (
                <output>Your enquiry has been received.</output>
              ) : (
                <form action={submitEnquiry}>
                  {status === "invalid" && (
                    <p role="alert">Check your details and try again.</p>
                  )}
                  {status === "unavailable" && (
                    <p role="alert">
                      Unable to submit your enquiry. Please try again later.
                    </p>
                  )}
                  <input type="hidden" name="website" />
                  <FieldGroup className="enquiry-form-grid">
                    <EnquiryField
                      className="enquiry-field-full"
                      id="organisation"
                      label="Organisation name"
                      placeholder="e.g. St Mary’s University Hospital"
                      required
                    />
                    <EnquiryField
                      id="country"
                      label="Country"
                      placeholder="Country"
                      required
                    />
                    <EnquiryField
                      id="contact-person"
                      label="Contact person"
                      placeholder="Full name"
                      required
                    />
                    <EnquiryField
                      id="work-email"
                      label="Work email"
                      placeholder="name@organisation.org"
                      required
                      type="email"
                    />
                    <Field className="enquiry-field enquiry-field-full">
                      <FieldLabel htmlFor="help-message">
                        How can we help? *
                      </FieldLabel>
                      <Textarea
                        id="help-message"
                        maxLength={1000}
                        name="message"
                        placeholder="Tell us about your team and what you would like to achieve."
                        required
                        rows={4}
                      />
                    </Field>
                  </FieldGroup>
                  <Field className="enquiry-consent" orientation="horizontal">
                    <Checkbox required id="enquiry-consent" name="consent" />
                    <FieldContent>
                      <FieldLabel htmlFor="enquiry-consent">
                        I agree that VocaClin may use these details to respond
                        to my enquiry, as described in the{" "}
                        <Link
                          href="/privacy"
                          className="terms-link"
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          Privacy Policy
                        </Link>
                        .
                      </FieldLabel>
                    </FieldContent>
                  </Field>
                  <div className="enquiry-actions">
                    <Link
                      className={buttonVariants({
                        variant: "outline",
                        className: "button button-secondary",
                      })}
                      href="/"
                    >
                      Cancel
                    </Link>
                    <Button className="button button-primary" type="submit">
                      Send enquiry
                    </Button>
                  </div>
                </form>
              )}
            </CardContent>
          </Card>
        </div>
      </main>
    </ExperienceShell>
  );
}
