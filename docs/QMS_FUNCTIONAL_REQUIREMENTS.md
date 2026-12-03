# PharmaAI — Quality Management System (QMS)
## Complete Functional Requirements and Module Specification

**Document Type:** Functional Requirements Specification (FRS)  
**Project:** PharmaAI  
**Module:** Quality Management System (QMS)  
**Primary Users:** Quality Assurance, Quality Control, Laboratory, Manufacturing, Investigation, CAPA, and Quality Management teams  
**Purpose:** To manage pharmaceutical quality events from initial identification through investigation, corrective action, verification, review, and closure.

---

# 1. Project Overview

## 1.1 What is the QMS Module?

The Quality Management System (QMS) is a digital platform for managing quality-related activities in a pharmaceutical company.

During pharmaceutical manufacturing, problems may occur in laboratory testing, raw materials, production, packaging, equipment, documentation, or other processes. These problems must be recorded, investigated, evaluated, corrected, and documented.

The QMS module provides a centralized system for managing these activities.

Instead of maintaining separate spreadsheets, paper records, email conversations, and manually prepared reports, authorized users can manage quality events, investigations, root causes, CAPAs, changes, deadlines, documents, and approvals through one connected system.

## 1.2 Main Objectives

The QMS module should:

1. Register and track pharmaceutical quality problems.
2. Support deviation and Out-of-Specification (OOS) investigations.
3. Identify and document root causes.
4. Manage corrective and preventive actions (CAPA).
5. Control changes to procedures, equipment, processes, and other quality-related items.
6. Evaluate quality data and recurring trends.
7. Compare specifications against supporting documents through Variant Analysis.
8. Provide access to relevant SOPs, guidelines, and historical records.
9. Track deadlines, overdue activities, and extension requests.
10. Maintain review, approval, and audit records.
11. Provide management with an overview of quality performance.
12. Support controlled, evidence-based pharmaceutical quality decisions.

## 1.3 Example Used Throughout This Document

A pharmaceutical company manufactures a batch of Paracetamol tablets.

- Product: Paracetamol Tablets
- Batch number: PCM-2026-101
- Required active ingredient content: 95%–105%
- Laboratory result: 92%

The result is outside the approved specification and must be evaluated through the applicable OOS procedure.

The batch must not be released merely because the software has recorded the event or completed an investigation. Its disposition must follow approved procedures and authorized quality review.

This example illustrates how the different QMS functionalities work together.

---

# 2. Users and Responsibilities

The system should support role-based access and responsibilities.

## 2.1 Quality Control (QC)

Responsibilities:
- Record laboratory results.
- Identify and report OOS results.
- Provide laboratory records and supporting evidence.
- Participate in laboratory investigations.
- Supply test results for trend analysis.

## 2.2 Quality Assurance (QA)

Responsibilities:
- Review quality events.
- Assign or coordinate investigations.
- Review root-cause conclusions.
- Manage CAPA activities.
- Review proposed changes.
- Verify evidence and approve activities according to assigned authority.
- Authorize quality decisions where permitted.

## 2.3 Manufacturing Team

Responsibilities:
- Provide batch manufacturing records.
- Explain production activities and process deviations.
- Participate in investigations.
- Implement approved manufacturing actions.
- Complete assigned training and process changes.

## 2.4 Laboratory or Investigation Team

Responsibilities:
- Review test procedures and instrument records.
- Investigate laboratory errors.
- Examine samples, calculations, and test data.
- Document evidence and conclusions.
- Recommend appropriate follow-up actions.

## 2.5 CAPA Owners

Responsibilities:
- Accept assigned actions.
- Define implementation steps and target dates.
- Upload evidence of completion.
- Participate in effectiveness verification.

## 2.6 Quality Manager or Authorized Approver

Responsibilities:
- Review investigation reports and supporting evidence.
- Approve, reject, or return submissions for correction.
- Review extension requests.
- Approve changes within their authority.
- Record final quality decisions.

## 2.7 System Administrator

Responsibilities:
- Manage authorized users and roles.
- Configure permitted system settings.
- Maintain access controls.
- Support system operation and configuration.

A user should only be able to perform actions permitted by their assigned role. Administrative access must not be granted automatically when authentication fails.

---

# 3. Complete QMS Navigation

The QMS interface contains the following 13 tabs.

| No. | Tab | Primary purpose |
|---|---|---|
| 1 | Executive QMS Dashboard | View overall quality status |
| 2 | Quality Event Register | Register and track quality events |
| 3 | Deviations Management | Record and manage process deviations |
| 4 | Investigations & OOS | Investigate quality problems and failed test results |
| 5 | Root Cause Analysis | Identify and document underlying causes |
| 6 | CAPA Management | Manage corrective and preventive actions |
| 7 | Change Control | Evaluate and approve planned changes |
| 8 | QbD & ICH Guidelines | Manage quality-by-design concepts and guideline-related information |
| 9 | Trending & Analytics | Identify patterns in historical quality data |
| 10 | SLA & Due Date Extensions | Monitor deadlines and extension requests |
| 11 | Variant Analysis | Compare approved specifications with input documents |
| 12 | Knowledge Center | Search quality documents and retrieve supporting information |
| 13 | Part 11 Approvals | Manage configured review and electronic-signature workflows |

The dashboard provides monitoring across the process. Other tabs perform specific quality-management tasks. Not every event requires every tab, and some activities can occur in parallel.

---

# 4. Detailed Functional Requirements for Each Tab

# Tab 1: Executive QMS Dashboard

## 4.1 Purpose

The Executive QMS Dashboard provides a consolidated overview of quality performance.

It should allow QA managers and other authorized users to understand the current status of quality events, investigations, CAPAs, deadlines, and historical trends without opening every record individually.

## 4.2 Information Displayed

The dashboard should display the following metrics where the necessary data is available:

- Total quality events.
- Open quality events.
- Events awaiting review.
- Open investigations.
- Overdue investigations.
- Open CAPAs.
- Overdue CAPAs.
- CAPAs awaiting effectiveness verification.
- Events grouped by type.
- Events grouped by severity or risk.
- Monthly or quarterly event trends.
- On-time closure rate.
- CAPA effectiveness status.
- Upcoming deadlines.
- Recently updated quality records.

Every metric must be calculated from actual system records using a defined calculation rule.

## 4.3 What Data Does the Dashboard Collect?

The dashboard should primarily obtain data from the other QMS modules instead of requiring users to enter the same information again.

Examples:
- Event counts from the Quality Event Register.
- Investigation statuses from Investigations & OOS.
- CAPA statuses from CAPA Management.
- Deadlines from SLA Management.
- Approval statuses from the approval workflow.
- Historical event counts from stored quality records.

## 4.4 User Actions

Authorized users should be able to:

1. Filter data by date range.
2. Filter by event type.
3. Filter by status.
4. Filter by product or batch where supported.
5. Select a metric and open its underlying records.
6. View overdue items.
7. Open individual records for further action.
8. Export authorized reports if export functionality is enabled.

## 4.5 Expected Output

A management overview showing:
- What problems exist.
- Which activities are pending.
- Which deadlines are approaching or overdue.
- Whether recurring quality problems are increasing or decreasing.

**Important:** Dashboard figures must reflect actual stored records. Seeded demonstration data must not be presented as real production information.

---

# Tab 2: Quality Event Register

## 4.6 Purpose

The Quality Event Register is the primary place to record and track quality problems.

A quality event is a recorded incident or observation that may affect product quality, patient safety, data integrity, or compliance.

## 4.7 Supported Event Types

The system should support relevant categories such as:

- Deviations.
- Out-of-Specification (OOS) results.
- Customer or product complaints.
- Temperature or environmental excursions.
- Audit findings.
- Other configured quality events.

The exact event categories should be configurable according to company procedures.

## 4.8 Information to Collect

When creating a quality event, the system should capture:

### A. Basic Information
- Unique event ID.
- Event title.
- Event type.
- Date and time discovered.
- Date and time the event occurred, if known.
- Reporting user.
- Department or site.
- Product name.
- Batch or lot number, where applicable.

### B. Event Description
- What happened.
- Where it happened.
- How it was identified.
- Which process or activity was involved.
- Whether the problem is ongoing.
- Initial containment measures.

### C. Quality Impact
- Preliminary severity.
- Potential product-quality impact.
- Potential patient-safety impact.
- Potential data-integrity impact.
- Initial risk assessment.
- Reason for the assigned classification.

### D. Supporting Evidence
- Laboratory reports.
- Batch manufacturing records.
- Photographs, where applicable.
- Equipment records.
- Relevant documents.
- Other supporting evidence.

### E. Tracking Information
- Assigned owner.
- Current status.
- Review status.
- Investigation requirement.
- Target dates.
- Related event IDs.

## 4.9 How the User Registers an Event

1. Select Create New Event.
2. Select the event category.
3. Enter the product, batch, and event details.
4. Enter the initial assessment.
5. Attach supporting records.
6. Save the event.
7. Submit it for review or investigation according to the configured workflow.

The system should generate a unique event ID and maintain its status.

## 4.10 Evaluation Rules

The system should check:
- Required fields are complete.
- The event ID is unique.
- Dates are valid.
- Required evidence is provided when applicable.
- The event category is valid.
- The user has permission to create or submit the record.
- Duplicate or related events can be identified for review.

Automated checks should not replace a qualified person's risk assessment.

## 4.11 Expected Output

A quality event record containing the original report, initial classification, evidence, ownership, status, and links to associated records.

## 4.12 Example

The QC team records a result of 92% against a specification of 95%–105%.

The system creates an OOS event and makes the record available for the required review and investigation.

---

# Tab 3: Deviations Management

## 4.13 Purpose

Deviation Management handles departures from approved procedures, manufacturing instructions, specifications, or established process conditions.

An OOS result does not automatically prove that a deviation occurred. A deviation should be recorded when there is an actual or suspected departure requiring assessment under the applicable procedure.

## 4.14 Information to Collect

- Deviation ID.
- Related quality event ID.
- Product and batch.
- Department or manufacturing area.
- Date and time of deviation.
- Approved procedure or instruction involved.
- Expected process or condition.
- Actual process or condition.
- Description of the difference.
- Immediate actions taken.
- Preliminary impact assessment.
- Responsible personnel.
- Supporting evidence.
- Assigned investigation owner.
- Required completion date.

## 4.15 Functional Workflow

1. Create a deviation record.
2. Link it to an existing quality event when applicable.
3. Describe the expected and actual conditions.
4. Record immediate containment actions.
5. Assess potential quality impact.
6. Assign the record for investigation.
7. Update the record with findings and related actions.
8. Submit it for review and closure when required criteria are satisfied.

## 4.16 Evaluation Requirements

The system should help reviewers determine:
- Whether the event represents a deviation.
- Whether the product or process may be affected.
- Whether additional investigation is required.
- Whether related batches, equipment, or procedures should be reviewed.
- Whether CAPA is necessary.
- Whether the event requires escalation.

The system should preserve the original reported information and record subsequent changes.

## 4.17 Expected Output

A documented deviation record with an impact assessment, investigation references, assigned actions, and a traceable status history.

## 4.18 Example

The manufacturing record shows that mixing stopped before the approved duration. The deviation record documents the actual duration, the approved requirement, and the affected batch.

---

# Tab 4: Investigations & OOS

## 4.19 Purpose

This tab supports structured investigations into quality problems, particularly failed laboratory results and other events requiring evidence-based analysis.

OOS means **Out of Specification**: a test result that does not meet an established specification.

## 4.20 Investigation Types

Depending on company procedures and the nature of the event, investigations may include:

- Laboratory investigation.
- Manufacturing or production investigation.
- Raw-material investigation.
- Equipment-related investigation.
- Documentation or data-integrity investigation.
- Other applicable investigation categories.

The investigation must follow the company's approved SOP and applicable requirements.

## 4.21 Information to Collect

### Investigation Identification
- Investigation ID.
- Related quality event ID.
- Related deviation ID, if applicable.
- Product and batch.
- Investigation type.
- Investigation owner.
- Start date.
- Target completion date.

### Laboratory Investigation
- Original test result.
- Specification limits.
- Test method.
- Sample identification.
- Sample preparation details.
- Instrument identification.
- Instrument calibration and maintenance records.
- Analyst and reviewer details.
- Raw data and calculations.
- Potential laboratory errors.
- Retest or resampling information, where justified and permitted.

### Manufacturing Investigation
- Batch manufacturing records.
- Raw-material details.
- Equipment records.
- Process parameters.
- Environmental conditions.
- Operator records.
- Deviations and changes.
- Related batch history.

### Investigation Findings
- Evidence reviewed.
- Observations.
- Hypotheses considered.
- Tests or checks performed.
- Findings.
- Conclusions.
- Quality and product impact.
- Recommended next steps.

## 4.22 Functional Workflow

1. Open or create an investigation associated with the event.
2. Define the investigation scope.
3. Review the original result and supporting data.
4. Examine laboratory-related causes.
5. Expand the investigation where necessary.
6. Collect manufacturing and other relevant evidence.
7. Document each finding.
8. Identify the most supportable conclusion.
9. Link the investigation to Root Cause Analysis.
10. Submit the report for review.

## 4.23 Important Evaluation Rules

- Preserve the original OOS result.
- Do not automatically invalidate an OOS result because a later result passes.
- Retesting and resampling must be justified and controlled.
- Record the evidence supporting the conclusion.
- Distinguish confirmed causes from possible causes.
- Do not close an investigation with unsupported conclusions.
- Record additional actions when the investigation is inconclusive.
- Escalate potential product-quality or patient-safety risks.

## 4.24 Expected Output

A documented investigation report containing the scope, evidence, analysis, conclusions, impact assessment, and recommended actions.

---

# Tab 5: Root Cause Analysis (RCA)

## 4.25 Purpose

Root Cause Analysis identifies the underlying reason a problem occurred.

The investigation establishes what happened and gathers evidence. RCA organizes and evaluates that evidence to determine why it happened.

## 4.26 Supported Analysis Methods

### A. 5 Whys

The user repeatedly asks why the problem occurred until the evidence identifies an actionable underlying cause.

### B. 6M Fishbone Analysis

The investigation can organize potential causes into categories:

- Man / People.
- Machine.
- Method.
- Material.
- Measurement.
- Milieu / Environment.

The categories help organize possible explanations. They do not establish that a cause is true.

## 4.27 Information to Collect

- Related event and investigation IDs.
- Problem statement.
- Investigation findings.
- Potential causes.
- Evidence supporting each cause.
- Evidence contradicting each cause.
- Analysis method.
- Confirmed root cause or unresolved status.
- Contributing factors.
- Product or process impact.
- RCA reviewer.
- Review date.

## 4.28 Functional Requirements

The system should allow users to:

1. Create an RCA record.
2. Link it to an investigation.
3. Build a 5 Whys analysis.
4. Create a Fishbone diagram.
5. Record potential and confirmed causes separately.
6. Attach supporting evidence.
7. Identify contributing factors.
8. Document the final conclusion.
9. Submit the RCA for review.
10. Link the confirmed cause to CAPA actions.

## 4.29 Evaluation Rules

A root cause should not be marked as confirmed merely because it is plausible.

The reviewer should evaluate:
- Whether the evidence supports the cause.
- Whether alternative explanations were considered.
- Whether the cause explains the observed failure.
- Whether contributing factors exist.
- Whether the proposed actions address the cause.

## 4.30 Expected Output

A reviewed RCA record identifying the confirmed cause, supporting evidence, contributing factors, and the actions needed to address them.

---

# Tab 6: CAPA Management

## 4.31 Purpose

CAPA stands for **Corrective and Preventive Action**.

This tab manages actions taken to correct an existing problem and prevent its recurrence.

A correction addresses the immediate issue. Corrective action addresses its cause. Preventive action reduces the risk of similar issues occurring elsewhere.

## 4.32 Information to Collect

- CAPA ID.
- Related event ID.
- Related investigation and RCA IDs.
- Problem statement.
- Root cause.
- Action type.
- Action description.
- Responsible owner.
- Target date.
- Required resources.
- Implementation evidence.
- Completion date.
- Effectiveness criteria.
- Effectiveness reviewer.
- Verification date.
- Final status.

## 4.33 Functional Workflow

1. Create a CAPA linked to the quality event or RCA.
2. Document the cause being addressed.
3. Define the corrective and preventive actions.
4. Assign an owner to each action.
5. Set target dates and completion criteria.
6. Review and approve the plan where required.
7. Implement the actions.
8. Upload evidence of completion.
9. Verify implementation.
10. Perform an effectiveness check after an appropriate period or number of batches.
11. Close the CAPA when all required criteria are met.

## 4.34 Example

Confirmed cause: The mixing process did not follow the approved duration.

Possible actions:
- Review and control the mixing procedure.
- Improve monitoring or process controls.
- Train relevant operators.
- Verify the updated process through appropriate checks.
- Evaluate subsequent batches for recurrence.

The exact action plan must be based on the actual investigation findings.

## 4.35 Evaluation Rules

The system should verify:
- Every action has an owner.
- Every action has an appropriate due date.
- Completion evidence is provided.
- Required reviews are complete.
- Effectiveness criteria are measurable.
- Effectiveness checks are completed.
- Failed effectiveness checks trigger reassessment or additional actions.

Closing an action should not automatically mean the CAPA is effective.

## 4.36 Expected Output

A complete CAPA record showing planned actions, ownership, due dates, implementation evidence, effectiveness results, and closure approval.

---

# Tab 7: Change Control

## 4.37 Purpose

Change Control manages planned changes that may affect pharmaceutical product quality, manufacturing, documentation, equipment, systems, or validated processes.

A change should be evaluated before implementation according to the company's procedures.

## 4.38 Types of Changes

Examples include:
- Manufacturing procedure changes.
- Equipment or instrument changes.
- Supplier or raw-material changes.
- Specification changes.
- Software or computerized-system changes.
- Facility or process changes.
- Changes to controlled SOPs.

## 4.39 Information to Collect

- Change control ID.
- Change title and description.
- Requesting department and user.
- Reason for change.
- Current state.
- Proposed state.
- Related CAPA or event ID.
- Affected products and processes.
- Quality risk assessment.
- Regulatory impact assessment.
- Validation requirements.
- Training requirements.
- Required reviewers.
- Implementation plan.
- Target date.
- Verification evidence.
- Closure decision.

## 4.40 Functional Workflow

1. Submit a change request.
2. Explain why the change is necessary.
3. Identify affected products, documents, equipment, and processes.
4. Assess risks and regulatory implications.
5. Define required testing, validation, and training.
6. Obtain required approvals.
7. Implement the approved change.
8. Verify that implementation was successful.
9. Close the change after required documentation is complete.

## 4.41 Expected Output

A traceable record of the proposed change, its assessment, approvals, implementation evidence, and verification.

---

# Tab 8: QbD & ICH Guidelines

## 4.42 Purpose

This tab supports quality-by-design concepts and access to relevant pharmaceutical quality guidance.

QbD means **Quality by Design**. It focuses on understanding the relationship between product quality and the materials, processes, and parameters used to manufacture the product.

ICH is the International Council for Harmonisation of Technical Requirements for Pharmaceuticals for Human Use.

## 4.43 Important Concepts

### Critical Quality Attributes (CQAs)

Product characteristics that must remain within appropriate limits to ensure the required quality.

Example: Active ingredient content.

### Critical Process Parameters (CPPs)

Process parameters whose variability can affect a relevant quality attribute.

Example: Mixing time, if evidence establishes it as critical for the process.

### Design Space

A scientifically justified range of process or material conditions demonstrated to provide the required quality.

### ICH Guidance

Relevant guidelines may include:
- ICH Q8 — Pharmaceutical Development.
- ICH Q9 — Quality Risk Management.
- ICH Q10 — Pharmaceutical Quality System.
- ICH Q11 — Development and Manufacture of Drug Substances.
- ICH Q12 — Product Lifecycle Management.

The relevance of a guideline depends on the specific activity and applicable regulatory context.

## 4.44 Information to Collect

Where supported by the implementation:
- Product and process identifiers.
- CQAs.
- CPPs.
- Material attributes.
- Parameter ranges.
- Risk assessments.
- Supporting studies.
- Scientific justification.
- Relevant guideline references.
- Links to deviations, CAPAs, and change controls.

## 4.45 Functional Requirements

The system should allow authorized users to:
1. View relevant quality concepts and guidance.
2. Record or review product-quality attributes.
3. Associate process parameters with quality attributes.
4. Link supporting scientific evidence.
5. Record risk assessments.
6. Reference relevant guidelines.
7. Connect quality findings with change control or CAPA records where appropriate.

## 4.46 Expected Output

A structured record of quality attributes, process parameters, supporting rationale, and relevant guideline references.

The system should not claim that a product or process is compliant solely because a guideline has been referenced.

---

# Tab 9: Trending & Analytics

## 4.47 Purpose

Trending & Analytics evaluates historical quality records to identify recurring problems, patterns, and possible risks.

Individual events help explain specific problems. Trending helps determine whether multiple events may indicate a larger systemic issue.

## 4.48 Information Used

- Quality event dates.
- Event categories.
- Product and batch identifiers.
- Severity and risk classifications.
- Investigation outcomes.
- Root causes.
- CAPA status.
- Test results.
- Site or department.
- Equipment identifiers.
- Closure and recurrence data.

## 4.49 Functional Requirements

The system should support applicable analyses such as:

- Event counts by type.
- Events by product, site, or department.
- Monthly and quarterly trends.
- OOS trends.
- Deviation trends.
- CAPA recurrence analysis.
- Pareto charts.
- Overdue-action analysis.
- Statistical process-control charts where the data and method are suitable.
- Export of authorized reports.

## 4.50 Evaluation Requirements

The system should:
1. Use consistent event classifications.
2. Define the date range and denominator for rate calculations.
3. Distinguish counts from rates.
4. Handle missing data transparently.
5. Use appropriate statistical methods.
6. Avoid presenting correlation as proof of cause.
7. Allow users to inspect the records behind a chart.
8. Record relevant filters and reporting periods.

Statistical measures such as control limits or process capability indices should only be shown when the data supports their calculation and interpretation.

## 4.51 Example

If several batches have low active ingredient results, the trend report can highlight the repeated pattern.

The quality team can then assess whether a broader investigation or additional CAPA is necessary.

## 4.52 Expected Output

Charts, summary reports, filtered event lists, and documented observations that support quality review.

---

# Tab 10: SLA & Due Date Extensions

## 4.53 Purpose

This tab monitors target dates and overdue quality activities.

SLA in this context refers to the configured timelines or service-level targets for completing activities.

It should not impose one universal investigation deadline unless that deadline is established by the applicable company procedure or requirement.

## 4.54 Information to Collect

- Linked event, investigation, or CAPA ID.
- Activity type.
- Assigned owner.
- Original target date.
- Current approved due date.
- Current status.
- Days overdue.
- Extension request date.
- Reason for extension.
- Risk or impact of delay.
- Proposed new date.
- Reviewer and decision.
- Approval date.
- Supporting evidence.

## 4.55 Functional Workflow

1. Read the configured target dates for quality activities.
2. Display upcoming and overdue activities.
3. Notify or flag responsible users according to configuration.
4. Allow an authorized user to request an extension.
5. Collect the reason and proposed new date.
6. Route the request to the appropriate reviewer.
7. Record approval or rejection.
8. Update the due date only when authorized.
9. Retain the original due date and extension history.

## 4.56 Evaluation Requirements

The system should:
- Flag overdue work.
- Distinguish pending extensions from approved extensions.
- Prevent unauthorized date changes.
- Record reasons for delays.
- Retain extension history.
- Escalate overdue activities where configured.
- Avoid treating an extension as proof that the underlying quality activity is complete.

## 4.57 Expected Output

A deadline dashboard, overdue list, extension-request records, and a traceable history of due-date decisions.

---

# Tab 11: Variant Analysis

## 4.58 Purpose

Variant Analysis is a document-comparison workflow that compares an approved specification against one or more input documents.

It can help identify whether reported values match requirements, fall outside limits, are missing, or conflict with other information.

It is related to QMS because its findings can provide supporting evidence for quality events and investigations.

## 4.59 Supported Workflow

The reported interface contains three main stages:

1. Specification Library.
2. Input Documents.
3. Variant Analysis Results.

The reported supported input formats are PDF and Word DOCX. Other formats, including Excel, should not be assumed to be supported unless the implementation is updated and tested.

## 4.60 Stage A: Specification Library

### Purpose

Store and select the master specification used for comparison.

### Information to Collect

- Specification ID.
- Specification title.
- Product or material.
- Specification version.
- Effective date, where applicable.
- Approval status.
- Source document.
- Extracted requirements.
- Measurement units.
- Minimum and maximum limits.
- Requirement descriptions.
- Relevant section or page references.

### Functional Requirements

The system should allow users to:
1. Upload a specification.
2. Extract its content.
3. Review the extracted requirements.
4. Correct extraction errors through an authorized workflow.
5. Confirm units and boundary conditions.
6. Save the specification.
7. Select the correct approved version for an analysis.

The system must not treat an unapproved document as an approved specification merely because it was uploaded.

## 4.61 Stage B: Input Documents

### Purpose

Upload the documents that will be compared against the selected specification.

### Examples

- Certificate of Analysis (CoA).
- Batch test report.
- Laboratory report.
- Other relevant batch or quality records.

### Information to Collect

- Input document ID.
- File name and type.
- Associated product and batch.
- Uploading user.
- Upload date.
- Document source.
- Document version or date where available.
- Extraction status.
- Extracted values and units.
- Page or section references.

### Functional Requirements

The system should:
1. Allow multiple supported documents to be uploaded.
2. Validate file type and size.
3. Extract document text and relevant values.
4. Preserve the original file.
5. Record extraction errors.
6. Allow users to review extracted data.
7. Associate documents with the correct product and batch.

## 4.62 Stage C: Variant Analysis Results

### Purpose

Compare the extracted input values against the requirements of the selected specification.

### Information to Record

- Analysis ID.
- Selected specification ID and version.
- Input document IDs.
- Requirement being evaluated.
- Extracted input value.
- Expected limit or condition.
- Unit of measurement.
- Comparison result.
- Source page or section.
- Explanation of the result.
- Confidence or review status, where implemented.
- Reviewer comments.
- Final review status.

### Comparison Outcomes

The system may use categories such as:

- Match.
- Variation.
- Missing.
- Additional.
- Conflicting.
- Partial.
- Inconclusive.

These categories should have clear definitions in the user interface.

### Example

Specification:
- Minimum: 95%.
- Maximum: 105%.

Input report:
- Active ingredient content: 92%.

Expected result:
- Flag the value as outside the specified range.
- Show the actual value and permitted range.
- Identify the source document and page.
- Explain why the value was flagged.
- Allow an authorized user to review the finding.

### Comparison Logic

For a simple inclusive range:

- Match if the value is at least the minimum and no greater than the maximum.
- Variation if the value falls outside the permitted range.
- Missing if the required value cannot be found.
- Inconclusive if extraction, units, or evidence do not permit a reliable comparison.

Other requirement types may use:
- RANGE.
- NMT — Not More Than.
- NLT — Not Less Than.
- EQUAL.

The system must account for units, rounding, inclusive or exclusive boundaries, and the specific specification rule.

### Evaluation Rules

The system should:
1. Compare values against the correct specification version.
2. Preserve the original extracted value.
3. Avoid silently converting incompatible units.
4. Identify missing or conflicting information.
5. Provide traceable source references.
6. Distinguish document extraction errors from actual quality failures.
7. Allow human review of uncertain findings.
8. Export the comparison results when permitted.
9. Allow findings to be linked to QMS events where supported.

### Expected Output

A comparison matrix showing each requirement, the value found in each input document, the expected limit, the outcome, and the supporting evidence.

**Important:** Variant Analysis provides comparison results. It does not independently authorize batch release, rejection, or other regulated quality decisions.

---

# Tab 12: Knowledge Center

## 4.63 Purpose

The Knowledge Center helps users find relevant information in the available quality-document repository.

It can support quality investigations by retrieving SOPs, technical documents, specifications, manuals, and historical records.

## 4.64 Document Types

Depending on the configured parser and repository, the module may support:
- PDF documents.
- Word documents.
- PowerPoint documents.
- SOPs and quality manuals.
- Specifications.
- Validation documents.
- Other configured quality references.

The current implementation must be checked to confirm the actual supported formats and document types.

## 4.65 Information to Collect

For each document:
- Document ID.
- Title.
- Document type.
- File name.
- Version.
- Effective date.
- Approval status.
- Source or department.
- Uploading user.
- Upload date.
- Access permissions.
- Extracted text.
- Page or section references.
- Processing status.

For each user query:
- Search query.
- Retrieved document references.
- Relevant passages.
- Generated response, if applicable.
- Source citations.
- Feedback or review outcome, if implemented.

## 4.66 Functional Workflow

1. Upload or register an authorized document.
2. Extract text from the document.
3. Divide the text into searchable sections.
4. Index the sections for retrieval.
5. Allow users to search or ask questions.
6. Retrieve relevant document passages.
7. Generate an evidence-based response if AI answering is enabled.
8. Display the relevant source references.
9. Allow users to open and verify the original documents.

## 4.67 Evaluation Requirements

The system should:
- Prefer relevant and authorized documents.
- Preserve source references.
- Identify when evidence is insufficient.
- Avoid presenting unsupported statements as facts.
- Respect document access permissions.
- Distinguish current approved documents from obsolete or draft documents.
- Allow the user to verify the cited source.
- Record document version information where available.

The system should be designed to reduce unsupported AI answers, but it must not claim that hallucinations are impossible.

## 4.68 Example

An investigator asks:

"What procedure should be followed for an OOS result?"

The Knowledge Center searches available documents and returns relevant sections from the applicable OOS SOP, with source references for the user to review.

## 4.69 Expected Output

Search results, document excerpts, source citations, and evidence-supported answers where the AI feature is enabled.

---

# Tab 13: Part 11 Approvals

## 4.70 Purpose

This tab manages configured review and electronic-signature workflows for quality records.

It provides a way to record who reviewed a record, what decision was made, and the reason for the decision.

An electronic-signature interface alone does not establish full compliance with FDA 21 CFR Part 11.

## 4.71 Records That May Require Approval

Depending on the configured workflow:
- Quality events.
- Investigation reports.
- Root Cause Analysis records.
- CAPA plans and closure.
- Change-control requests.
- Extension requests.
- Final quality decisions.

## 4.72 Information to Collect

- Approval ID.
- Related record ID.
- Record type.
- Submitter.
- Assigned reviewer.
- Reviewer role.
- Approval stage.
- Decision.
- Reason for signing.
- Signature timestamp.
- Authentication result.
- Comments.
- Record version or relevant content reference.
- Approval history.

## 4.73 Functional Workflow

1. A user submits a record for review.
2. The system checks whether required fields and attachments are present.
3. The record is routed to an authorized reviewer.
4. The reviewer examines the record and evidence.
5. The reviewer approves, rejects, or requests changes according to the configured workflow.
6. The system records the decision and required signature information.
7. If rejected or returned, the record goes back for correction.
8. The system retains the review history.
9. The related record progresses only when the required approval conditions are satisfied.

## 4.74 Evaluation Requirements

The system should:
- Verify user identity.
- Enforce role-based authorization.
- Require the appropriate reason or meaning of signature.
- Record signature date and time.
- Protect approved records against unauthorized alteration.
- Preserve relevant audit history.
- Prevent unauthorized users from approving records.
- Support appropriate re-review when an approved record is changed.

Full Part 11 compliance requires assessment of the entire system, including procedures, validation, access controls, audit trails, signature controls, and record retention.

## 4.75 Expected Output

An approval record with reviewer identity, decision, timestamp, reason, and associated record history.

---

# 5. Complete Quality Event Workflow

This section explains how the tabs connect to manage a quality problem.

## Step 1: Identify and Register the Problem

A laboratory result falls outside the approved specification.

The QC user records the problem in the Quality Event Register.

Output:
- Unique event ID.
- Initial event classification.
- Product and batch details.
- Supporting laboratory report.

## Step 2: Assess and Investigate

The QA or investigation team determines whether a deviation occurred and opens the required investigation.

Tabs used:
- Deviations Management, when applicable.
- Investigations & OOS.

Output:
- Investigation scope.
- Evidence reviewed.
- Findings and impact assessment.

## Step 3: Determine the Root Cause

The investigation findings are analyzed using RCA methods.

Tab used:
- Root Cause Analysis.

Output:
- Confirmed cause or documented unresolved conclusion.
- Supporting evidence.
- Identified contributing factors.

## Step 4: Define Corrective and Preventive Actions

The team creates an action plan addressing the cause.

Tab used:
- CAPA Management.

Output:
- Action list.
- Responsible owners.
- Due dates.
- Completion and effectiveness criteria.

## Step 5: Manage Required Changes

If a controlled change is needed, the team creates a change-control request.

Tab used:
- Change Control.

Output:
- Change assessment.
- Required approvals.
- Implementation and verification records.

## Step 6: Use Quality Knowledge and Data

During the process, the team may use:
- QbD & ICH Guidelines to assess quality factors and relevant guidance.
- Trending & Analytics to check for recurrence.
- Variant Analysis to compare documents with the specification.
- Knowledge Center to retrieve relevant SOPs and historical evidence.

These activities may occur at different points and may be repeated as new evidence becomes available.

## Step 7: Monitor Deadlines

The system tracks investigation and action deadlines.

Tab used:
- SLA & Due Date Extensions.

Output:
- Due-date status.
- Overdue alerts.
- Approved or rejected extension requests.

## Step 8: Review and Approve

Authorized personnel review the investigation, actions, evidence, and relevant quality decisions.

Tab used:
- Part 11 Approvals.

Output:
- Review decision.
- Required signature record.
- Approval history.

## Step 9: Monitor Overall Status

The Executive QMS Dashboard shows the current status of events, investigations, actions, deadlines, and trends throughout the process.

The quality event should only be closed when the required investigation, actions, reviews, and other closure criteria have been satisfied.

A CAPA may remain open after an event's immediate investigation has concluded if effectiveness verification is still required under the applicable procedure.

---

# 6. Core Data Relationships

The system should maintain links between related records instead of treating every tab as an isolated application.

Conceptually, the relationships may be:

- A Quality Event can have one or more related Deviations.
- A Quality Event can have one or more Investigations.
- An Investigation can have an RCA record and supporting evidence.
- An RCA can lead to one or more CAPAs.
- A CAPA may require one or more Change Control records.
- Investigations and CAPAs may have due dates and extension requests.
- Variant Analysis sessions can reference specifications, input documents, and findings.
- Quality events may reference relevant Variant Analysis results.
- Knowledge documents can provide evidence for investigations.
- Approval records can be linked to the records being reviewed.
- The Dashboard aggregates information from these records.

These are conceptual relationships. The actual database relationships, cardinalities, and constraints must be verified against the implementation's models and migrations.

---

# 7. Common Functional Requirements

The following requirements apply across the QMS module.

## 7.1 Unique Identification

Every major record should have a unique identifier, such as:
- Event ID.
- Deviation ID.
- Investigation ID.
- RCA ID.
- CAPA ID.
- Change Control ID.
- Analysis ID.
- Approval ID.

Identifiers should remain traceable throughout the record lifecycle.

## 7.2 Status Management

Each module should define permitted statuses and transitions.

Illustrative statuses include:
- Draft.
- Open.
- Under Review.
- In Progress.
- Pending Approval.
- Returned for Correction.
- Approved.
- Rejected.
- Closed.

Not every status applies to every record. Actual status names and transitions should follow the configured workflow.

## 7.3 Data Validation

The system should validate:
- Mandatory fields.
- Data types.
- Date ranges.
- Valid numeric limits.
- Required supporting documents.
- Correct record references.
- Permitted status transitions.
- Required approval steps.

Validation errors should clearly tell the user what needs correction.

## 7.4 Document Management

The system should:
- Preserve uploaded originals.
- Record document metadata.
- Validate permitted file types.
- Record processing failures.
- Associate documents with relevant records.
- Support version tracking where required.
- Restrict access according to permissions.
- Preserve source references for extracted findings.

## 7.5 Search and Filtering

Authorized users should be able to search and filter relevant records using available fields, including:
- Record ID.
- Product.
- Batch.
- Event type.
- Owner.
- Date range.
- Status.
- Department or site.
- Related CAPA or investigation.

## 7.6 Notifications

Where configured, the system should notify relevant users about:
- New assignments.
- Pending reviews.
- Approaching due dates.
- Overdue actions.
- Extension decisions.
- Returned records.
- Required effectiveness checks.

Notifications must not replace the official record of an approval or quality decision.

## 7.7 Reporting and Export

The system should support authorized reports for:
- Quality event registers.
- Investigation status.
- CAPA tracking.
- Overdue activities.
- Trend analysis.
- Variant Analysis findings.
- Approval history.

Exports must follow access permissions and should retain appropriate record identifiers and reporting context.

---

# 8. Security, Audit Trails, and Regulatory Considerations

## 8.1 Authentication and Authorization

The system must:
- Require valid authentication.
- Verify tokens and user identity.
- Enforce role-based access.
- Return an authentication error for unauthenticated requests.
- Prevent unauthorized users from accessing or changing records.
- Prevent users from approving records outside their authority.

Invalid or missing authentication credentials must never result in automatic administrator access.

## 8.2 Audit Trail

For relevant regulated records, the system should record:
- Who performed an action.
- What action was performed.
- Which record was affected.
- When the action occurred.
- The reason for the action, where required.
- Relevant before-and-after values.
- Approval and signature history.

Audit records should be protected against unauthorized alteration or deletion. The required controls must be implemented and verified rather than assumed from the presence of an audit-log screen.

## 8.3 Electronic Signatures

Electronic-signature controls should be evaluated for:
- Identity verification.
- Signature meaning.
- Timestamp.
- Association with the signed record.
- Protection against reuse or unauthorized use.
- Reauthentication where required.
- Signature and record integrity.
- Required retention and retrieval.

## 8.4 Data Integrity

The system should preserve:
- Original test results.
- Source documents.
- Changes to records.
- Relevant review decisions.
- Evidence supporting conclusions.
- Traceability between related records.

A result should not be silently overwritten merely to make it appear compliant.

## 8.5 Regulatory Scope

The QMS should support applicable pharmaceutical quality procedures and regulatory expectations.

However, using a QMS module does not automatically establish compliance with FDA 21 CFR Part 11, GMP, or any other regulation. Compliance requires appropriate system controls, validation, documented procedures, training, governance, and assessment for the intended use.

---

# 9. Non-Functional Requirements

## 9.1 Performance

- Common screens should load within defined performance targets.
- Search should return results within acceptable response times.
- Document processing should handle supported file sizes reliably.
- Long-running analysis should provide clear progress and error states.

## 9.2 Reliability

- Failed uploads must not create misleading completed records.
- Partial processing must be reported.
- Database errors must not silently lose data.
- Critical operations should provide appropriate error messages.
- Approved records must remain retrievable.

## 9.3 Scalability

The system should be designed to support increasing numbers of:
- Users.
- Quality events.
- Documents.
- Investigations.
- CAPA actions.
- Historical analytical records.

## 9.4 Usability

- Forms should use clear labels.
- Required fields should be indicated.
- Technical error messages should be understandable.
- Users should be able to navigate from an event to its related investigation, RCA, CAPA, and approvals.
- The interface should distinguish missing information from failed quality results.

## 9.5 Maintainability

- Business rules should be clearly defined.
- Calculations should be testable.
- Module responsibilities should be separated.
- APIs should return consistent results.
- Tests should cover important workflows and edge cases.

---

# 10. AI and Deterministic Evaluation Requirements

The platform may use AI to assist with document retrieval, summaries, and explanations. It should not rely on generated text alone for critical quality calculations or decisions.

## 10.1 Deterministic Functions

These operations should use explicit, testable business logic:
- Numeric range comparisons.
- NMT, NLT, and EQUAL checks.
- Due-date calculations.
- Status transitions.
- Required-field validation.
- Role authorization.
- Record counts and dashboard calculations.
- Approval workflow enforcement.

## 10.2 AI-Assisted Functions

AI may help with:
- Extracting relevant information from documents.
- Retrieving relevant SOP sections.
- Summarizing investigation evidence.
- Suggesting possible root causes for human evaluation.
- Drafting explanations.
- Identifying possible similarities across historical events.

AI suggestions should be traceable to available evidence and clearly distinguished from confirmed findings.

## 10.3 Human Review

The system should not independently make regulated quality decisions solely from an AI-generated response.

Authorized users remain responsible for decisions such as:
- Whether an investigation conclusion is acceptable.
- Whether a root cause is sufficiently supported.
- Whether CAPA actions are adequate.
- Whether a change may be implemented.
- Whether a batch may be released or rejected.

---

# 11. Acceptance Criteria

The QMS module should be tested against practical workflows.

## 11.1 Quality Event

- A user can create a valid quality event.
- The system generates a unique ID.
- Required fields are validated.
- Supporting documents can be linked.
- The event can be searched and retrieved.
- Unauthorized users cannot perform restricted actions.

## 11.2 Investigation and RCA

- An investigation can be linked to an event.
- Original test results are retained.
- Findings and evidence can be documented.
- RCA methods can be completed where implemented.
- Unsupported conclusions are not automatically marked as confirmed.

## 11.3 CAPA and Change Control

- CAPAs can be linked to the appropriate event or RCA.
- Actions have owners and target dates.
- Completion evidence can be recorded.
- Effectiveness verification can be tracked.
- Changes follow the configured review and approval workflow.

## 11.4 Variant Analysis

- Supported documents can be uploaded.
- The correct specification can be selected.
- Extracted values can be reviewed.
- Valid ranges and boundary conditions are evaluated correctly.
- Missing or conflicting information is identified.
- Results contain traceable document references.
- Invalid files and extraction failures are handled clearly.

## 11.5 Knowledge Center

- Authorized documents can be searched.
- Search results identify their source documents.
- Relevant citations can be opened or verified.
- Insufficient evidence is handled appropriately.
- Document permissions are respected.

## 11.6 SLA and Approvals

- Overdue activities are identified correctly.
- Extension requests preserve their reasons and history.
- Unauthorized users cannot approve restricted records.
- Approval decisions are linked to the correct records.
- Required signature and audit controls are tested.

## 11.7 Dashboard

- Metrics match the underlying records.
- Filters return consistent results.
- Pending and overdue activities are calculated correctly.
- Historical charts use defined date ranges and calculation rules.

---

# 12. Implementation Verification Checklist

This document defines the target functional requirements. It does not prove that every requirement is already implemented.

Before declaring the module production-ready, verify the following against the actual source code, database models, APIs, and UI.

1. Confirm the exact fields available in each tab.
2. Confirm which forms support create, update, submit, review, and close operations.
3. Verify which status transitions are implemented.
4. Verify the actual database relationships and constraints.
5. Verify that every displayed dashboard metric is calculated correctly.
6. Confirm supported document formats and file-size limits.
7. Test Variant Analysis boundary rules, units, missing values, and conflicts.
8. Confirm the Knowledge Center's actual document parsers and retrieval process.
9. Test authentication and authorization for every protected endpoint.
10. Verify audit-trail integrity and electronic-signature controls.
11. Confirm whether approval workflows are enforced by the backend or only displayed in the UI.
12. Verify that demonstration data is separated from production data.
13. Confirm whether startup scripts automatically create or seed records.
14. Test error handling for failed uploads, missing data, and incomplete analyses.
15. Verify that exports include the correct records and respect access permissions.
16. Run end-to-end tests across event registration, investigation, RCA, CAPA, review, and closure.
17. Document any missing features as implementation gaps rather than describing them as completed functionality.

---

# 13. Final Summary

The PharmaAI QMS module should provide a connected quality-management process:

**Identify a quality issue → Register the event → Investigate the problem → Determine the root cause → Define corrective and preventive actions → Control necessary changes → Monitor deadlines and trends → Review supporting evidence → Obtain authorized approval → Track the final status.**

The 13 tabs serve different purposes within this process:

- The **Dashboard** provides an overall view.
- The **Event Register** records problems.
- **Deviations and Investigations** establish what happened.
- **Root Cause Analysis** determines why it happened.
- **CAPA** manages correction and prevention.
- **Change Control** governs planned changes.
- **QbD & ICH** supports scientific quality understanding.
- **Trending** identifies recurring patterns.
- **SLA** manages deadlines.
- **Variant Analysis** compares documents against specifications.
- **Knowledge Center** retrieves relevant evidence.
- **Part 11 Approvals** records configured reviews and approvals.

Together, these functions support a traceable, evidence-based pharmaceutical quality process. The final quality decision remains subject to the company's approved procedures and authorized personnel.