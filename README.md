# Health Through Time

Health Through Time helps patients answer a question that a list of lab results or prescriptions leaves open: **“What changed in my health around that time?”** A patient with high blood pressure, for example, can open that condition’s timeline, bring up past readings, find the date a prescription was ordered, and record how they actually take it. Those details give the patient and clinician a specific place to start their conversation.

This patient-facing SMART on FHIR classroom app uses synthetic records. Its timeline, medication review and sharing tools support the same task from start to finish: understand the record, add the patient’s perspective, and bring the relevant details to a visit.

## Launch instructions

1. Open [Health Through Time](https://qrx1239.github.io/Smart_FHIR_App/) and select **Sign in**.
2. Choose a test patient in the SMART Health IT sandbox and approve the requested access. The app opens the timeline for that patient.
3. Select a condition to explore its history. The initial view covers five years. Choose **All time** to include older records.

For a walkthrough without sandbox sign-in, open the [sample preview](https://qrx1239.github.io/Smart_FHIR_App/?demo=1).

## 1. What patients can do

| When a patient asks… | What they can do in Health Through Time |
| --- | --- |
| **“What&nbsp;has&nbsp;happened<br>since&nbsp;my&nbsp;diagnosis?”** | Open a condition’s timeline to explore medication orders, test results and key events such as an emergency visit. Use **Read my story** for a written account, then open a connected record to inspect the details behind it. |
| **“Which&nbsp;results&nbsp;do<br>I&nbsp;want&nbsp;to&nbsp;follow?”** | Use **Choose tests and measurements** to find a lab, vital sign, procedure or study. For example, bring blood pressure readings into the hypertension timeline and examine them alongside prescription dates. Results with different units or reference ranges stay separate so the comparison is meaningful. |
| **“Can&nbsp;I&nbsp;focus&nbsp;on&nbsp;what<br>matters&nbsp;for&nbsp;this&nbsp;visit?”** | Choose the conditions to display, adjust the time window and hide rows that distract from the question. Save a named view in the current browser to return to that selection for the same patient. |
| **“Does&nbsp;my&nbsp;medication&nbsp;list<br>reflect&nbsp;what&nbsp;I&nbsp;take?”** | Review each medicine, mark whether you take it or are unsure, and enter the amount and frequency. Add a missing medicine by searching for its name and strength, or enter it manually. Patient-reported details stay in the session and the original prescription remains available for comparison. |
| **“Why&nbsp;is&nbsp;this&nbsp;medicine<br>on&nbsp;this&nbsp;condition’s&nbsp;timeline?”** | Inspect the connection. The app distinguishes a reason documented in the source record from a **Possible match · review** suggestion. Patients can remove a suggested placement from their view while keeping the prescription in their medication list. |
| **“What&nbsp;details&nbsp;do&nbsp;I&nbsp;remember<br>that&nbsp;the&nbsp;chart&nbsp;misses?”** | Use **Add to your health history** to capture a detail or note in your own words. Review allergies or intolerances and revisit the review history to see what was recorded during the session. |
| **“What&nbsp;does&nbsp;the&nbsp;next&nbsp;clinician<br>need&nbsp;to&nbsp;know?”** | Use **Choose what to share** to select and preview a summary. In the synthetic-patient demo, create a SMART Health Link and let the recipient scan its QR code. This is the **Kill the Clipboard** workflow described below. |

## 2. How the app uses FHIR records

FHIR is a standard for exchanging health information. It organizes records into types called *resources*. The app uses FHIR Release 4 (R4) and requests resources for the patient selected at sign-in.

| FHIR resource | How it contributes to the patient view |
| --- | --- |
| Patient | Identifies the patient whose record is open. |
| Condition | Supplies diagnoses for condition histories. |
| MedicationRequest | Supplies prescription orders and their recorded dates. |
| Observation | Supplies individual measurements, such as blood pressure or a lab value. |
| Encounter | Places hospital and emergency visits on the timeline. |
| DiagnosticReport and Procedure | Provide reports and details about tests or procedures. |
| AllergyIntolerance and Immunization | Provide recorded allergies, reactions and vaccinations. |

## 3. SMART authorization

The patient starts the app directly in a browser. SMART on FHIR handles authorization so the app can request read access to the selected record. After approval, the sandbox returns an authorization code. The app exchanges that code for a temporary access token and uses the patient identifier returned with it to request the correct record.

## 4. Interpreting the timeline

A medication marker represents an **order date**. The patient's review supplies information about actual use. For lab results, the app uses the reference range supplied with the record when one is available. **Record availability** shows what loaded and identifies requests that failed, so readers can distinguish a missing result from a section the app could not retrieve.

## 5. Responsible handling of patient information

Medication confirmations and edits stay in the current session. The source electronic health record retains the clinician's original entry. Sharing is a separate patient action. The timeline's health-link feature requires a record explicitly marked as synthetic before it will upload a summary to the classroom demo service.

## 6. Kill the Clipboard

At intake, a patient may be asked to write down medications and long-term conditions that already appear in their record. **Kill the Clipboard** gives the patient a way to review that information and share a dated snapshot for the intake conversation.

In the timeline's sharing dialog, review the available sections and select what to include. When you create a **SMART Health Link**, the browser packages the selection as a FHIR summary, encrypts it locally and uploads the encrypted copy to the demo service. The app then displays a viewer link and QR code. A recipient can open the link to review the snapshot with the patient. The link carries the information needed to decrypt the summary, so anyone who receives it can read the shared contents.

The [original classroom summary](https://github.com/qrx1239/Smart_FHIR_App/blob/main/summary.html) also demonstrates a narrower sharing workflow using patient identity and matching observations.

## Behind the scenes

Read the sequence from top to bottom. Each column identifies a participant. Solid arrows show requests or actions, and dashed arrows show what comes back.

![Sequence diagram of patient sign-in, record retrieval and health link sharing](health-through-time-sequence.svg)
