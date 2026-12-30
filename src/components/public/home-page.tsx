import {
  Activity,
  BookOpen,
  Check,
  ClipboardCheck,
  HeartPulse,
  Info,
  LockKeyhole,
  MessageCircleMore,
  Stethoscope,
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Badge } from "@/components/vocaclin/badge";
import { buttonVariants } from "@/components/vocaclin/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/vocaclin/card";
import { challenges, journey } from "./learning-overview";
import { PublicFaq } from "./public-faq";
import { WebsiteFooter } from "./website-footer";

const scenarioSteps = [
  { icon: BookOpen, label: "Learn" },
  { icon: MessageCircleMore, label: "Practise" },
  { icon: ClipboardCheck, label: "Assess" },
];

const principles = [
  {
    icon: LockKeyhole,
    title: "Privacy-conscious",
    description: "Learner progress is private unless you share it.",
  },
  {
    icon: Stethoscope,
    title: "Healthcare-focused",
    description: "Designed for healthcare-language learning and practice.",
  },
  {
    icon: Activity,
    title: "Evidence-based",
    description: "Progress is shown from completed activities, not guesses.",
  },
  {
    icon: HeartPulse,
    title: "Accessible",
    description: "Clear contrast, keyboard support and responsive layouts.",
  },
];

function SectionLabel({ children }: { children: string }) {
  return (
    <Badge className="section-label" variant="ghost">
      {children}
    </Badge>
  );
}

function ScenarioPreview() {
  return (
    <Card
      aria-labelledby="scenario-title"
      className="scenario-card"
      role="article"
    >
      <CardHeader className="scenario-card-header">
        <div className="scenario-card-top">
          <Badge className="scenario-label" variant="ghost">
            Learning approach
          </Badge>
        </div>
        <CardTitle className="scenario-card-title">
          <h2 id="scenario-title">Build clear communication habits</h2>
        </CardTitle>
        <CardDescription className="scenario-description">
          <p>
            Learn, practise and review supported activities without confusing
            recorded activity with a proficiency result.
          </p>
        </CardDescription>
      </CardHeader>
      <CardContent className="scenario-card-content">
        <div className="scenario-quote">
          <Badge className="scenario-quote-label" variant="ghost">
            Access note
          </Badge>
          <span>
            Learning availability depends on published resources and your
            account permissions.
          </span>
        </div>
        <div className="scenario-steps">
          {scenarioSteps.map(({ icon: Icon, label }) => (
            <Card className="scenario-step" key={label} role="group">
              <CardContent className="scenario-step-content">
                <Icon aria-hidden="true" />
                <span>{label}</span>
              </CardContent>
            </Card>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function HomeFooter() {
  return (
    <>
      <section aria-labelledby="final-cta-title" className="final-cta">
        <div className="site-container final-cta-inner">
          <h2 id="final-cta-title">
            Ready to strengthen healthcare communication?
          </h2>
          <div className="final-cta-actions">
            <Link
              className={buttonVariants({
                variant: "default",
                className: "button button-light",
              })}
              href="/sign-up"
            >
              Get started
            </Link>
            <Link
              className={buttonVariants({
                variant: "outline",
                className: "button button-outline-light",
              })}
              href="/institutions/enquiry"
            >
              Institution enquiry
            </Link>
          </div>
        </div>
      </section>
      <WebsiteFooter />
    </>
  );
}

export function HomePage() {
  return (
    <main id="main-content">
      <section aria-labelledby="hero-title" className="home-hero">
        <div className="site-container home-hero-grid">
          <div className="home-hero-copy">
            <Badge className="eyebrow-pill" variant="secondary">
              <Stethoscope aria-hidden="true" data-icon="inline-start" />
              Healthcare language learning &amp; assessment
            </Badge>
            <h1 id="hero-title">
              Communicate with confidence in every healthcare setting.
            </h1>
            <p className="home-hero-description">
              VocaClin helps healthcare professionals build, practise and
              evidence the language they use with patients, families and
              colleagues, and gives institutions the tools to support their
              teams.
            </p>
            <div className="home-hero-actions">
              <Link
                className={buttonVariants({
                  variant: "default",
                  className: "button button-primary",
                })}
                href="/sign-up"
              >
                Get started as a learner
              </Link>
              <Link
                className={buttonVariants({
                  variant: "outline",
                  className: "button button-secondary",
                })}
                href="/institutions/enquiry"
              >
                Enquire for your institution
              </Link>
            </div>
            <p className="hero-caption">
              <Info aria-hidden="true" /> Sign-in and authorization are required
              for protected learning.
            </p>
          </div>
          <ScenarioPreview />
        </div>
      </section>

      <section
        aria-labelledby="challenge-title"
        className="challenge-section"
        id="capabilities"
      >
        <div className="site-container">
          <SectionLabel>The challenge</SectionLabel>
          <h2 className="section-heading" id="challenge-title">
            Clear language protects patients and supports teams.
          </h2>
          <p className="section-description">
            Healthcare communication needs more than general fluency.
            Professionals must handle specialised vocabulary, sensitive
            conversations and precise handovers, often under time pressure.
          </p>
          <div className="challenge-grid">
            {challenges.map(({ icon: Icon, id, title, description }) => (
              <Card
                aria-labelledby={`challenge-${id}`}
                className="feature-card"
                key={id}
                role="article"
              >
                <CardHeader>
                  <span className="feature-icon">
                    <Icon aria-hidden="true" />
                  </span>
                  <CardTitle>
                    <h3 id={`challenge-${id}`}>{title}</h3>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription>
                    <p>{description}</p>
                  </CardDescription>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section
        aria-labelledby="journey-title"
        className="journey-section"
        id="how-it-works"
      >
        <div className="site-container">
          <SectionLabel>How VocaClin works</SectionLabel>
          <h2 className="section-heading" id="journey-title">
            One connected journey, from first lesson to next step.
          </h2>
          <ol className="journey-grid">
            {journey.map(([title, description], index) => (
              <li key={title}>
                <Card
                  aria-labelledby={`journey-${title}`}
                  className={
                    index === journey.length - 1
                      ? "journey-card journey-card-highlight"
                      : "journey-card"
                  }
                  role="article"
                >
                  <CardHeader>
                    <Badge className="journey-number" variant="default">
                      {index + 1}
                    </Badge>
                    <CardTitle>
                      <h3 id={`journey-${title}`}>{title}</h3>
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <CardDescription>
                      <p>{description}</p>
                    </CardDescription>
                  </CardContent>
                </Card>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section
        aria-label="Learning and assessment capabilities"
        className="capabilities-section"
      >
        <div className="site-container capabilities-grid">
          <Card
            className="capability-card"
            id="explore-learning"
            role="article"
          >
            <CardHeader>
              <BookOpen aria-hidden="true" className="feature-icon" />
              <CardTitle>
                <h2>Learning and practice</h2>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul>
                <li>
                  <Check aria-hidden="true" />
                  Courses with vocabulary, reading, listening and writing
                  activities
                </li>
                <li>
                  <Check aria-hidden="true" />
                  Healthcare communication scenarios focused on language, not
                  clinical decisions
                </li>
                <li>
                  <Check aria-hidden="true" />
                  Save and resume supported activities
                </li>
                <li>
                  <Check aria-hidden="true" />
                  Access depends on published resources and your account
                  permissions
                </li>
              </ul>
            </CardContent>
          </Card>
          <Card className="capability-card" role="article">
            <CardHeader>
              <ClipboardCheck aria-hidden="true" className="feature-icon" />
              <CardTitle>
                <h2>Assessment and progress</h2>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul>
                <li>
                  <Check aria-hidden="true" />
                  Review factual activity evidence from supported sources
                </li>
                <li>
                  <Check aria-hidden="true" />
                  Review the status of supported assessment attempts
                </li>
                <li>
                  <Check aria-hidden="true" />
                  Recorded evidence is not a proficiency score or credential
                </li>
                <li>
                  <Check aria-hidden="true" />
                  Private by default; you choose what to share
                </li>
              </ul>
            </CardContent>
          </Card>
        </div>
        <p className="site-container evidence-disclaimer">
          <Info aria-hidden="true" /> Recorded activity describes supported
          completion or participation. It is not a proficiency score or
          credential.
        </p>
      </section>

      <section
        aria-label="Learning for individuals and institutions"
        className="audience-section"
      >
        <div className="site-container audience-grid">
          <Card className="audience-card" role="article">
            <CardHeader>
              <Badge className="audience-tag" variant="secondary">
                For individuals
              </Badge>
              <CardTitle>
                <h2>Learn at your own pace, with a clear next step.</h2>
              </CardTitle>
              <CardDescription>
                <p>
                  Create personal learning goals and use published learning
                  resources when your account is authorized to access them.
                </p>
              </CardDescription>
            </CardHeader>
            <CardFooterLink className="button button-primary" href="/sign-up">
              Create an account
            </CardFooterLink>
          </Card>
          <Card
            className="audience-card audience-card-dark"
            id="institutions"
            role="article"
          >
            <CardHeader>
              <Badge
                className="audience-tag audience-tag-amber"
                variant="secondary"
              >
                For institutions
              </Badge>
              <CardTitle>
                <h2>
                  Support your teams with assigned learning and private
                  examinations.
                </h2>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p>
                Institution membership and organization features are available
                only through approved, authorized workflows. Contact us to
                discuss your organization&apos;s needs.
              </p>
            </CardContent>
            <CardFooterLink
              className="button button-amber"
              href="/institutions/enquiry"
            >
              Enquire for your institution
            </CardFooterLink>
          </Card>
        </div>
      </section>

      <section aria-labelledby="why-title" className="why-section">
        <div className="site-container">
          <h2 className="section-heading" id="why-title">
            Why VocaClin
          </h2>
          <div className="principles-grid">
            {principles.map(({ icon: Icon, title, description }) => (
              <Card className="principle-card" key={title} role="article">
                <CardHeader>
                  <Icon aria-hidden="true" />
                  <CardTitle>
                    <h3>{title}</h3>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription>
                    <p>{description}</p>
                  </CardDescription>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section aria-labelledby="faq-title" className="faq-section" id="faq">
        <div className="faq-container">
          <h2 id="faq-title">Frequently asked questions</h2>
          <PublicFaq />
          <Link
            className="mt-5 block text-center text-sm font-semibold text-brand-teal underline"
            href="/faq"
          >
            View all FAQs
          </Link>
        </div>
      </section>
      <HomeFooter />
    </main>
  );
}

function CardFooterLink({
  children,
  className,
  href,
}: {
  children: ReactNode;
  className: string;
  href: string;
}) {
  return (
    <CardFooter className="audience-card-action">
      <Link
        className={buttonVariants({ variant: "default", className })}
        href={href}
      >
        {children}
      </Link>
    </CardFooter>
  );
}
