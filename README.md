# Health Through Time™

*Understand your past. Connect the dots. Shape your future.*

**Health Through Time™**, created by Christina Corona, PharmD, is a patient-facing SMART on FHIR app that helps patients understand how their health has changed over time and make informed decisions with their care team.

Health information is often scattered across clinics, hospitals, pharmacies, and patient portals. Health Through Time brings visits, medications, test results, and changes in each condition together on one timeline. Patients can see what changed, when it changed, and how those events may relate.

Patients can spot patterns, flag differences in their records, save questions for their next appointment, and share a health summary with their care team.

**The goal is to help patients understand their health history, ask better questions, and take an active role in shaping their future.**

[Open the app](https://qrx1239.github.io/Health_Through_Time/) · [View the sequence diagram](#sequence-diagram)

![Health Through Time for a fictional patient: the heart failure timeline with visits, milestones, medication dose changes, lab trends, and test reports; places to add questions, medications, and missing items; the Custom dates and What changed buttons; the Emergency wallet card button; the medication list in the side panel; and the share screen's QR code, 30-minute countdown, and 6-digit passcode in the corner](docs/timeline-screenshot.png)
*Fictional teaching patient on the SMART Health IT sandbox. The QR code and passcode are from the share screen. That link was stopped and no longer opens.*

**Explore the app** · [Launch instructions](#launch-instructions) · [IPS examples](#international-patient-summary-ips-examples) · [Testing](#how-it-was-tested) · [Future improvements](#future-improvements)

**Class requirements** · [1. Features](#requirement-1--working-app-and-clear-purpose) · [2. FHIR data](#requirement-2--fhir-data-retrieval-and-use) · [3. Sign-in](#requirement-3--smart-workflow-and-settings) · [4. Reading records](#requirement-4--accurate-and-understandable-information) · [5. Privacy](#requirement-5--responsible-development) · [6. Sharing](#requirement-6--kill-the-clipboard)

<img src="docs/guide/bars/rx.svg" width="100%" height="10" alt="">

## Highlights

<table>
<tr>
<td width="33%" valign="top"><img src="docs/guide/highlight-condition.png" width="100%" alt="Heart failure timeline showing visits, condition milestones, and medication dose changes."><br><strong>Follow a condition</strong><p>Select <b>What changed</b> to compare visits, medicines, and results for the dates you choose. Open <b>Read my story</b> for a plain-language account.</p></td>
<td width="33%" valign="top"><img src="docs/guide/highlight-medicines.png" width="100%" alt="Atorvastatin card showing Medication records differ: active at one clinic and stopped at Riverbend Clinic."><br><strong>Check medicines</strong><p>Compare prescriptions with what you take at home. Review conflicting orders, possible duplicates, and shared ingredients. Print an <b>Emergency wallet card</b> with your answers.</p></td>
<td width="34%" valign="top"><img src="docs/guide/highlight-visit.png" width="100%" alt="&quot;Sharing active&quot; screen with a QR code, a 30-minute countdown, a 6-digit passcode to say out loud, a Stop sharing button, and buttons to enlarge the QR code, open the shared summary, copy the link, or print the summary."><br><strong>Prepare for a visit</strong><p>Save a question beside the record that prompted it. Share a dated International Patient Summary (IPS) by QR code, link, or printout. Every link is protected by a 6-digit passcode.</p></td>
</tr>
</table>

**Designed by a pharmacist** with more than 15 years in retail, hospital, infusion, and specialty pharmacy.

<details>
<summary><img src="docs/guide/bars/rx-details.svg" height="22" alt=""> <strong>How the app handles medication conflicts, missing records, privacy, and accessibility</strong></summary>

- **Medication review.** Opsynvi and macitentan appear together because they share an ingredient. Patients can choose either medicine, both, neither, or **Not sure**. Clinicians can see answers alongside prescriptions in a shared summary.
- **Missing records.** The app distinguishes an explicit finding of “none” from an empty search or a failed request.
- **Different circumstances.** Infant ages appear in days, weeks, or months. For deceased patients, the app displays medication history without asking about current use.
- **Privacy.** The app has read-only chart access. Patients choose what to share. Visit drafts stay private unless selected. Questions added while sharing start checked. The app signs out after 15 minutes of inactivity.
- **Accessibility.** The app supports keyboards and screen readers, respects reduced motion, and adjusts for phones and 200% zoom.

</details>

<img src="docs/guide/bars/rule.svg" width="100%" height="2" alt="">

<img src="docs/guide/bars/rx.svg" width="100%" height="10" alt="">

## Launch instructions

No setup is required. The demo uses the SMART Health IT R4 sandbox in **patient standalone launch** mode. Use only fictional information, including in questions and notes.

[Open the app](https://qrx1239.github.io/Health_Through_Time/) and select **Sign in to see your timeline**. [Choose a teaching patient](https://qrx1239.github.io/Health_Through_Time/launch.html). All three support QR sharing.

![Choose a fictional patient. Maya Reyes shows five rheumatoid arthritis treatments and changes in inflammation tests since 2022. Victor Salinas shows colon cancer recurrence, spread, and chemotherapy dose changes. Start with Eleanor Smith to compare conflicting medication records from two clinics, answer as Eleanor, and share her summary.](docs/guide/teaching-patients-simple.png)

1. **Approve access.** Sign-in starts automatically once the patient is ready. Approve access if prompted.
2. **Explore the timeline.** Select a condition, then open a visit, medication bar, or test result. Start with **Last 5 years** or choose **Custom dates**. Select **What changed** beside **Custom dates** to see highlights. The sidebar updates whenever you change the dates.
3. **Prepare for a visit.** Open **Questions for my next visit**, add a question, and select a related record. **Save note** keeps the draft in this tab without sending it.

**Quick tour of the medication features (about 3 minutes)**

1. **See a conflict.** Connect Riverbend Clinic (steps below). Under **Your health information**, choose **Medications**. Atorvastatin shows **Medication records differ**.
2. **Answer as the patient.** Select atorvastatin and choose **No, not taking**, then select **Save**. Open **Emergency wallet card** to check that atorvastatin is left off the card. The original order stays in the chart. Close the preview.
3. **Share it.** Select **Share my health information**. Under **Riverbend Clinic (sample)**, add **Medications** and **Reported medication use**. Check your selections, continue to **Share**, leave **30 minutes** selected, and select **Create my link**. The countdown starts beside the QR code. Choose **Open shared summary** and enter the six-digit passcode. Atorvastatin appears under **Patient may have stopped**, and the two metformin orders appear together under **Possible duplicates**.

<details>
<summary><img src="docs/guide/bars/rx-details.svg" height="22" alt=""> <strong>How to connect Eleanor’s second clinic</strong></summary>

Select **See where my records come from** → **Add Riverbend Clinic (sample)** → **Connect Riverbend Clinic**. Under **Your health information**, choose **Medications** and open atorvastatin to compare the two clinics’ records.

</details>

<img src="docs/guide/bars/rule.svg" width="100%" height="2" alt="">

<details>
<summary><img src="docs/guide/bars/rx-details.svg" height="22" alt=""> <strong>Loading times, other sandbox patients, and phone controls</strong></summary>

**After the nightly reset.** The SMART Health IT sandbox clears custom patients nightly. The app automatically restores missing teaching patients, which may take about a minute. A scheduled GitHub Action helps minimize this delay.

**To use another patient**, select **Choose a different sandbox patient**. In the SMART patient browser, select a patient and submit your choice. If the popup is blocked, allow popups for this site and try again.

**During launch**, a progress card checks off each record type. Loading can take up to a minute. The header shows the patient’s name and age. For a deceased patient, it shows the date and age at death when available, or **Deceased**.

**On a phone**, rotate the screen to see more dates or choose **Continue in portrait**. Selecting an item brings its details into view.

</details>

<img src="docs/guide/bars/rule.svg" width="100%" height="2" alt="">

<img src="docs/guide/bars/r1.svg" width="100%" height="10" alt="">

## Requirement 1 — Working app and clear purpose

As described in the [original course prompt](prompts/observations-and-ui.md), the starter app allowed patients to sign in and view basic health information. I expanded that foundation into Health Through Time™, an application that helps patients understand their health history, review records from multiple sources, and prepare for conversations with their care team.

<img src="docs/guide/bars/r1-sub.svg" width="72" height="6" alt="">

### 1. Explore your health timeline

![Four timeline features, numbered like the app. 1, Choose your time frame: follow a condition's visits, medicines, and test results over time, and pick Custom dates to focus on one period, such as the months around a hospital stay, then select What changed to see highlights for those dates. 2, Build my own timeline: pick the records you want to see together, such as furosemide, potassium results, and a hospital stay, then select Save my timeline to name it and reopen it in this tab until you sign out. 3 and 4, Visits, milestones, and medicines: select a milestone or medicine to read the care team's notes when available, and remove a Suggested connection if a medicine may not belong to the condition; the prescription stays on the medication list. 5, Choose which results to show: add lab results, vital signs, procedures, or studies, such as blood pressure before and after a prescription change.](docs/guide/explore-timeline.png)

<img src="docs/guide/bars/r1-sub.svg" width="72" height="6" alt="">

### 2. Review your health information

<table>
<tr>
<td width="32%" valign="top"><a href="docs/guide/what-changed.png"><img src="docs/guide/what-changed.png" width="100%" alt="Eleanor’s What changed sidebar for Last 5 years. Health records lists NT-proBNP first, changing from 1,450 to 310 pg/mL since May 10, 2022, with a note that sample results may not be directly comparable."></a></td>
<td width="68%" valign="top">
<p><strong>What changed during those dates?</strong></p>
<p>Select <strong>What changed</strong> beside <strong>Custom dates</strong> or from the side panel menu. Try <strong>Last 5 years</strong> with Eleanor, then narrow the dates. The sidebar updates automatically. Each section shows up to two highlights. Expand the lists below them for more records.</p>
<p>Under <strong>Health records</strong>, the largest percentage changes come first, whether a result rose or fell. The app ranks results by the change from the first reading to the last. For ranked tests with more than three readings, a bold line shows both values above the three most recent results. The ranking shows the size of a change. It doesn’t tell you which result needs attention first. Check the comparison notes on sample results.</p>
</td>
</tr>
</table>

![Choose a category under Your health information to find records from your clinics. What changed follows the selected timeline dates. What I added collects your notes. Connected records shows each clinic, when its records were updated, and what couldn’t load.](docs/guide/review-health-info.png)

<details>
<summary><img src="docs/guide/bars/r1-details.svg" height="22" alt=""> <strong>Your health information · 7 record categories</strong></summary>

| Side panel selection | What patients can do |
| :--- | :--- |
| **Medications** | Compare prescription directions with the dose and schedule they follow at home. Report a difference, mark a medicine as stopped, or add a missing medicine. |
| **Allergies** | Review allergies, intolerances, and reactions. Flag a disagreement, explain what happened, or add a missing entry. |
| **Health conditions** | Review long-term diagnoses or select **Show all recorded conditions** to see the full list. |
| **Vaccinations** | Check vaccine names, dates, and available dose details, or add a missing vaccination. |
| **Lab results** | Browse results and scans, newest first. Select a test to see its history, reference range, or report when available. |
| **Procedures and devices** | Review recorded procedures and devices or add a missing entry with its date and outcome. |
| **Hospitalizations and urgent care visits** | Check dates and reasons for hospital stays, emergency visits, and urgent care visits. Add care received elsewhere. |

</details>

<img src="docs/guide/bars/rule.svg" width="100%" height="2" alt="">

<details>
<summary><img src="docs/guide/bars/r1-details.svg" height="22" alt=""> <strong>Summaries and reviews · 5 ways to revisit your records</strong></summary>

| Side panel selection | What patients can do |
| :--- | :--- |
| **Read the story** | Choose a condition from the list to open its plain-language summary. |
| **What changed** | Review health events, medication changes, and test results for the selected time frame, including custom dates. Select a highlight to find its timeline row or open the record. Expand **Fills and doses given** to see the latest recorded fill and dose for each medicine in that period. |
| **Completed reviews** | Revisit reviews completed during the session. |
| **What I added** | Look back at personal notes and additions to discuss with the care team. |
| **Connected records** | See which sources are connected, when records were last updated, and which records could be retrieved. |

</details>

<img src="docs/guide/bars/rule.svg" width="100%" height="2" alt="">

<img src="docs/guide/bars/r1-sub.svg" width="72" height="6" alt="">

### 3. Prepare for your next visit

![Read my story shows how treatment and test results changed for one condition. Save for my visit keeps a question beside its record without sending it. With any teaching patient, choose and preview what to share by QR code, link, or printout. Each link requires a six-digit passcode. Emergency wallet card prints a credit-card-size summary of allergies, conditions, and medicines, with confirmed medicines kept apart from unconfirmed orders.](docs/guide/prepare-visit.png)

<p><strong>Print an emergency wallet card</strong></p>
<p>Select <strong>Emergency wallet card</strong> next to <strong>Questions for my next visit</strong>. The preview uses only the current chart and includes dose changes you saved.</p>
<p>In this example, Eleanor confirmed she takes carvedilol and marked atorvastatin <strong>No, not taking</strong>. Carvedilol appears under <strong>Reported taking</strong>, the other orders still need confirmation, and atorvastatin stays off the card. Her original prescriptions stay in the chart.</p>
<p><a href="docs/guide/emergency-wallet-card.png"><img src="docs/guide/emergency-wallet-card.png" width="100%" alt="Eleanor’s fictional emergency wallet card. The front shows her allergy, conditions, and space for an emergency contact. The back separates carvedilol from unconfirmed orders."></a></p>
<p>Check the preview, then choose <strong>Print wallet card</strong>. Print one-sided at 100%, cut around each pair, and fold along the dashed line with the blank sides together. Write in an emergency contact and reprint after changes. Printing the card doesn’t create a sharing link.</p>

<img src="docs/guide/bars/r2.svg" width="100%" height="10" alt="">

## Requirement 2 — FHIR data retrieval and use

FHIR organizes health information into records called *resources*. The app requests 12 main resource types to build the timeline and side panel. Four of them describe different parts of a medication history.

<img src="docs/guide/bars/r2-sub.svg" width="72" height="6" alt="">

### Four places the same medicine can show up and disagree

![Eleanor's furosemide in four records, like a pharmacist's medication reconciliation. The doctor's order (MedicationRequest) says 40 mg, 1 tablet twice a day, written May 5, 2024. The pharmacy's fill history (MedicationDispense) shows the last fill on Oct 22, 2026, a 90-day supply. What the patient says (MedicationStatement): Eleanor answers 1 tablet once a day, like her old bottle. What the care team gave (MedicationAdministration): a 40 mg IV furosemide injection in the hospital on May 1, 2024. Why it matters: the order says twice a day but Eleanor says once a day, and a fill shows the pharmacy dispensed it. It doesn’t tell us how she takes it. The app brings all four together so the difference becomes a question for her next visit.](docs/guide/medication-resources.png)

![12 FHIR resources grouped by where they appear in the app. Each is a read permission requested at sign-in. Patient header: patient/Patient.read identifies the patient at the top of the timeline. Key health events: patient/Condition.read shows diagnoses and how they changed; patient/Encounter.read shows hospital stays, urgent care visits, and office visits. Side panel: patient/AllergyIntolerance.read lists allergies and reactions; patient/Immunization.read lists recorded vaccines. Medications: patient/MedicationRequest.read shows what was prescribed, with the order status, directions, and dates; patient/MedicationDispense.read shows when a pharmacy filled it, on the timeline and as the last-fill date; patient/MedicationStatement.read shows what someone reported taking, kept separate from the prescription; patient/MedicationAdministration.read shows when the care team gave a dose, such as an infusion, shared as Infusions and injections given. Health records: patient/Observation.read shows lab results, blood pressure, and other readings; patient/Procedure.read shows tests and procedures that were done; patient/DiagnosticReport.read shows findings and conclusions from reports.](docs/guide/fhir-resources.png)

<img src="docs/guide/bars/r2-sub.svg" width="72" height="6" alt="">

### How the app retrieves records

1. **Confirm the patient.** The app checks that the patient ID matches the one approved at sign-in.
2. **Collect the records.** Each search requests 100 results per page. The app follows every next-page link.
3. **Check the results.** The app checks that each record belongs to the patient and filters out draft prescriptions.

<details open>
<summary><img src="docs/guide/bars/r2-code.svg" height="22" alt=""> <strong>See all 12 FHIR requests and the medication search fallback</strong></summary>

Each search uses the authorized patient ID (`{id}`) and requests 100 results per page (`_count=100`). The app follows every next-page link.

```http
GET Patient/{id}
GET Condition?patient={id}&_count=100
GET MedicationRequest?patient={id}&_count=100&_include=MedicationRequest:medication
GET MedicationStatement?patient={id}&_count=100&_include=MedicationStatement:medication
GET MedicationDispense?patient={id}&_count=100&_include=MedicationDispense:medication
GET MedicationAdministration?patient={id}&_count=100&_include=MedicationAdministration:medication
GET AllergyIntolerance?patient={id}&_count=100
GET Observation?patient={id}&_count=100
GET Encounter?patient={id}&_count=100
GET Immunization?patient={id}&_count=100
GET Procedure?patient={id}&_count=100
GET DiagnosticReport?patient={id}&_count=100
```

The four medication searches use `_include` to retrieve linked `Medication` records in the same request. If a search fails, the app retries without `_include`.

</details>

<img src="docs/guide/bars/rule.svg" width="100%" height="2" alt="">

<details open>
<summary><img src="docs/guide/bars/r2-code.svg" height="22" alt=""> <strong>Show code · Patient ID checks, pagination, and result filtering</strong></summary>

**In the code.** The app verifies the patient ID before building each search. ([assets/start.js, lines 123–134](https://github.com/qrx1239/Health_Through_Time/blob/7ed39d79c2b1f4a0d8cbddb34c7af36cc5debd67/assets/start.js#L123-L134))

```js
const patient = await fhirRead(()=>client.patient.read({signal}));
if (!patient?.id || patient.id !== client.patient.id) throw new Error('The patient record did not match the selected patient. Please sign in again.');
// …
const query = new URLSearchParams({patient: client.patient.id, _count: '100'});
if (type === 'MedicationRequest' || type === 'MedicationStatement' || type === 'MedicationDispense' || type === 'MedicationAdministration') query.set('_include', type+':medication');
const search=()=>fhirRead(()=>client.request({url:type+'?'+query,signal},{flat:true,pageLimit:0}));
```

The result filter checks patient ownership and excludes draft prescriptions. ([assets/start.js, lines 143–144](https://github.com/qrx1239/Health_Through_Time/blob/7ed39d79c2b1f4a0d8cbddb34c7af36cc5debd67/assets/start.js#L143-L144))

```js
records[type] = result.filter(r => r.resourceType === type && HTT_FHIR.belongs(r, patient.id)
  && (type !== 'MedicationRequest' || r.status !== 'draft'));
```

</details>

<img src="docs/guide/bars/rule.svg" width="100%" height="2" alt="">

<img src="docs/guide/bars/r2-sub.svg" width="72" height="6" alt="">

### How the records connect

Linked `Medication` records identify the medicine. An order can reference a condition directly (`reasonReference`) or supply a `reasonCode` that matches one condition. Pharmacy fills and administered doses can link back to orders through `authorizingPrescription` and `request`, respectively.

The app connects vital signs to a visit when the reading identifies that visit. It displays report conclusions separately from individual readings and lines up dated events on the timeline. See [how the app processes FHIR responses](assets/fhir-data.js).

<img src="docs/guide/bars/r3.svg" width="100%" height="10" alt="">

## Requirement 3 — SMART workflow and settings

<img src="docs/guide/bars/r3-sub.svg" width="72" height="6" alt="">

### How the app connects

You start in Health Through Time™ and choose a fictional patient. SMART calls this a **patient standalone launch**. The sandbox asks for permission to read the selected patient’s records. You can approve or deny the request.

[![Sign-in demo showing patient selection, read-only approval, and the timeline for fictional patient Eleanor Smith](docs/SMART-sign-in.gif)](https://qrx1239.github.io/Health_Through_Time/docs/SMART-sign-in.mp4)

[Watch the full-size video](https://qrx1239.github.io/Health_Through_Time/docs/SMART-sign-in.mp4) · 18 seconds · Silent with captions

<img src="docs/guide/bars/r3-sub.svg" width="72" height="6" alt="">

### How the sign-in code works

#### 1. Why do you choose a patient only once?

The app includes Eleanor Smith’s patient ID in the server address. The sandbox uses that ID to skip its second patient picker.

<details open>
<summary><img src="docs/guide/bars/r3-code.svg" height="22" alt=""> <strong>Show code · Build the server address</strong></summary>

[launch.html, lines 189–197](https://github.com/qrx1239/Health_Through_Time/blob/7ed39d79c2b1f4a0d8cbddb34c7af36cc5debd67/launch.html#L189-L197) passes the selected ID to [authorize.js, lines 5–13](https://github.com/qrx1239/Health_Through_Time/blob/7ed39d79c2b1f4a0d8cbddb34c7af36cc5debd67/assets/authorize.js#L5-L13). The part in braces represents the encoded launch options.

```text
https://launch.smarthealthit.org/v/r4/sim/{encoded-launch-options}/fhir
```

The SMART library finds the sign-in and token endpoints by checking `.well-known/smart-configuration`. If discovery fails, it checks the server’s FHIR capability statement.

</details>

<img src="docs/guide/bars/rule.svg" width="100%" height="2" alt="">

#### 2. What happens when you select “Approve”?

The sandbox grants **read-only access** to the approved records, such as prescriptions, allergies, and lab results. The app cannot edit Eleanor’s chart.

<details open>
<summary><img src="docs/guide/bars/r3-code.svg" height="22" alt=""> <strong>Show code · Request read access</strong></summary>

[authorize.js, lines 15–20](https://github.com/qrx1239/Health_Through_Time/blob/7ed39d79c2b1f4a0d8cbddb34c7af36cc5debd67/assets/authorize.js#L15-L20) calls `authorize()` to start sign-in. The `scope` line is abbreviated here.

```js
return FHIR.oauth2.authorize({
  clientId: "my_web_app",
  scope: "launch/patient openid fhirUser …",
  redirectUri: "index.html",
  iss: sandboxIss
});
```

</details>

<img src="docs/guide/bars/rule.svg" width="100%" height="2" alt="">

<details open>
<summary><img src="docs/guide/bars/r3-code.svg" height="22" alt=""> <strong>See the full list of requested permissions</strong></summary>

Each permission is called a *scope*. In [authorize.js L17](https://github.com/qrx1239/Health_Through_Time/blob/7ed39d79c2b1f4a0d8cbddb34c7af36cc5debd67/assets/authorize.js#L17), `launch/patient` asks for the selected patient’s ID. The scopes `openid` and `fhirUser` ask who signed in. The remaining scopes request read access to the record types in [Requirement 2](#requirement-2--fhir-data-retrieval-and-use).

```text
patient/Patient.read
patient/AllergyIntolerance.read
patient/Condition.read
patient/MedicationRequest.read
patient/MedicationStatement.read
patient/MedicationDispense.read
patient/MedicationAdministration.read
patient/Immunization.read
patient/Observation.read
patient/Encounter.read
patient/Procedure.read
patient/DiagnosticReport.read
```

The sandbox may grant fewer permissions. **Record availability** shows whether access was denied, a request failed, or a search found no records. Other results remain visible.

</details>

<img src="docs/guide/bars/rule.svg" width="100%" height="2" alt="">

#### 3. How does the app know it has the right chart?

After approval, the sandbox sends you back to the app. The app checks that the patient ID in the returned chart matches the ID from sign-in. **If either ID is missing or they differ, the timeline stays closed.**

<details open>
<summary><img src="docs/guide/bars/r3-code.svg" height="22" alt=""> <strong>Show code · Finish sign-in and check the patient</strong></summary>

[start.js, lines 251–262](https://github.com/qrx1239/Health_Through_Time/blob/7ed39d79c2b1f4a0d8cbddb34c7af36cc5debd67/assets/start.js#L251-L262) calls `ready()` to complete sign-in. The library checks that `state` matches the original request and exchanges a short-lived authorization code for a temporary access token.

```js
try { client = await FHIR.oauth2.ready(); }
```

[start.js, lines 122–126](https://github.com/qrx1239/Health_Through_Time/blob/7ed39d79c2b1f4a0d8cbddb34c7af36cc5debd67/assets/start.js#L122-L126) uses `client.patient.read()` to check the chart. Only then does [client.request()](https://github.com/qrx1239/Health_Through_Time/blob/7ed39d79c2b1f4a0d8cbddb34c7af36cc5debd67/assets/start.js#L128-L146) retrieve the permitted records for the timeline.

</details>

<img src="docs/guide/bars/rule.svg" width="100%" height="2" alt="">

<img src="docs/guide/bars/r3-sub.svg" width="72" height="6" alt="">

### SMART settings in the code

![SMART sign-in settings. Launch type 3, standalone: starts a patient standalone launch and adds the patient ID, so there's no second patient picker (in the hotel story, Eleanor is already chosen). FHIR server, iss: sandboxIss: gives the SMART library the server address (the hotel address). Client ID, my_web_app: tells the sandbox which app is asking (the friend's name on the visitor list). Client secret, none: a browser app can't keep a password private (no password to hide). Redirect URI, index.html: brings the browser back to the app's return page after approval (the return address for the claim ticket). Client library, fhirclient 3.0.1: loads from jsDelivr, handles sign-in, and adds the access token to each FHIR request (reads the lobby sign, visits both counters, and holds the room key).](docs/guide/smart-settings.png)

**See the code:** [Launch type](https://github.com/qrx1239/Health_Through_Time/blob/7ed39d79c2b1f4a0d8cbddb34c7af36cc5debd67/assets/authorize.js#L3-L10) · [FHIR server](https://github.com/qrx1239/Health_Through_Time/blob/7ed39d79c2b1f4a0d8cbddb34c7af36cc5debd67/assets/authorize.js#L11-L13) · [Client ID](https://github.com/qrx1239/Health_Through_Time/blob/7ed39d79c2b1f4a0d8cbddb34c7af36cc5debd67/assets/authorize.js#L16) · [Client secret](https://github.com/qrx1239/Health_Through_Time/blob/7ed39d79c2b1f4a0d8cbddb34c7af36cc5debd67/assets/authorize.js#L15-L20) · [Redirect URI](https://github.com/qrx1239/Health_Through_Time/blob/7ed39d79c2b1f4a0d8cbddb34c7af36cc5debd67/assets/authorize.js#L18) · [Client library](https://github.com/qrx1239/Health_Through_Time/blob/7ed39d79c2b1f4a0d8cbddb34c7af36cc5debd67/index.html#L15)

<details>
<summary><img src="docs/guide/bars/r3-details.svg" height="22" alt=""> <strong>How the library protects the sign-in code</strong></summary>

The [SMART launch rules](https://hl7.org/fhir/smart-app-launch/app-launch.html) require the return address to match a registered address. When the server advertises `S256`, the library uses Proof Key for Code Exchange (PKCE). It sends a hash of a one-time random value at sign-in and the original value when requesting the token. Someone with only the authorization code lacks that value.

</details>

<img src="docs/guide/bars/rule.svg" width="100%" height="2" alt="">

<details open>
<summary><img src="docs/guide/bars/r3-details.svg" height="22" alt=""> <strong>Teaching patient setup, Riverbend Clinic, and record refresh</strong></summary>

**Restoring a teaching patient.** Before sign-in, [launch.html L112–148](https://github.com/qrx1239/Health_Through_Time/blob/7ed39d79c2b1f4a0d8cbddb34c7af36cc5debd67/launch.html#L112-L148) checks `GET https://r4.smarthealthit.org/Patient/{id}`. Only a missing patient (`404` or `410`) triggers a `POST` of that patient’s FHIR transaction bundle to `https://r4.smarthealthit.org`. This setup is separate from read-only chart access. Other sandbox patients skip it.

**Connecting Riverbend Clinic.** For the complex care teaching patient, the app [matches the synthetic ID, official name, and birth date](https://github.com/qrx1239/Health_Through_Time/blob/7ed39d79c2b1f4a0d8cbddb34c7af36cc5debd67/assets/record-sources.js#L11-L36) before offering a second record. Riverbend uses a [sample file](assets/cases/riverbend.json), so you sign in only once. Switch between timelines or choose records from both for one summary. The connection survives a reload until you remove it or sign out.

**Refreshing records.** [Refresh records](https://github.com/qrx1239/Health_Through_Time/blob/7ed39d79c2b1f4a0d8cbddb34c7af36cc5debd67/assets/app.js#L932-L1005) checks the selected source. If a reviewed prescription or allergy changes, the app asks before clearing the affected answers. If the refresh fails, earlier records stay visible with a warning. The retrieval date shows when the app fetched the records. The summary date shows when you created the shared copy.

</details>

<img src="docs/guide/bars/rule.svg" width="100%" height="2" alt="">

[View the sequence diagram](#sequence-diagram)

<img src="docs/guide/bars/r4.svg" width="100%" height="10" alt="">

## Requirement 4 — Accurate and understandable information

Read the timeline from left to right. Find a medication change, then look above and below it for visits and test results around the same date. Select an item in the app for details.

![Timeline symbols grouped by section. Key health events: Visit shows the visit type, date, and reason; Condition milestone shows what changed, when, and what the care team wrote. Medications: Recorded supply / taking reported means filled or reported taking; Discontinued / no longer taking means the order ended or you said you stopped taking it; Directions changed marks a dose or directions change; Needs your review marks something to confirm, like records that disagree. Health records, labs and vitals: red triangle above normal, green dot normal, blue square below normal, open circle range varies (no normal range to compare it to), and a line connecting comparable readings. Health records, tests and procedures: test with a report, test done but no report found, and procedure. Your entries: Patient entry is something you added to compare with your care team's record.](docs/guide/timeline-symbols.png)

<img src="docs/guide/bars/r4-sub.svg" width="72" height="6" alt="">

### What the record can explain

A **condition milestone** can show a change in cancer stage, rheumatoid arthritis activity, or heart failure symptom class. For heart failure, **Improved**, **Worse**, or **No change** appears alongside an explanation of how symptoms affect daily activities.

> **Did a test result lead to a prescription change?** Timing alone can’t tell you why a prescription changed. Look for the reason in the care team’s note and ask about any **Suggested connection**.

<img src="docs/guide/bars/r4-sub.svg" width="72" height="6" alt="">

### Reading prescriptions and reported use

![Two clinics disagree about atorvastatin. 1, What the records say: the SMART FHIR sandbox lists atorvastatin 40 mg as Active and Riverbend Clinic lists it as Stopped, shown under Medication records differ. 2, What you can do: choose Yes, taking, No, not taking, or Not sure, or describe how you take it; your answer doesn't change either clinic's record. 3, What the clinician sees: if you share the current medicine, the summary flags the disagreement once and leaves out the stopped order.](docs/guide/two-clinics-disagree.png)

#### Two medicines share an ingredient

![Macitentan and Opsynvi both contain macitentan, so the app shows them together. Opsynvi also contains tadalafil, and taking both could mean a double dose of macitentan. Answer once for the pair: either medicine, both, neither, or Not sure. Here the patient takes macitentan alone, and the app notes Opsynvi also had tadalafil and suggests asking the care team.](docs/guide/shared-ingredient.png)

#### Other medication details to check

![Different strengths stay on separate rows, such as aspirin 81 mg and 325 mg. Review flags mark possible duplicates, including brand and generic versions, shared ingredients, and conflicting directions. A red last-fill date means fills suggest a possible gap and the medicine may appear under Overdue refill; when the days' supply is reliable, the app estimates when it may run out.](docs/guide/medication-details.png)

<details>
<summary><img src="docs/guide/bars/r4-details.svg" height="22" alt=""> <strong>How to read order statuses and dates</strong></summary>

The medication list and record details use **Active**, **Paused**, **Finished**, **Stopped**, **Cancelled before starting**, and **Unknown**. Order details include the original code when available, such as **Paused (on-hold)**. Complete order dates use **MM/DD/YYYY**.

Missing or unfamiliar statuses never count as active. Reported use has its own labels, such as **Use unknown**. If one clinic lists an active order and another lists it as stopped, finished, cancelled, or paused, the app shows both statuses for review.

</details>

<img src="docs/guide/bars/rule.svg" width="100%" height="2" alt="">

<details>
<summary><img src="docs/guide/bars/r4-details.svg" height="22" alt=""> <strong>How the app groups prescriptions and saves answers</strong></summary>

- **Current medicines.** The app checks the care setting and order type. It skips drafts, entries marked in error, and instructions not to perform an order. For a patient who has died, it shows records on file without asking about current use.
- **Matching orders.** The app groups orders by RxNorm code and strength when available. Otherwise, it matches names while ignoring capitalization and extra spaces, keeping the first display name.
- **Comparing ingredients.** The app uses RxNorm ingredient and strength data when available to compare brands and generics. It checks for shared base ingredients across strengths and lists every ingredient in combination products, including extended-release medicines.
- **One answer for a pair.** The browser saves the answer for medicines that share an ingredient. It appears on both cards and in the International Patient Summary (IPS) `MedicationStatement` note.

</details>

<img src="docs/guide/bars/rule.svg" width="100%" height="2" alt="">

<img src="docs/guide/bars/r4-sub.svg" width="72" height="6" alt="">

### Comparing lab results

![On the timeline, the app checks that units, reference ranges, methods, and sources match before drawing a line, and explains why it keeps results separate. In the shared summary, each clinic's latest result shows with its date, source, and a High, Low, or Normal flag when a range is available; Preliminary means it may change, and older selected results stay in the structured data.](docs/guide/lab-results.png)

<img src="docs/guide/bars/r4-sub.svg" width="72" height="6" alt="">

### When something seems to be missing

![Record availability lists what each clinic returned. 1, Check the timeline with All time; a blank row alone can't tell you whether a visit or test took place. 2, Open Record availability; here the clinic sent 17 prescriptions and zero vaccine records, and the patient may still have had vaccines. 3, Look for a notice at the top; if a request failed, it names what's missing and condition cards show Couldn't load.](docs/guide/missing-records.png)

*The counts in this example reflect one sandbox visit. They can vary by patient, clinic, and when the records were retrieved.*

#### How to interpret allergy records

![Three allergy results. No known allergies: documented on purpose by the clinic; a drug allergy note says nothing about food or other allergies. No entries returned: the search worked but found nothing, which doesn't mean there are no allergies. Couldn't load: the request failed, so the allergy history couldn't be checked.](docs/guide/allergy-records.png)

The allergy view, record details, and shared summary distinguish these cases and flag incomplete or conflicting records.

<details open>
<summary><img src="docs/guide/bars/r4-code.svg" height="22" alt=""> <strong>Show code · How the app checks permission to read records</strong></summary>

The app checks granted scopes before searching. If the server omits the scope list, the app attempts all record types. ([assets/fhir-data.js, lines 788–794](https://github.com/qrx1239/Health_Through_Time/blob/7ed39d79c2b1f4a0d8cbddb34c7af36cc5debd67/assets/fhir-data.js#L788-L794))

```js
function scopeGranted(scope, resourceType) {
  if (!scope?.trim()) return true;
  return scope.split(/\s+/).some(grant => {
    const match = /^(?:patient|user)\/(\*|[A-Za-z0-9]+)\.(?:read|\*|c?ru?d?s?)(?:\?.*)?$/.exec(grant);
    return !!match && (match[1] === '*' || match[1] === resourceType);
  });
}
```

</details>

<img src="docs/guide/bars/rule.svg" width="100%" height="2" alt="">

<img src="docs/guide/bars/r5.svg" width="100%" height="10" alt="">

## Requirement 5 — Responsible development

**Use fictional information only.** This classroom demo includes three sandbox teaching patients, a [sample Riverbend Clinic file](assets/cases/riverbend.json), and a public sharing service. It helps patients prepare questions and does not provide medical advice.

<img src="docs/guide/bars/r5-sub.svg" width="72" height="6" alt="">

### How long your work is kept

The app reads your clinic’s records and leaves them unchanged. By default, your entries stay in this session. Sign-out clears the tab, including after 15 minutes of inactivity.

Under **Medications**, select **Remember my answers on this device** to keep patient entries, medication and allergy reviews, dose edits, questions, notes, saved timelines, and preferences for this chart. This includes vaccinations, allergies, conditions, medicines, lab results, procedures, and visits you add. Saved entries survive sign-out in the same browser for up to 90 days after the last visit. Turn this on separately for each chart. A changed prescription or allergy may need a new review.

Use fictional information only. Anyone using this browser can reopen saved demo entries. Leave the option off on shared devices. To start fresh, close other demo tabs and select **Reset demo** on [Choose a patient](https://qrx1239.github.io/Health_Through_Time/launch.html). Confirm to clear all demo patients’ saved work in this browser. Resetting does not revoke shared links.

![Remember my answers on this device is off unless you turn it on; leave it off on a shared or public computer. The 1-minute warning: choose Stay signed in, or the app signs you out at 15 minutes; sign out of your health portal separately.](docs/guide/remember-and-warning.png)

<details>
<summary><img src="docs/guide/bars/r5-details.svg" height="22" alt=""> <strong>Details for each saved item</strong></summary>

| Saved&nbsp;item&nbsp;and&nbsp;app&nbsp;control | Default behavior in this tab |
| :--- | :--- |
| **Medication&nbsp;review**<br><img src="docs/privacy/meds.png" width="198" alt="Medications"> | Answers and dose edits survive a reload. **Refresh** keeps reviews for unchanged medicines.<br><img src="docs/privacy/refresh.png" width="67" alt="Refresh"> |
| **Allergy&nbsp;review**<br><img src="docs/privacy/allergies.png" width="198" alt="Allergies"> | Answers stay with the selected patient until sign-out. |
| **Connected&nbsp;records**<br><img src="docs/privacy/connected.png" width="139" alt="See connected records"> | The app remembers the Riverbend connection and reloads the sample file as needed. Disconnecting or signing out clears the connection. |
| **Timeline&nbsp;preferences**<br><img src="docs/privacy/build.png" width="186" alt="Build my own timeline"> | Named views and condition preferences stay with the selected patient until sign-out. |
| **Visit&nbsp;draft**<br><img src="docs/privacy/visit.png" width="194" alt="Questions for my next visit"> | Questions, concerns, and selected records stay here until sign-out. To remove them sooner, choose **Clear visit draft** and confirm. |

If authorization expires while you’re using the app, signing in again preserves your work in this tab.

</details>

<img src="docs/guide/bars/rule.svg" width="100%" height="2" alt="">

<details open>
<summary><img src="docs/guide/bars/r5-code.svg" height="22" alt=""> <strong>Show code · How the inactivity timer works</strong></summary>

The warning appears one minute before sign-out. Only user activity resets the timer. ([assets/privacy.js, line 4](https://github.com/qrx1239/Health_Through_Time/blob/7ed39d79c2b1f4a0d8cbddb34c7af36cc5debd67/assets/privacy.js#L4) and [lines 168–176](https://github.com/qrx1239/Health_Through_Time/blob/7ed39d79c2b1f4a0d8cbddb34c7af36cc5debd67/assets/privacy.js#L168-L176))

```js
const IDLE=15*60*1000, WARNING=60000, deadlineKey='htt:idle-until';
// …
function renew(){
  deadline=Date.now()+IDLE;
  try{sessionStorage.setItem(deadlineKey,String(deadline));}catch(_){}
  check();
}
function activity(e){
  if(!active||dialog||document.hidden||!e.isTrusted)return;
  if(Date.now()>=deadline-WARNING){check();return;}
  renew();
}
```

</details>

<img src="docs/guide/bars/rule.svg" width="100%" height="2" alt="">

<img src="docs/guide/bars/r5-sub.svg" width="72" height="6" alt="">

### What happens when you share a summary

![Shared links stay active after sign-out; to withdraw one, open Manage links and choose Stop sharing before you sign out. 1, Check a topic to share it from every clinic, or select Show clinics to choose by clinic or single records, and add any saved questions. 2, Check the summary sheet, your questions, and the Not included list. 3, Share: pick how long it works (30 minutes is the default) and select Create my link; a countdown shows the time left; the browser encrypts the summary before sending it to api.vaxx.link, and every link needs a 6-digit passcode said out loud, never in the QR code or link, with five wrong tries locking it. Stop sharing: patients can stop early, the demo can't independently confirm expiration or stopping, and saved copies or printouts stay with whoever has them.](docs/guide/sharing-steps.png)

<details>
<summary><img src="docs/guide/bars/r5-details.svg" height="22" alt=""> <strong>What the shared document includes and leaves out</strong></summary>

- **Included.** The document preserves clinical values and includes selected visit questions as text. **Problems** shows the most recent record for each selected diagnosis.
- **Left out.** The app excludes source patient IDs, references to unselected records, chart notes, attachments, extensions, and the SMART access token. It replaces references between selected records with identifiers local to the document.
- **Printed copies.**<br><img src="docs/privacy/print.png" width="141" alt="Print summary"><br> A warning on the printout explains that it cannot be withdrawn.

</details>

<img src="docs/guide/bars/rule.svg" width="100%" height="2" alt="">

<img src="docs/guide/bars/r5-sub.svg" width="72" height="6" alt="">

### How the app protects credentials and uses external services

![Two National Library of Medicine services work in the background, and patient identifiers and SMART access tokens are never sent to them. RxNav, used in Medications, receives RxNorm codes to match brand and generic names and check shared ingredients; if it's down, the app keeps its own matching and skips the ingredient check. RxTerms, used in Add a medication, receives the words you type to find a medicine to add.](docs/guide/external-services.png)

<details>
<summary><img src="docs/guide/bars/r5-details.svg" height="22" alt=""> <strong>How the app handles credentials and checks libraries</strong></summary>

- **Credentials.** The browser app has no client secret. The repository contains no live tokens, passwords, or private keys.
- **Access token.** The SMART client keeps the token in this tab’s `sessionStorage` until sign-out. The token stays out of shared summaries.
- **Integrity checks.** The browser checks the FHIR client and QR code library against their expected hashes and refuses altered copies.

</details>

<img src="docs/guide/bars/rule.svg" width="100%" height="2" alt="">

[Browser storage and preview](assets/app.js) · [Health link creation](assets/health-link.js) · [Sign-out and inactivity](assets/privacy.js)

<img src="docs/guide/bars/r6.svg" width="100%" height="10" alt="">

## Requirement 6 — Kill the Clipboard

At check-in, the patient shows a QR code and says the **6-digit passcode** out loud. The clinician scans the code and enters the passcode to open the summary. The patient and clinician can then review the same summary together.

[![Five steps: open Share my health information, choose what to share and add a question, check what they'll see, choose how long the link works, then show the QR code and say the passcode](docs/Check-in.gif)](https://qrx1239.github.io/Health_Through_Time/docs/Check-in.mp4)

[Watch the 20-second walkthrough](https://qrx1239.github.io/Health_Through_Time/docs/Check-in.mp4) · Silent with captions · Fictional patient · The link was stopped after recording

<details>
<summary><img src="docs/guide/bars/r6-details.svg" height="22" alt=""> <strong>Try it with a teaching patient · Step-by-step instructions</strong></summary>

**To try QR sharing**, sign in with any of the three teaching patients. The app checks for a teaching patient’s synthetic identifier before creating a link. Other sandbox patients can still use the timeline.

1. **Choose.** Open **Share my health information**. Check a topic to share it from every clinic, or select **Show clinics** to choose by clinic, then **Choose** to pick individual records. Topics are grouped the same way as the timeline: Key health events, Medications, and Health records. **Infusions and injections given** covers doses given in an office, infusion center, or hospital. **Hospital stays and visits** groups encounters by care setting.
2. **Add a question if you like.** Under **My questions for the visit**, type a question and press Enter or **+ Add**. New questions start checked and also appear in **Questions for my next visit**. Uncheck a question to keep it out of the summary.
3. **Check.** Select **Next: Check what you're sharing →**. Verify the name and birth date. The sheet lists every selected item and question. **Not included** lists available topics you left out. Use **Change** to edit a topic.
4. **Share.** Select **Looks right · Create my link →**. Pick **30 minutes** (the default), **24 hours**, **7 days**, or **30 days**. The live countdown beside the QR code shows how much time remains until the scheduled expiration. It turns amber in the final minute. Reopen **Manage links** in the same tab to check the remaining time. Only **Create my link** sends the encrypted summary to the demo service.
5. **Say the passcode out loud.** The recipient scans the QR code and enters the six digits you tell them. On a desktop, you’ll find the passcode beside the QR code, just below the countdown. The passcode is separate from the QR code and link. After five wrong tries the service locks the link. Use **Open shared summary** to try the recipient view, or **Copy link** to share the same snapshot. Reopen sharing in the same signed-in tab to find active codes under **Manage links**.
6. **Print if needed.** Select **Print summary** for a clean printout. When a link exists, the QR code and expiration print at the top of page 1. The passcode stays off the printout.

</details>

<img src="docs/guide/bars/rule.svg" width="100%" height="2" alt="">

> **Need to correct a summary?** Open **Manage links** and stop the earlier link before signing out or closing the tab. Review the corrected preview and create a new link. A replacement alone leaves the earlier link active.

<img src="docs/guide/bars/r6-sub.svg" width="72" height="6" alt="">

### What the recipient sees

At check-in, the clinician opens a dated **International Patient Summary (IPS)**. In this fictional example, the patient’s question and medication list point to the same issue.

![The patient asks whether they should be taking atorvastatin because Riverbend says it was stopped. The prescription says 40 mg once daily. The patient reports no. The clinician is asked to confirm whether the medicine should have been stopped.](docs/Check-in-example.png)

<sub>Adapted from the two-clinic summary. The patient’s answer leaves the original prescription unchanged.</sub>

#### Two more questions for the visit

- **Which metformin order is current?** The clinics list 500 mg and 1,000 mg. The summary puts the two orders together under **Possible duplicates** with one shared note.
- **How often is the patient taking furosemide?** The prescription says twice daily. The patient reports once a day. The summary flags **Dose or directions differ**.

<img src="docs/guide/bars/r6-sub.svg" width="72" height="6" alt="">

### International Patient Summary (IPS) examples

Choose an example below. The colon cancer summary and the illustration open from their dropdowns. Select any screenshot to open it at full size.

<table>
<tr>
<td width="33%" align="center"><a href="#complex-care--records-from-two-clinics"><img src="docs/guide/ips-complex-care.png" width="100%" alt=""><br><b>Complex care</b></a></td>
<td width="33%" align="center"><a href="#colon-cancer--prescriptions-and-doses-given"><img src="docs/guide/ips-colon-cancer.png" width="100%" alt=""><br><b>Colon cancer</b></a></td>
<td width="34%" align="center"><a href="#review-flags-and-missing-records"><img src="docs/guide/ips-review-flags.png" width="100%" alt=""><br><b>Review flags</b></a></td>
</tr>
</table>

#### Complex care — Records from two clinics

The two metformin orders appear together under **Possible duplicates**. The clinician can compare the patient’s answers with each clinic’s prescription, then review allergies, active problems, lab results, procedures, and visits.

[![Two-clinic IPS showing six medications flagged for review, five with no discrepancies found, and a separate table for infusions and injections.](docs/ips-everything.png)](docs/ips-everything.png)

[Back to IPS examples](#international-patient-summary-ips-examples) · [Skip to the label guide](#how-to-read-the-labels)

#### Colon cancer — Prescriptions and doses given

The **Medication** table shows the chemotherapy prescriptions. **Infusions and injections given** shows the most recent dose of each medicine and the first and last dates it was given. This patient shared vaccinations and left out allergies.

<details>
<summary><img src="docs/guide/bars/r6-details.svg" height="22" alt=""> <b>Show the colon cancer summary</b></summary>
<br>

[![Colon cancer IPS showing two tablet strengths for dose review and five injected medicines with their administration dates.](docs/ips-past-medications.png)](docs/ips-past-medications.png)

</details>

<img src="docs/guide/bars/rule.svg" width="100%" height="2" alt="">

[Back to IPS examples](#international-patient-summary-ips-examples) · [Skip to the label guide](#how-to-read-the-labels)

#### Review flags and missing records

This illustration uses fictional records to show duplicate medicines, an overdue refill, and differences between the patient’s account and the allergy list. At the bottom, compare four ways an empty section can appear, including the difference between unavailable records and a documented **No known allergies** entry.

<details>
<summary><img src="docs/guide/bars/r6-details.svg" height="22" alt=""> <b>Show the illustration</b> (made-up records)</summary>
<br>

[![Illustrated IPS with medication and allergy review flags, followed by examples of information left out, records unavailable, no matches found, and no known allergies.](docs/summary-situations.png)](docs/summary-situations.png)

</details>

<img src="docs/guide/bars/rule.svg" width="100%" height="2" alt="">

[Back to IPS examples](#international-patient-summary-ips-examples)

<img src="docs/guide/bars/r6-sub.svg" width="72" height="6" alt="">

### How to read the labels

- **✓ Yes** means the patient confirmed taking the medicine in the app.
- **⚠ Needs clinician review** flags possible duplicates, differing doses or directions, medicines the patient may have stopped, overdue refills, and uncertain or missing answers.
- **✓ No discrepancies found** means the app found nothing to flag. A clinician may still need to review these medicines.

<details>
<summary><img src="docs/guide/bars/r6-details.svg" height="22" alt=""> <strong>Why a section might be empty</strong></summary>

- **Not included in this summary** means the patient left the section out.
- **No intolerances found in the shared records** means the search succeeded and returned no matches.
- **A warning about missing records** means a request failed. The app could not confirm what was on file.

</details>

<img src="docs/guide/bars/rule.svg" width="100%" height="2" alt="">

<details>
<summary><img src="docs/guide/bars/r6-details.svg" height="22" alt=""> <strong>Clinical tables, dates, and color key</strong></summary>

In the colon cancer example, the patient included vaccinations and left out allergies.

The summary includes the patient’s name, date of birth when available, selected records, and any questions they included. Retrieval dates appear when available. The summary warns about incomplete or outdated information. Refreshing the timeline won’t change an existing snapshot.

- **Medications.** Each row shows the medicine, latest directions, patient’s answer, last recorded fill or clinic dose, and source. Past prescriptions stay on the timeline and out of the shared summary.
- **Infusions and injections given.** A separate table shows the most recent dose and the first and last administration dates for each medicine given in an office, infusion center, or hospital.
- **Allergies and intolerances.** Separate tables show reaction, severity, clinical and verification status, source, recorded date, patient review, and any follow-up needed. Reviews can say **Agrees**, **Disagrees**, **Unsure**, or **Not reviewed**. Recorded criticality appears as **Risk** with **High**, **Low**, or **Unable to assess**. Only high risk appears in red.
- **Problems, procedures, and immunizations.** Problems show when they started and who recorded them. Procedures and vaccines appear oldest first. Vaccines added by the patient say **Patient stated in app**.
- **Hospital stays and visits.** Encounters are grouped by care setting, including hospital stays, emergency and urgent care, and office visits.
- **Color and text.** Red marks high-risk allergies, high lab results, possible refill gaps, and the clinician review warning. Green marks patient confirmations and normal results. Blue marks low results. Written labels keep the summary readable in black and white.

</details>

<img src="docs/guide/bars/rule.svg" width="100%" height="2" alt="">

<img src="docs/guide/bars/r6-sub.svg" width="72" height="6" alt="">

### How the app builds the summary

The app creates a FHIR document with three required sections — **Medication Summary**, **Allergies and Intolerances**, and **Problems**. It links patient answers to prescriptions and encrypts the snapshot before uploading it.

<details open>
<summary><img src="docs/guide/bars/r6-code.svg" height="22" alt=""> <strong>View both code examples</strong></summary>

#### Linking the patient’s answer to the prescription

A separate `MedicationStatement` identifies the patient as the source of each answer and links it to the original prescription when available. ([assets/health-link.js, lines 444–452](https://github.com/qrx1239/Health_Through_Time/blob/7ed39d79c2b1f4a0d8cbddb34c7af36cc5debd67/assets/health-link.js#L444-L452))

```js
if(section.kind==='meds' && row.answer){
  const statement=entry({resourceType:'MedicationStatement',meta:{source:'urn:htt:patient-report'},
    status:row.answer.status,subject:referenceTo(patient),informationSource:referenceTo(patient),
    medicationCodeableConcept:{text:row.name},
    ...(row.answer.note?{note:[{text:row.answer.note}]}:{}),
    ...(row.answer.dose?{dosage:[{text:row.answer.dose}]}:{}),
    ...(orders.length?{derivedFrom:orders.map(referenceTo)}:{})});
  entries.push(statement);
  addRef(section,statement);
```

#### Protecting the shared summary

The browser sends the passcode to the demo service when creating the link. The SMART Health Link flag `P` tells the viewer to ask for it. The passcode stays out of the QR code, URL, and IPS document. The app keeps it in the tab’s active link list in `sessionStorage` and removes it when sharing stops, the link expires, or the patient signs out. Signing out leaves existing links active.

#### Encrypting the snapshot

The browser generates a fresh encryption key for each summary. The key travels in the QR code or link and stays out of the upload. ([assets/health-link.js, lines 720–722](https://github.com/qrx1239/Health_Through_Time/blob/7ed39d79c2b1f4a0d8cbddb34c7af36cc5debd67/assets/health-link.js#L720-L722))

```js
const key=crypto.getRandomValues(new Uint8Array(32));
const bytes=new TextEncoder().encode(JSON.stringify(documentBundle));
const token=await new jose.CompactEncrypt(bytes).setProtectedHeader({alg:'dir',enc:'A256GCM',cty:'application/fhir+json'}).encrypt(key);
```

</details>

<img src="docs/guide/bars/rule.svg" width="100%" height="2" alt="">

[Health link implementation](assets/health-link.js) · [Original classroom summary](summary.html) · [Sequence diagram](#sequence-diagram)

<img src="docs/guide/bars/rx.svg" width="100%" height="10" alt="">

## How it was tested

<table>
<tr>
<td width="33%" valign="top"><img src="docs/guide/check-tests.png" width="164" alt="All automated tests passed"><p>All 335 automated tests passed, including checks for custom date ranges, wallet card updates, the sharing countdown, FHIR mapping, privacy, and sign-in.</p></td>
<td width="33%" valign="top"><img src="docs/guide/check-files.png" width="153" alt="4 teaching files validated"><p>The HL7 FHIR R4 Validator found zero errors in the three teaching records and the Riverbend sample.</p></td>
<td width="34%" valign="top"><img src="docs/guide/check-ips.png" width="141" alt="3 summaries validated"><p>All three patients’ summaries passed HL7 IPS profile validation with terminology checking enabled and zero errors.</p></td>
</tr>
</table>

<img src="docs/guide/bars/rx-sub.svg" width="72" height="6" alt="">

### Phone emulation and desktop testing

<table>
<tr>
<td width="31%" valign="middle"><img src="docs/guide/iPhone-timeline.png" width="100%" alt="Maya Reyes in portrait view with buttons to share health information, save visit questions, and print an emergency wallet card."></td>
<td valign="middle"><img src="docs/guide/iPhone-timeline-wide.png" width="100%" alt="Maya Reyes in landscape view with sharing, visit questions, and the emergency wallet card beside her name."><p><b>iPhone 13 emulation in Playwright</b></p>These examples show the same fictional patient in portrait and landscape. The phone tests used WebKit emulation on a computer.</td>
</tr>
</table>

For all three teaching patients, testing covered sign-in, medication review, visit questions, sharing, printing, and recovery after sign-in expired. Playwright ran WebKit, the browser engine behind Safari, in both phone orientations and a desktop window.

<img src="docs/guide/bars/rx-sub.svg" width="72" height="6" alt="">

### Accessibility and additional test cases

- **Keyboard and screen reader.** A manual VoiceOver check on a Mac confirmed that users could sign in, explore the timeline, and share a summary using the keyboard and spoken labels.
- **Automated accessibility scan.** A WCAG 2.1 AA scan reported no issues on the welcome page, launch page, timeline, or sharing screen.

<details>
<summary><img src="docs/guide/bars/rx-details.svg" height="22" alt=""> <strong>Which other patients and situations were tested?</strong></summary>

Regular SMART sandbox records included a 9-week-old baby, a patient who had died, a patient over 100, and a record with more than 600 lab results and vital signs. Additional checks covered a failed record request, expired authorization, dates in a US time zone, phone layouts, and 200% zoom.

</details>

<img src="docs/guide/bars/rule.svg" width="100%" height="2" alt="">

[Browse the automated tests](tests) · Run locally with `npm test`

<img src="docs/guide/bars/rx.svg" width="100%" height="10" alt="">

## Future Improvements

The classroom demo uses fictional records and a public sharing service. The changes below would help prepare it for clinical use.

![Three proposals for clinical use. Full text follows in the expandable sections.](docs/guide/priorities.png)

<details>
<summary><img src="docs/guide/bars/rx-details.svg" height="22" alt=""> <strong>Connecting clinics · EHR registration, SMART permissions, and chart updates</strong></summary>

<table>
<thead><tr><th align="left" width="39%">What&nbsp;the&nbsp;demo&nbsp;does&nbsp;today</th><th align="left" width="61%">Proposed change</th></tr></thead>
<tbody>
<tr><td>Riverbend Clinic uses a sample file.</td><td>Register the app with each EHR vendor, such as Epic or Oracle Health, so patients can connect records from multiple portals.</td></tr>
<tr><td>Patients sign in each session.</td><td>Request longer access with patient permission and support SMART App Launch 2.0 scopes for newer EHRs.</td></tr>
<tr><td>Clinicians may need to copy patient-reported medication updates from the browser into the chart.</td><td>Support importing SMART Health Links and International Patient Summaries where the health system allows it.</td></tr>
</tbody>
</table>

</details>

<img src="docs/guide/bars/rule.svg" width="100%" height="2" alt="">

<details>
<summary><img src="docs/guide/bars/rx-details.svg" height="22" alt=""> <strong>Between visits · Storage, privacy, and mobile sharing</strong></summary>

<table>
<thead><tr><th align="left" width="39%">What&nbsp;the&nbsp;demo&nbsp;does&nbsp;today</th><th align="left" width="61%">Proposed change</th></tr></thead>
<tbody>
<tr><td>Questions and saved views last for one tab session.</td><td>Add patient accounts, encryption, and a privacy policy for longer storage. Assess whether the FTC’s Health Breach Notification Rule applies if HIPAA does not.</td></tr>
<tr><td>Sharing uses a public demo service.</td><td>Use a production SMART Health Link host and show patients when their shared link was opened.</td></tr>
<tr><td>Phone users may need to rotate the screen or zoom out.</td><td>Design the recipient’s view to fit a phone screen.</td></tr>
</tbody>
</table>

</details>

<img src="docs/guide/bars/rule.svg" width="100%" height="2" alt="">

<details>
<summary><img src="docs/guide/bars/rx-details.svg" height="22" alt=""> <strong>Treatment details · Languages, dosing, and hospital medicines</strong></summary>

<table>
<thead><tr><th align="left" width="39%">What&nbsp;the&nbsp;demo&nbsp;does&nbsp;today</th><th align="left" width="61%">Proposed change</th></tr></thead>
<tbody>
<tr><td>The app is available in English only.</td><td>Next in development: an Español button that switches the app’s own words to Spanish, starting with Read my story. Medicine names, directions, and other record details stay as the clinic sent them, and a bilingual clinician reviews the medical wording. Other languages and plain language throughout would follow.</td></tr>
<tr><td>Cycles, tapers, and sliding scales are hard to compare with reported doses.</td><td>Show how the prescribed dose changes over time so patients and clinicians can review differences together.</td></tr>
<tr><td>The table shows each clinic’s latest dose of each medicine. Earlier doses stay in the structured data.</td><td>Use the recorded route to separate tablets and inhaled treatments from infusions and injections in hospital records.</td></tr>
</tbody>
</table>

</details>

<img src="docs/guide/bars/rule.svg" width="100%" height="2" alt="">

<img src="docs/guide/bars/rx.svg" width="100%" height="10" alt="">

## Sequence diagram

Patients can keep their visit draft in this tab or share a summary with their care team.

![Choose a patient and sign in, review records, prepare questions, then optionally preview and share by QR code.](docs/guide/journey.png)

![Sequence diagram from teaching patient setup and SMART sign-in through record retrieval, visit preparation, summary preview, IPS document creation, link creation, a live countdown, and the recipient entering a separate six-digit passcode after scanning the QR code](health-through-time-sequence.svg)

[Open the full-size sequence diagram ↗](health-through-time-sequence.svg)

<img src="docs/guide/bars/rx.svg" width="100%" height="10" alt="">

## Repository guide

Select a file below to open it on GitHub.

<table>
<tr>
<td width="33%" valign="top"><img src="docs/guide/label-teaching-records.png" width="127" alt="Teaching records"><p>Check every three hours and restore missing teaching records from sample FHIR bundles.</p><a href="assets/cases">FHIR bundles</a><br><a href=".github/workflows/restore-teaching-patients.yml">Restore workflow</a></td>
<td width="33%" valign="top"><img src="docs/guide/label-sign-in-privacy.png" width="137" alt="Sign-in and privacy"><p>Patient selection, record restoration, sign-in, timeouts, and clearing saved work.</p><a href="launch.html">Launch page</a><br><a href="assets/authorize.js">authorize.js</a><br><a href="assets/privacy.js">privacy.js</a></td>
<td width="33%" valign="top"><img src="docs/guide/label-loading-records.png" width="120" alt="Loading records"><p>Restore the session, retrieve records, and map FHIR data to the timeline.</p><a href="index.html">App page</a><br><a href="assets/start.js">start.js</a><br><a href="assets/fhir-data.js">fhir-data.js</a></td>
</tr>
<tr>
<td width="33%" valign="top"><img src="docs/guide/label-clinical-review.png" width="113" alt="Clinical review"><p>Check identity, compare medicines and ingredients, save answers, and review allergies.</p><a href="assets/record-sources.js">record-sources.js</a><br><a href="assets/ingredient-review.js">ingredient-review.js</a><br><a href="assets/allergy-record.js">allergy-record.js</a></td>
<td width="33%" valign="top"><img src="docs/guide/label-patient-views.png" width="101" alt="Patient views"><p>Build the timeline, What changed sidebar, visit draft, and summary preview.</p><a href="assets/app.js">app.js</a><br><a href="assets/app-template.json">app-template.json</a><br><a href="assets/app.css">app.css</a><br><a href="assets/changes.js">changes.js</a> · <a href="assets/changes.css">changes.css</a></td>
<td width="33%" valign="top"><img src="docs/guide/label-sharing-print.png" width="128" alt="Sharing and print"><p>Encrypt summaries, manage sharing links and countdowns, and print summaries and wallet cards.</p><a href="assets/health-link.js">health-link.js</a><br><a href="assets/print.js">print.js</a><br><a href="assets/print.css">print.css</a><br><a href="assets/link-controls.css">link-controls.css</a><br><a href="assets/wallet.js">wallet.js</a> · <a href="assets/wallet.css">wallet.css</a></td>
</tr>
</table>
