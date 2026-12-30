import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

const faqs = [
  {
    question: "Does creating an account enroll me in a course?",
    answer:
      "No. Account creation and course enrollment are separate. Access depends on available learning resources and the authorization attached to your account.",
  },
  {
    question: "Can I use the same account for an institution?",
    answer:
      "Yes. One identity is used for personal and institution access. Signing in does not create institution membership or permissions.",
  },
  {
    question: "Can an institution see my personal learning activity?",
    answer:
      "Personal learning is private by default. Institution access is limited to information the learner has explicitly shared or that an approved workflow authorizes.",
  },
  {
    question: "Does recorded activity certify my language proficiency?",
    answer:
      "No. Recorded activity describes supported learning evidence; it is not a proficiency score or credential.",
  },
];

export function PublicFaq({ expanded = false }: { expanded?: boolean }) {
  const additionalQuestions = [
    {
      question: "How can my organisation enquire about VocaClin?",
      answer:
        "Use the institutional enquiry form to tell us about your team and its learning goals. Leave out patient and learner details.",
    },
    {
      question: "Where can I find learning resources?",
      answer:
        "Use the public search to find available titles. Sign in to see the learning available to your account.",
    },
    {
      question: "Why can I find a resource in search but not open it?",
      answer:
        "Search shows titles that are available to discover. Opening a resource requires separate access. Sign in to check what you can use.",
    },
    {
      question: "How do I join an institution that invited me?",
      answer:
        "Open the invitation and sign in with the account linked to the invited email address. Follow the steps to accept the invitation.",
    },
    {
      question: "Where can I see an assignment deadline?",
      answer:
        "On your learner dashboard, look under Institution assignments. If an assignment has a deadline, its due date and time zone appear beside the title.",
    },
    {
      question: "Does practice count as an official examination result?",
      answer:
        "No. Practice helps you review what you have learned. An examination has its own eligibility rules, attempts and results.",
    },
    {
      question: "How can I ask about my personal data?",
      answer:
        "Sign in and open Privacy in your learner settings. You can request access, correction, export, erasure or account closure there.",
    },
    {
      question: "How do I report a problem with a learning resource?",
      answer:
        "Sign in and open Support to submit a report. Include the resource title and describe what happened. Leave out patient details and passwords.",
    },
    {
      question: "Where can I read the Privacy Policy and Terms of Service?",
      answer:
        "Both documents are linked in the footer. Version 1.0 of each is a draft pending company approval, with no effective date yet.",
    },
  ];
  return (
    <>
      <Questions items={faqs} />
      {expanded && (
        <section className="mt-8">
          <h2 className="mb-4 font-heading text-xl font-semibold">
            Support and enquiries
          </h2>
          <Questions items={additionalQuestions} />
        </section>
      )}
    </>
  );
}
function Questions({ items }: { items: typeof faqs }) {
  return (
    <Accordion className="faq-list" defaultValue={[items[0].question]}>
      {items.map(({ question, answer }) => (
        <AccordionItem className="faq-item" key={question} value={question}>
          <AccordionTrigger className="faq-trigger text-left">
            {question}
          </AccordionTrigger>
          <AccordionContent className="faq-answer">
            <p>{answer}</p>
          </AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  );
}
