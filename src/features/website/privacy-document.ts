import type { LegalDocument } from "./legal-document";

export const privacyDocument: LegalDocument = {
  title: "Privacy Policy",
  version: "1.0",
  effectiveDate: null,
  sections: [
    {
      title: "1. Introduction",
      blocks: [
        "VocaClin is an educational platform designed to support language learning, healthcare communication, examination preparation and institutional learning.",
        "This Privacy Policy explains how VocaClin collects, uses, stores, shares and protects personal information when individuals and institutions use our website and services.",
      ],
    },
    {
      title: "2. Information We Collect",
      blocks: [
        "Depending on how you use VocaClin, we may collect the following information.",
        {
          subheading: "Account information",
        },
        [
          "Name.",
          "Email address.",
          "Authentication and account identifiers.",
          "Profile information.",
          "Language and communication preferences.",
        ],
        {
          subheading: "Learning information",
        },
        [
          "Educational and professional interests.",
          "Self-reported language proficiency.",
          "Learning goals and preferences.",
          "Course enrolments and activity history.",
          "Examination responses, attempts and results.",
          "Learning progress and completion records.",
        ],
        {
          subheading: "Institutional information",
        },
        [
          "Institution name and contact details.",
          "Authorized representative information.",
          "Membership and role information.",
          "Cohort and assignment records.",
          "Relevant institutional administration information.",
        ],
        {
          subheading: "Website and communication information",
        },
        [
          "Contact form submissions.",
          "Institutional enquiries.",
          "Feedback and support requests.",
          "Career application information, where applicable.",
        ],
        {
          subheading: "Technical information",
        },
        [
          "IP address.",
          "Browser and device information.",
          "Session information.",
          "Application usage information.",
          "Security, diagnostic and operational records.",
        ],
      ],
    },
    {
      title: "3. How We Use Information",
      blocks: [
        "We process information for purposes including:",
        [
          "Creating and managing user accounts.",
          "Providing educational content and learning experiences.",
          "Conducting examinations and displaying results.",
          "Maintaining learning progress and completion records.",
          "Supporting institutional learning and administration.",
          "Responding to enquiries and support requests.",
          "Processing career applications where applicable.",
          "Maintaining platform security and preventing misuse.",
          "Improving platform functionality and reliability.",
          "Fulfilling applicable legal and regulatory obligations.",
        ],
        "Where consent is required, we will request it for the relevant processing purpose.",
      ],
    },
    {
      title: "4. Institutional Access",
      blocks: [
        "When you participate in institution-sponsored learning, authorized institution representatives may access information relevant to your institutional membership, assigned learning activities, examinations and results.",
        "Institutional access is limited by applicable permissions and the purpose for which the information is provided.",
        "Joining an institution does not automatically grant that institution unrestricted access to your independent personal learning records.",
      ],
    },
    {
      title: "5. Cookies and Similar Technologies",
      blocks: [
        "VocaClin may use cookies and similar technologies to:",
        [
          "Maintain authenticated sessions.",
          "Remember applicable preferences.",
          "Protect accounts and platform resources.",
          "Support essential website functionality.",
        ],
        "Where optional analytics or other non-essential technologies are introduced, applicable notices and consent controls will be provided as required.",
      ],
    },
    {
      title: "6. Third-Party Service Providers",
      blocks: [
        "VocaClin may use authorized third-party service providers to support its operations, including:",
        [
          "Clerk for authentication and identity management.",
          "MongoDB Atlas for database infrastructure.",
          "Vercel for application hosting and delivery.",
          "Zoho for approved communication and email services.",
        ],
        "These services may process information necessary to perform their respective functions.",
        "Personal information may also be disclosed where required by applicable law, lawful authorities or legitimate security and operational requirements.",
      ],
    },
    {
      title: "7. Data Security",
      blocks: [
        "VocaClin uses technical and organizational safeguards designed to protect personal information, including:",
        [
          "Secure authentication.",
          "Role-based access controls.",
          "Multi-factor authentication for privileged staff.",
          "Institutional data isolation.",
          "Activity and security auditing.",
          "Restricted administrative access.",
          "Authorized data recovery procedures.",
        ],
        "Although we take reasonable measures to protect information, no electronic system can guarantee absolute security.",
      ],
    },
    {
      title: "8. Data Retention",
      blocks: [
        "Personal information is retained only for as long as reasonably necessary for the applicable processing purpose, legitimate operational requirements or legal obligations.",
        "Certain examination records, institutional records, security logs and audit records may need to be retained after account closure.",
        "Where applicable, information may be deleted or anonymized in accordance with approved retention policies.",
      ],
    },
    {
      title: "9. Your Privacy Rights",
      blocks: [
        "Subject to applicable law, you may request to:",
        [
          "Access information associated with your account.",
          "Correct inaccurate or incomplete personal information.",
          "Obtain a copy of permitted personal information.",
          "Withdraw consent where processing relies on consent.",
          "Request account closure.",
          "Request deletion of eligible personal information.",
          "Raise a privacy-related grievance.",
        ],
        "Some requests may require identity verification.",
        "Applicable legal obligations, institutional responsibilities and lawful retention requirements may limit particular requests.",
        "Where applicable, you may also exercise nomination and complaint rights provided under relevant data protection laws.",
      ],
    },
    {
      title: "10. Age Eligibility",
      blocks: [
        "The initial VocaClin release is intended for individuals aged 18 years and above.",
        "Users must not provide false information regarding their eligibility.",
        "Services intended for minors will require separately approved safeguards and policies.",
      ],
    },
    {
      title: "11. International Processing",
      blocks: [
        "Depending on the configured service providers and infrastructure, personal information may be processed or stored in different jurisdictions.",
        "Such processing is subject to applicable law and relevant contractual and security safeguards.",
      ],
    },
    {
      title: "12. Sensitive Information",
      blocks: [
        "VocaClin is an educational platform and is not intended to store actual patient medical records.",
        "Users must not submit confidential patient information, medical records or other sensitive third-party information without appropriate authorization and a supported purpose.",
      ],
    },
    {
      title: "13. Changes to This Privacy Policy",
      blocks: [
        "We may update this Privacy Policy to reflect changes in our services, operational practices or applicable legal requirements.",
        "Material changes will be communicated through appropriate channels. Additional consent will be requested where required.",
      ],
    },
    {
      title: "14. Contact and Grievances",
      blocks: [
        "For privacy questions, personal-data requests or grievances, contact:",
        {
          label: "VocaClin Support",
        },
        "Email: care@vocaclin.cv",
        "Website: https://vocaclin.cv",
        "Requests will be reviewed through the applicable privacy and grievance-handling procedures.",
        "Where applicable, users may escalate unresolved grievances to the relevant authority under applicable law.",
      ],
    },
    {
      title: "15. Service Operator",
      blocks: [
        "The registered legal entity responsible for operating VocaClin, its registered business address and designated privacy or grievance contact details will be confirmed by the company before this policy becomes effective.",
      ],
    },
  ],
};
