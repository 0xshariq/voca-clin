import type { ReactNode } from "react";
import { InfoCard, WebsitePage } from "./website-page";

type Block = string | string[] | { subheading: string } | { label: string };

export type LegalDocument = {
  title: string;
  version: string;
  effectiveDate: string | null;
  sections: { title: string; blocks: Block[] }[];
};

function DocumentBlock({ block }: { block: Block }) {
  if (Array.isArray(block)) {
    return (
      <ul className="list-disc space-y-1 pl-6">
        {block.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    );
  }
  if (typeof block !== "string") {
    return "subheading" in block ? (
      <h3 className="font-semibold text-foreground">{block.subheading}</h3>
    ) : (
      <p>
        <strong>{block.label}</strong>
      </p>
    );
  }
  if (block.startsWith("Email: ")) {
    const address = block.slice(7);
    return (
      <p>
        Email:{" "}
        <a className="underline" href={`mailto:${address}`}>
          {address}
        </a>
      </p>
    );
  }
  if (block.startsWith("Website: ")) {
    const url = block.slice(9);
    return (
      <p>
        Website:{" "}
        <a className="underline" href={url}>
          {url}
        </a>
      </p>
    );
  }
  return <p>{block}</p>;
}

function sectionId(title: string) {
  return title
    .toLowerCase()
    .replace(/^[0-9]+\. /, "")
    .replaceAll(" ", "-");
}

export function LegalDocumentPage({
  document,
  children,
}: {
  document: LegalDocument;
  children: ReactNode;
}) {
  return (
    <WebsitePage
      title={document.title}
      description="Draft pending company approval. This document is not in effect."
    >
      <article className="grid min-w-0 gap-5 break-words">
        <div className="space-y-1 text-sm">
          <p>
            Website:{" "}
            <a className="underline" href="https://vocaclin.cv">
              https://vocaclin.cv
            </a>
          </p>
          <p>Version: {document.version} (Draft)</p>
          <p>
            Effective date:{" "}
            {document.effectiveDate ?? "To be confirmed upon company approval"}
          </p>
        </div>
        <nav
          aria-label="Table of contents"
          id="contents"
          tabIndex={-1}
          className="scroll-mt-24"
        >
          <InfoCard title="Table of contents">
            <ol className="grid gap-x-6 sm:grid-cols-2">
              {document.sections.map(({ title }) => (
                <li key={title}>
                  <a
                    href={`#${sectionId(title)}`}
                    className="block py-2 text-brand-teal underline underline-offset-4"
                  >
                    {title}
                  </a>
                </li>
              ))}
            </ol>
          </InfoCard>
        </nav>
        {document.sections.map(({ title, blocks }) => (
          <section
            key={title}
            id={sectionId(title)}
            tabIndex={-1}
            className="scroll-mt-24"
          >
            <InfoCard title={title}>
              {blocks.map((block) => (
                <DocumentBlock key={JSON.stringify(block)} block={block} />
              ))}
              <a
                href="#contents"
                className="w-fit py-2 text-brand-teal underline underline-offset-4"
              >
                Back to contents
              </a>
            </InfoCard>
          </section>
        ))}
      </article>
      {children}
    </WebsitePage>
  );
}
