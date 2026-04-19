export interface ChecklistItem {
  id: string;
  text: string;
  articleRef: string;
}

export interface Module {
  id: number;
  name: string;
  legalObligation: string;
  whyMatters: string;
  items: ChecklistItem[];
}

export const MODULES: Module[] = [
  {
    id: 1,
    name: "AI System Classification",
    legalObligation:
      "The EU AI Act establishes a risk-based classification system. High-risk AI systems — those integrated into safety-critical products or used in sensitive domains — face full compliance obligations including conformity assessment, technical documentation, and human oversight requirements.",
    whyMatters:
      "Getting classification right is foundational. Misclassifying a high-risk system as lower-risk exposes your organisation to severe penalties and regulatory action. Even if your system isn't high-risk, limited obligations still apply. Classification determines your entire compliance roadmap.",
    items: [
      {
        id: "1-1",
        text: "Is your AI integrated into a product covered by EU safety legislation (e.g. medical devices, machinery, aviation)?",
        articleRef: "Annex II, EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "1-2",
        text: "Does your AI perform biometric identification or categorisation of persons?",
        articleRef: "Annex III, Point 1, EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "1-3",
        text: "Is your AI used in critical infrastructure management (energy, water, transport)?",
        articleRef: "Annex III, Point 2, EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "1-4",
        text: "Does your AI affect access to education or vocational training?",
        articleRef: "Annex III, Point 3, EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "1-5",
        text: "Does your AI assist in employment or HR decisions (e.g. CV screening, performance monitoring)?",
        articleRef: "Annex III, Point 4, EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "1-6",
        text: "Does your AI affect access to essential services (e.g. credit scoring, insurance)?",
        articleRef: "Annex III, Point 5, EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "1-7",
        text: "Is your AI used by law enforcement (e.g. risk assessment, predictive policing)?",
        articleRef: "Annex III, Point 6, EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "1-8",
        text: "Does your AI affect migration, asylum, or border control decisions?",
        articleRef: "Annex III, Point 7, EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "1-9",
        text: "Is your AI used in judicial or democratic processes?",
        articleRef: "Annex III, Point 8, EU AI Act (Regulation 2024/1689)",
      },
    ],
  },
  {
    id: 2,
    name: "Risk Management System",
    legalObligation:
      "Article 9 of the EU AI Act requires providers of high-risk AI systems to establish, implement, document and maintain a risk management system throughout the AI system's lifecycle. This is an iterative, continuous process — not a one-time exercise.",
    whyMatters:
      "A robust risk management system is the backbone of AI Act compliance. It demonstrates due diligence, forms part of your technical documentation, and is subject to scrutiny during conformity assessment. Regulators will expect evidence of systematic risk identification, evaluation, and mitigation — especially for impacts on fundamental rights and vulnerable groups.",
    items: [
      {
        id: "2-1",
        text: "A formal risk management process is documented for the AI system lifecycle",
        articleRef: "Article 9(1), EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "2-2",
        text: "All risks to health, safety, and fundamental rights have been identified and analysed",
        articleRef: "Article 9(2)(a), EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "2-3",
        text: "Likelihood and severity of each risk has been evaluated",
        articleRef: "Article 9(2)(b), EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "2-4",
        text: "Risk mitigation measures have been implemented (by design, safeguards, or operational controls)",
        articleRef: "Article 9(4), EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "2-5",
        text: "Adversarial and foreseeable misuse scenarios have been considered",
        articleRef: "Article 9(2)(c), EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "2-6",
        text: "The risk register is regularly reviewed and updated",
        articleRef: "Article 9(1)(b), EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "2-7",
        text: "Post-market feedback is incorporated into the risk management process",
        articleRef: "Article 9(1)(c), EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "2-8",
        text: "Vulnerable groups (e.g. children) have been specifically considered",
        articleRef: "Article 9(9), EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "2-9",
        text: "A Fundamental Rights Impact Assessment (FRIA) has been conducted or is planned",
        articleRef: "Article 27, EU AI Act (Regulation 2024/1689)",
      },
    ],
  },
  {
    id: 3,
    name: "Data Governance & Quality",
    legalObligation:
      "Article 10 requires that high-risk AI systems use training, validation, and test data that meet specific quality criteria — including relevance, representativeness, and freedom from errors. Data governance practices must address bias and protect special category data.",
    whyMatters:
      "Data quality failures translate directly into AI system failures — biased outputs, unreliable performance, and potential fundamental rights violations. Regulators will scrutinise data provenance, bias testing, and GDPR compliance. Poor data governance is one of the most commonly cited compliance gaps in AI audits.",
    items: [
      {
        id: "3-1",
        text: "Training, validation, and test datasets are documented with sources and provenance",
        articleRef: "Article 10(2)(a), EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "3-2",
        text: "Datasets have been assessed for relevance and representativeness",
        articleRef: "Article 10(2)(b), EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "3-3",
        text: "Data quality issues (errors, noise, missing values) have been identified and addressed",
        articleRef: "Article 10(3), EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "3-4",
        text: "A bias audit has been conducted across all datasets",
        articleRef: "Article 10(2)(f), EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "3-5",
        text: "Bias mitigation measures are in place (re-sampling, debiasing techniques, etc.)",
        articleRef: "Article 10(2)(f), EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "3-6",
        text: "Assumptions made about data are explicitly documented",
        articleRef: "Article 10(2)(d), EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "3-7",
        text: "Data governance procedures cover collection, labelling, cleaning, and versioning",
        articleRef: "Article 10(2), EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "3-8",
        text: "If special category data is used for bias testing, strict safeguards and pseudonymisation are applied",
        articleRef: "Article 10(5), EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "3-9",
        text: "GDPR lawful basis for processing personal data in the AI pipeline has been confirmed",
        articleRef: "Article 10(5) & Recital 67, EU AI Act (Regulation 2024/1689)",
      },
    ],
  },
  {
    id: 4,
    name: "Technical Documentation",
    legalObligation:
      "Article 11 and Annex IV require providers to draw up comprehensive technical documentation before placing a high-risk AI system on the market. This documentation must be kept up to date and made available to national authorities on request.",
    whyMatters:
      "Technical documentation is the primary artefact regulators and Notified Bodies will review. It must demonstrate that the AI system meets all requirements of the Act. Incomplete or outdated documentation is a direct compliance failure and can block market placement or trigger enforcement action.",
    items: [
      {
        id: "4-1",
        text: "A Technical Documentation file (Annex IV) has been compiled",
        articleRef: "Article 11 & Annex IV, EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "4-2",
        text: "System overview, intended purpose, and provider identity are documented",
        articleRef: "Annex IV(1), EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "4-3",
        text: "Model architecture, algorithms, and key design decisions are described",
        articleRef: "Annex IV(2)(a), EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "4-4",
        text: "Training pipeline and data flow are documented (including diagrams if applicable)",
        articleRef: "Annex IV(2)(b), EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "4-5",
        text: "Performance metrics (accuracy, robustness) are documented with conditions and assumptions",
        articleRef: "Annex IV(2)(d), EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "4-6",
        text: "Known limitations and foreseeable failure modes are described",
        articleRef: "Annex IV(2)(e), EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "4-7",
        text: "A risk management summary is included in the documentation",
        articleRef: "Annex IV(4), EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "4-8",
        text: "Test logs are dated and signed off by a responsible person",
        articleRef: "Annex IV(6), EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "4-9",
        text: "The documentation is kept up-to-date with each significant system change",
        articleRef: "Article 11(2), EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "4-10",
        text: "A Post-Market Monitoring Plan is included in the documentation",
        articleRef: "Annex IV(9), EU AI Act (Regulation 2024/1689)",
      },
    ],
  },
  {
    id: 5,
    name: "Logging & Record-Keeping",
    legalObligation:
      "Article 12 requires that high-risk AI systems have automatic logging capabilities built in. Logs must capture key operational events and be retained to enable post-incident investigation and ongoing compliance monitoring.",
    whyMatters:
      "Logs are your evidentiary trail. In the event of an incident, regulators will request logs to understand system behaviour. Without tamper-proof, timestamped, and appropriately retained logs, you cannot demonstrate compliance or defend against liability claims. Deployers must also be informed how to use them.",
    items: [
      {
        id: "5-1",
        text: "The AI system automatically logs key events, inputs, and outputs",
        articleRef: "Article 12(1), EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "5-2",
        text: "Logs are timestamped and protected against tampering",
        articleRef: "Article 12(1)(b), EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "5-3",
        text: "Access to logs is restricted to authorised personnel",
        articleRef: "Article 12(1)(c), EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "5-4",
        text: "A log retention policy of at least 10 years is in place",
        articleRef: "Article 12(1)(d), EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "5-5",
        text: "Deployers are informed how to access and use logs",
        articleRef: "Article 12(2), EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "5-6",
        text: "Logging mechanisms are described in the Technical Documentation",
        articleRef: "Article 12(1) & Annex IV, EU AI Act (Regulation 2024/1689)",
      },
    ],
  },
  {
    id: 6,
    name: "Transparency & User Instructions",
    legalObligation:
      "Article 13 requires providers to supply deployers with clear, accurate instructions for use. These must cover intended purpose, performance characteristics, limitations, and conditions for safe and reliable use of the high-risk AI system.",
    whyMatters:
      "Transparency is foundational to the EU AI Act's trust framework. Deployers who are not adequately informed about how a system works — and how it can fail — cannot make informed decisions or provide effective oversight. Inadequate instructions are a compliance failure that can be identified in routine market surveillance.",
    items: [
      {
        id: "6-1",
        text: "Instructions for use have been drafted for deployers",
        articleRef: "Article 13(1), EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "6-2",
        text: "Instructions include: provider identity, intended purpose, performance metrics, and known limitations",
        articleRef: "Article 13(3), EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "6-3",
        text: "Foreseeable misuse scenarios are described",
        articleRef: "Article 13(3)(b)(vi), EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "6-4",
        text: "Human oversight requirements are explicitly stated in the instructions",
        articleRef: "Article 13(3)(b)(viii), EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "6-5",
        text: "Input data requirements and conditions for reliable performance are specified",
        articleRef: "Article 13(3)(b)(iii), EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "6-6",
        text: "Instructions are written in plain language appropriate for the intended user",
        articleRef: "Article 13(1), EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "6-7",
        text: "Instructions are available in the relevant EU market language(s)",
        articleRef: "Article 13(1), EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "6-8",
        text: "Where applicable, the AI system's ability to explain its outputs is described",
        articleRef: "Article 13(3)(d), EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "6-9",
        text: "Disclosure that users are interacting with an AI is implemented (where applicable)",
        articleRef: "Article 50, EU AI Act (Regulation 2024/1689)",
      },
    ],
  },
  {
    id: 7,
    name: "Human Oversight & Accountability",
    legalObligation:
      "Articles 14 and 17 require that high-risk AI systems enable effective human oversight and that providers have a Quality Management System (QMS) in place. Human operators must be able to monitor, interpret, and override the system's outputs.",
    whyMatters:
      "Human oversight is one of the Act's core principles. AI systems that operate autonomously without adequate human checks pose fundamental rights risks. A QMS demonstrates institutional accountability. Regulators will examine whether human oversight is technically implemented, not merely described on paper.",
    items: [
      {
        id: "7-1",
        text: "The AI system is designed to allow effective human oversight during operation",
        articleRef: "Article 14(1), EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "7-2",
        text: "Human operators can monitor outputs and detect anomalies",
        articleRef: "Article 14(4)(a), EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "7-3",
        text: "A human override or intervention mechanism is technically implemented",
        articleRef: "Article 14(4)(e), EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "7-4",
        text: "The oversight mode is defined: human-in-the-loop, on-the-loop, or in-command",
        articleRef: "Article 14(1), EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "7-5",
        text: "Operators are trained or instructed on how to perform oversight",
        articleRef: "Article 14(4)(c), EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "7-6",
        text: "Automation bias risks are addressed in user training or interface design",
        articleRef: "Article 14(4)(b), EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "7-7",
        text: "A Quality Management System (QMS) is in place covering the AI lifecycle",
        articleRef: "Article 17(1), EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "7-8",
        text: "The QMS includes procedures for corrective and preventive action (CAPA)",
        articleRef: "Article 17(1)(h), EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "7-9",
        text: "Roles and responsibilities for AI compliance are clearly assigned in the organisation",
        articleRef: "Article 17(1)(c), EU AI Act (Regulation 2024/1689)",
      },
    ],
  },
  {
    id: 8,
    name: "Robustness, Accuracy & Security",
    legalObligation:
      "Article 15 requires high-risk AI systems to achieve appropriate levels of accuracy, robustness, and cybersecurity throughout their lifecycle. Systems must be resilient to errors, faults, and adversarial interference.",
    whyMatters:
      "Technical robustness is a direct legal requirement — not merely good practice. An AI system that performs inconsistently, degrades over time, or is vulnerable to adversarial manipulation exposes both the provider and deployer to regulatory and legal liability. Security measures must protect the entire AI pipeline from training to deployment.",
    items: [
      {
        id: "8-1",
        text: "Accuracy metrics are defined, measured, and meet intended use requirements",
        articleRef: "Article 15(1), EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "8-2",
        text: "The AI has been tested under stress conditions and with edge case inputs",
        articleRef: "Article 15(2), EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "8-3",
        text: "Adversarial robustness has been tested (e.g. adversarial examples, evasion attacks)",
        articleRef: "Article 15(3), EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "8-4",
        text: "Cybersecurity measures protect training data integrity (access controls, checksums)",
        articleRef: "Article 15(5), EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "8-5",
        text: "The deployed model is protected against unauthorised access or modification",
        articleRef: "Article 15(5), EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "8-6",
        text: "Input pipelines are secured against injection of malicious data",
        articleRef: "Article 15(5), EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "8-7",
        text: "A fail-safe or fallback mode exists for system failures",
        articleRef: "Article 15(4), EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "8-8",
        text: "Model performance consistency over time is monitored (drift detection)",
        articleRef: "Article 15(2), EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "8-9",
        text: "Adherence to a recognised cybersecurity standard is planned or in place",
        articleRef: "Article 15(5) & Recital 51, EU AI Act (Regulation 2024/1689)",
      },
    ],
  },
  {
    id: 9,
    name: "Conformity Assessment & CE Marking",
    legalObligation:
      "Articles 43–51 require that high-risk AI systems undergo a conformity assessment before being placed on the EU market. Depending on the system type, this may involve a Notified Body or internal assessment. Compliant systems receive CE marking and must be registered in the EU database.",
    whyMatters:
      "Without a completed conformity assessment and CE marking, your AI system cannot legally be placed on the EU market. The assessment must be documented and repeatable — it is not a checkbox but a structured evaluation. Registration in the EU AI Act database (Article 60) is also a mandatory obligation, not optional.",
    items: [
      {
        id: "9-1",
        text: "The appropriate conformity assessment route has been determined (self-assessment vs. Notified Body)",
        articleRef: "Article 43, EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "9-2",
        text: "All Annex IV technical documentation is complete and ready for assessment",
        articleRef: "Article 43(1) & Annex IV, EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "9-3",
        text: "An internal compliance audit has been conducted against all AI Act requirements",
        articleRef: "Article 43(2), EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "9-4",
        text: "If a Notified Body is required, one has been identified and engaged",
        articleRef: "Article 43(1) & Article 44, EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "9-5",
        text: "The EU Declaration of Conformity has been drafted or is in preparation",
        articleRef: "Article 47, EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "9-6",
        text: "CE marking is planned before market placement",
        articleRef: "Article 48, EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "9-7",
        text: "The system has been or will be registered in the EU AI Act public database (Article 60)",
        articleRef: "Article 60, EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "9-8",
        text: "A process exists for assessing substantial modifications that may require re-assessment",
        articleRef: "Article 43(4), EU AI Act (Regulation 2024/1689)",
      },
    ],
  },
  {
    id: 10,
    name: "Post-Market Monitoring & Incident Reporting",
    legalObligation:
      "Articles 61–65 require providers to actively monitor the performance of high-risk AI systems after deployment and to report serious incidents to national market surveillance authorities. A written Post-Market Monitoring (PMM) Plan is mandatory.",
    whyMatters:
      "Compliance does not end at market placement — it is a continuous obligation. Post-market monitoring closes the loop between real-world performance and risk management. Serious incident reporting is a legal duty with defined timelines. Failure to report or inadequate monitoring procedures are significant regulatory risks.",
    items: [
      {
        id: "10-1",
        text: "A written Post-Market Monitoring (PMM) Plan is in place",
        articleRef: "Article 61(1), EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "10-2",
        text: "Key performance metrics are actively collected from the production environment",
        articleRef: "Article 61(2), EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "10-3",
        text: "A review schedule for monitoring data is defined and assigned to a responsible person",
        articleRef: "Article 61(3), EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "10-4",
        text: "Deployers have a clear channel to report anomalies or incidents to the provider",
        articleRef: "Article 61(4), EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "10-5",
        text: "A procedure for investigating and escalating serious incidents is documented",
        articleRef: "Article 62(1), EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "10-6",
        text: "The internal threshold for a 'serious incident' under Article 62 is defined",
        articleRef: "Article 62 & Article 3(49), EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "10-7",
        text: "A report template for notifying national authorities is ready",
        articleRef: "Article 62(1), EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "10-8",
        text: "Contact details for relevant national market surveillance authorities are known",
        articleRef: "Article 63, EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "10-9",
        text: "Post-market findings feed back into the risk management system",
        articleRef: "Article 61(3) & Article 9, EU AI Act (Regulation 2024/1689)",
      },
      {
        id: "10-10",
        text: "Full compliance re-evaluations are scheduled at least annually",
        articleRef: "Article 61(3), EU AI Act (Regulation 2024/1689)",
      },
    ],
  },
];
