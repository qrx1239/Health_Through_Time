# Health Through Time

Health Through Time is a patient-facing SMART on FHIR app for people managing chronic conditions. It brings visits, medication orders, test results and condition milestones onto one timeline. A patient can follow what changed, open the underlying record, and bring a focused question to the next appointment.

**Eleanor’s heart failure timeline** illustrates the purpose. A hospital stay, a change in potassium, a medication hold and a pharmacist follow-up each tell part of her story. Viewing them together helps Eleanor find the documented reason for a change and check it against what she takes at home.

[Open the app](https://qrx1239.github.io/Health_Through_Time/) · [Explore sample data](https://qrx1239.github.io/Health_Through_Time/?demo=1) · [View the sequence diagram](#sequence-diagram)

## Launch instructions

| Item | Health Through Time |
| --- | --- |
| First page | [Open the timeline app](https://qrx1239.github.io/Health_Through_Time/) and select **Sign in**. |
| Patient selection | The [launch page](https://qrx1239.github.io/Health_Through_Time/launch.html) lets you choose a synthetic patient for the SMART Health IT R4 sandbox. |
| Launch mode | Patient standalone. The launch page supplies the settings and passes the selected patient to the sandbox. |
| Sample preview | The [sample timeline](https://qrx1239.github.io/Health_Through_Time/?demo=1) opens with built-in data and skips SMART authorization. |

1. Select a synthetic patient and complete the sandbox authorization flow.
2. Open a condition and select a flag, medication bar or lab point to read its details. The timeline opens to the last five years. Select **All time** for earlier records.
3. Select **For my next visit** on the timeline to add a question and choose records to discuss. Sharing is optional.

## Requirement 1 — Purpose and patient workflow

| When a patient asks… | What they can do in Health Through Time |
| --- | --- |
| **“What&nbsp;has&nbsp;happened<br>since&nbsp;my&nbsp;diagnosis?”** | Open a condition’s timeline to explore medication orders, test results and key events such as an emergency visit. Use **Read my story** for a written account, then open a connected record to inspect the details behind it. |
| **“Which&nbsp;results&nbsp;do<br>I&nbsp;want&nbsp;to&nbsp;follow?”** | Use **Choose what to show** to find a lab, vital sign, procedure or study. For example, bring blood pressure readings into the hypertension timeline and examine them alongside prescription dates. Results with different units or reference ranges stay separate so the comparison is meaningful. |
| **“Can&nbsp;I&nbsp;focus&nbsp;on&nbsp;what<br>matters&nbsp;for&nbsp;this&nbsp;visit?”** | Choose the conditions to display, adjust the time window and hide rows that distract from the question. Save a named view in the current browser to return to that selection for the same patient. |
| **“Does&nbsp;my&nbsp;medication&nbsp;list<br>reflect&nbsp;what&nbsp;I&nbsp;take?”** | Review each medicine, mark whether you take it or are unsure, and enter the amount and frequency. Add a missing medicine by searching for its name and strength, or enter it manually. Patient-reported details stay in the session and the original prescription remains available for comparison. |
| **“Why&nbsp;is&nbsp;this&nbsp;medicine<br>on&nbsp;this&nbsp;condition’s&nbsp;timeline?”** | Inspect the connection. The app distinguishes a reason documented in the source record from a **Possible match · review** suggestion. Patients can remove a suggested placement from their view while keeping the prescription in their medication list. |
| **“What&nbsp;details&nbsp;do&nbsp;I&nbsp;remember<br>that&nbsp;the&nbsp;chart&nbsp;misses?”** | Use **Add to your health history** to capture a detail or note in your own words. Review allergies or intolerances and revisit the review history to see what was recorded during the session. |
| **“What&nbsp;does&nbsp;the&nbsp;next&nbsp;clinician<br>need&nbsp;to&nbsp;know?”** | Use **Share my health information** to select and preview a summary. In the synthetic-patient demo, create a SMART Health Link and let the recipient scan its QR code. This is the **Kill the Clipboard** workflow described below. |

## Requirement 2 — FHIR data retrieval and use

After SMART sign-in, the timeline reads the selected patient’s record from the FHIR R4 server. In the paths below, `{id}` is the patient ID from the authorized session. The client requests 100 results per page, follows subsequent pages and checks that each clinical record belongs to that patient.

### `Patient`

<code>GET Patient/{id}</code>

**Used for** — Patient identity and timeline header.

### `Condition`

<code>GET Condition</code><wbr><code>?patient={id}</code><wbr><code>&amp;_count=100</code>

**Used for** — Diagnoses and condition milestones.

### `MedicationRequest`

<code>GET MedicationRequest</code><wbr><code>?patient={id}</code><wbr><code>&amp;_count=100</code><wbr><code>&amp;_include=MedicationRequest:<wbr>medication</code>

**Used for** — Prescription orders, directions and dates.

### `MedicationDispense`

<code>GET MedicationDispense</code><wbr><code>?patient={id}</code><wbr><code>&amp;_count=100</code><wbr><code>&amp;_include=MedicationDispense:<wbr>medication</code>

**Used for** — Recorded dispensing events.

### `MedicationAdministration`

<code>GET MedicationAdministration</code><wbr><code>?patient={id}</code><wbr><code>&amp;_count=100</code><wbr><code>&amp;_include=MedicationAdministration:<wbr>medication</code>

**Used for** — Recorded medication administrations.

### `AllergyIntolerance`

<code>GET AllergyIntolerance</code><wbr><code>?patient={id}</code><wbr><code>&amp;_count=100</code>

**Used for** — Allergies and reported reactions.

### `Observation`

<code>GET Observation</code><wbr><code>?patient={id}</code><wbr><code>&amp;_count=100</code>

**Used for** — Lab trends, blood pressure and other measurements.

### `Encounter`

<code>GET Encounter</code><wbr><code>?patient={id}</code><wbr><code>&amp;_count=100</code>

**Used for** — Hospital stays, urgent care and office visits.

### `Immunization`

<code>GET Immunization</code><wbr><code>?patient={id}</code><wbr><code>&amp;_count=100</code>

**Used for** — Vaccination history.

### `Procedure`

<code>GET Procedure</code><wbr><code>?patient={id}</code><wbr><code>&amp;_count=100</code>

**Used for** — Tests and procedures recorded as performed.

### `DiagnosticReport`

<code>GET DiagnosticReport</code><wbr><code>?patient={id}</code><wbr><code>&amp;_count=100</code>

**Used for** — Report findings and conclusions.

The three medication searches use `_include` to retrieve referenced `Medication` resources alongside orders, dispensing records or administrations. These supply medication details when the clinical record refers to the medicine by ID.

If a medication search with `_include` fails, the app retries without it. **Record availability** identifies resource types that could not be retrieved. [Data-loading code](assets/start.js) · [FHIR mapping](assets/fhir-data.js)

## Requirement 3 — SMART workflow and settings

| Component | Implementation |
| --- | --- |
| Launch and library | `launch.html` uses `fhirclient` 3.0.1 and sandbox launch type `3` for patient standalone access. |
| FHIR server (`iss`) | The launch page constructs `https://launch.smarthealthit.org/v/r4/sim/{encoded-options}/fhir` with the selected patient in the launch options. |
| Client ID | `my_web_app` identifies the public browser client. |
| Requested scopes | `launch/patient` requests patient context. `openid fhirUser` requests identity information. Each clinical resource listed above has a corresponding `patient/{resource}.read` scope. |
| Redirect | `FHIR.oauth2.authorize()` starts authorization with `index.html` as the redirect URI. |
| Authorized session | On return, `FHIR.oauth2.ready()` completes the code exchange. The app verifies the patient ID before loading records with the authorized client. |

[Launch configuration](launch.html) · [Session initialization](assets/start.js)

## Requirement 4 — Accurate and understandable information

| What the timeline shows | How to interpret it |
| --- | --- |
| A prescription beside a lab result | The dates show the sequence. Open the care team’s note for a documented explanation of why treatment changed. |
| A medicine under a condition | The app identifies documented links and labels suggested associations for review. Patients can compare a prescription with how they actually take it. |
| A change in heart failure symptoms | A milestone can show **Improved**, **Worse** or **No change**, followed by an activity-based explanation and the recorded NYHA classes. The original care team note appears in its own section. |
| A test result | Results retain their units and reference context. Selecting a point opens details. A matching test mentioned in a condition note can link back to its trend. |

## Requirement 5 — Responsible handling of information

The classroom demonstration uses synthetic records and requests read access. Patient-entered information stays distinct from the clinician’s original entry.

| Patient action | Where the information goes |
| --- | --- |
| Review how a medicine is taken | Medication review edits stay in the current session. |
| Select **Save for my visit** | The concern goes into the patient’s visit draft. Saving a concern does not send a message to the care team. |
| Reopen **For my next visit** | Questions, saved concerns and discussion selections are stored per patient in the same browser on the same device. **Clear visit draft** removes that draft after confirmation. |
| Create a demo health link | A supported sandbox record must be explicitly marked synthetic. Anyone with the resulting link can read the shared snapshot. |

## Requirement 6 — Kill the Clipboard

At intake, a patient may be asked to reconstruct years of medication changes from memory. Eleanor can prepare for a pharmacist visit by saving her question about a held medicine and selecting the potassium reading and follow-up visit she wants to discuss.

1. **Prepare.** Open **For my next visit** from the timeline. Enter questions, choose records and return to the draft before the appointment.
2. **Preview.** Open **Share my health information**. Review the visit questions, selected records and additional categories in **Summary preview**.
3. **Share.** For an eligible synthetic record, the browser builds a FHIR document, encrypts the selection locally and uploads the encrypted copy to the demo service. The recipient opens the viewer link or scans the QR code. Later edits to the draft require a new link.

The [original classroom summary](summary.html) demonstrates a smaller workflow using patient identity and matching observations. [Health link implementation](assets/health-link.js)

## Sequence diagram

Follow the arrows from sign-in to the patient’s timeline. **For my next visit** saves questions and selected records in the same browser so the patient can return before the appointment. **Share my health information** opens a separate preview where the patient chooses what to include before creating a demo health link.

![Sequence diagram showing sign-in, record retrieval, a locally saved visit draft, and patient-selected sharing by health link](health-through-time-sequence.svg)

## Repository guide

| File | Responsibility |
| --- | --- |
| [launch.html](launch.html) | Selects the synthetic patient and starts SMART authorization |
| [index.html](index.html) and [start.js](assets/start.js) | Open the app, restore the session and load records |
| [fhir-data.js](assets/fhir-data.js) | Maps FHIR resources into condition histories and timeline entries |
| [app.js](assets/app.js) and [app-template.json](assets/app-template.json) | Build the patient views, visit draft and sharing preview |
| [app.css](assets/app.css) | Defines timeline, panel and responsive layout styles |
| [health-link.js](assets/health-link.js) | Builds and encrypts the selected synthetic summary |
