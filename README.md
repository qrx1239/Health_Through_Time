# Health Through Time™

*Understand your past. Connect the dots. Shape your future.*

**Health Through Time™**, created by Christina Corona, PharmD, is a patient-facing SMART on FHIR app that helps patients understand how their health has changed over time and make informed decisions with their care team.

Health information is often scattered across clinics, hospitals, pharmacies and patient portals. Health Through Time brings visits, medications, test results and changes in each condition together on one timeline. Patients can see what changed, when it changed and how those events may relate.

Patients can spot patterns, flag differences in their records, save questions for their next appointment and share a health summary with their care team.

**The goal is to help patients understand their health history, ask better questions and take an active role in shaping their future.**

[Open the app](https://qrx1239.github.io/Health_Through_Time/) · [View the sequence diagram](#sequence-diagram)

![Health Through Time for a fictional patient: the heart failure timeline with visits, milestones, medication dose changes, lab trends and test reports; places to add questions, medications and missing items; the medication list in the side panel; and the share screen's QR code and 6-digit passcode in the corner](docs/timeline-screenshot.png)
*Fictional teaching patient on the SMART Health IT sandbox. The QR code and passcode are from the share screen. That link was stopped and no longer opens.*

**Explore the app** · [Launch instructions](#launch-instructions) · [IPS examples](#international-patient-summary-ips-examples) · [Testing](#how-it-was-tested) · [Future improvements](#future-improvements)

**Class requirements** · [1. Features](#requirement-1--working-app-and-clear-purpose) · [2. FHIR data](#requirement-2--fhir-data-retrieval-and-use) · [3. Sign-in](#requirement-3--smart-workflow-and-settings) · [4. Reading records](#requirement-4--accurate-and-understandable-information) · [5. Privacy](#requirement-5--responsible-development) · [6. Sharing](#requirement-6--kill-the-clipboard)

<img src="docs/guide/bars/rx.svg" width="100%" height="10" alt="">

## Highlights

<table>
<tr>
<td width="33%" valign="top"><img src="docs/guide/highlight-condition.png" width="100%" alt="Heart failure timeline showing visits, condition milestones and medication dose changes."><br><strong>Follow a condition</strong><p>Compare results before and after a prescription change. Open the care team’s notes or select <b>Read my story</b> for a plain-language account.</p></td>
<td width="33%" valign="top"><img src="docs/guide/highlight-medicines.png" width="100%" alt="Atorvastatin card showing Medication records differ: active at one clinic and stopped at Riverbend Clinic."><br><strong>Check medicines</strong><p>Compare prescriptions with what you take at home. Review conflicting orders, possible duplicates and shared ingredients.</p></td>
<td width="34%" valign="top"><img src="docs/guide/highlight-visit.png" width="100%" alt="&quot;Your link is ready&quot; screen with a QR code, a 6-digit passcode to say out loud, and buttons to enlarge the QR code, open the shared summary, copy the link or print the summary."><br><strong>Prepare for a visit</strong><p>Save a question beside the record that prompted it. Share a dated International Patient Summary (IPS) by QR code, link or printout. Every link is protected by a 6-digit passcode.</p></td>
</tr>
</table>

**Designed by a pharmacist** with more than 15 years in retail, hospital, infusion, and specialty pharmacy.

<details>
<summary><img src="docs/guide/bars/rx-details.svg" height="22" alt=""> <strong>How the app handles medication conflicts, missing records, privacy and accessibility</strong></summary>

- **Medication review.** Opsynvi and macitentan appear together because they share an ingredient. Patients can choose either medicine, both, neither or **Not sure**. Clinicians can see answers alongside prescriptions in a shared summary.
- **Missing records.** The app distinguishes an explicit finding of “none” from an empty search or a failed request.
- **Different circumstances.** Infant ages appear in days, weeks or months. For deceased patients, the app displays medication history without asking about current use.
- **Privacy.** The app has read-only chart access. Patients choose what to share. Visit drafts stay private unless selected. Questions added while sharing start checked. The app signs out after 15 minutes of inactivity.
- **Accessibility.** The app supports keyboards and screen readers, respects reduced motion and adjusts for phones and 200% zoom.

</details>

<img src="docs/guide/bars/rule.svg" width="100%" height="2" alt="">

<img src="docs/guide/bars/rx.svg" width="100%" height="10" alt="">

## Launch instructions

No setup is required. The demo uses the SMART Health IT R4 sandbox in **patient standalone launch** mode. Use only fictional information, including in questions and notes.

[Open the app](https://qrx1239.github.io/Health_Through_Time/) and select **Sign in to see your timeline**. [Choose a teaching patient](https://qrx1239.github.io/Health_Through_Time/launch.html). All three support QR sharing.

![Choose a fictional patient. Maya Reyes shows five rheumatoid arthritis treatments and changes in inflammation tests since 2022. Victor Salinas shows colon cancer recurrence, spread and chemotherapy dose changes. Start with Eleanor Smith to compare conflicting medication records from two clinics, answer as Eleanor and share her summary.](docs/guide/teaching-patients-simple.png)

1. **Approve access.** Sign-in starts automatically once the patient is ready. Approve access if prompted.
2. **Explore the timeline.** Select a condition, then open a visit, medication bar or test result. The timeline starts with the last five years. Choose **All time** for older records.
3. **Prepare for a visit.** Open **Questions for my next visit**, add a question and select a related record. **Save note** keeps the draft in this tab without sending it.

**Quick tour of the medication features (about 3 minutes)**

1. **See a conflict.** Connect Riverbend Clinic (steps below). Under **Your health information**, choose **Medications**. Atorvastatin shows **Medication records differ**.
2. **Answer as the patient.** Select atorvastatin and choose **No, not taking**. The chart doesn't change.
3. **Share it.** Select **Share my health information**. Under **Riverbend Clinic (sample)**, add **Medications** and **Reported medication use**. Check your selections, continue to **Share** and select **Create my link**. Choose **Open shared summary** and enter the six-digit passcode. Atorvastatin appears under **Patient may have stopped**, and the two metformin orders appear together under **Possible duplicates**.

<details>
<summary><img src="docs/guide/bars/rx-details.svg" height="22" alt=""> <strong>How to connect Eleanor’s second clinic</strong></summary>

Select **See where my records come from** → **Add Riverbend Clinic (sample)** → **Connect Riverbend Clinic**. Under **Your health information**, choose **Medications** and open atorvastatin to compare the two clinics’ records.

</details>

<img src="docs/guide/bars/rule.svg" width="100%" height="2" alt="">

<details>
<summary><img src="docs/guide/bars/rx-details.svg" height="22" alt=""> <strong>Loading times, other sandbox patients and phone controls</strong></summary>

**After the nightly reset.** The SMART Health IT sandbox clears custom patients nightly. The app automatically restores missing teaching patients, which may take about a minute. A scheduled GitHub Action helps minimize this delay.

**To use another patient**, select **Choose a different sandbox patient**. In the SMART patient browser, select a patient and submit your choice. If the popup is blocked, allow popups for this site and try again.

**During launch**, a progress card checks off each record type. Loading can take up to a minute. The header shows the patient’s name and age. For a deceased patient, it shows the date and age at death when available, or **Deceased**.

**On a phone**, rotate the screen to see more dates or choose **Continue in portrait**. Selecting an item brings its details into view.

</details>

<img src="docs/guide/bars/rule.svg" width="100%" height="2" alt="">

<img src="docs/guide/bars/r1.svg" width="100%" height="10" alt="">

## Requirement 1 — Working app and clear purpose

As described in the [original course prompt](prompts/observations-and-ui.md), the starter app allowed patients to sign in and view basic health information. I expanded that foundation into Health Through Time™, an application that helps patients understand their health history, review records from multiple sources and prepare for conversations with their care team.

<img src="docs/guide/bars/r1-sub.svg" width="72" height="6" alt="">

### 1. Explore your health timeline

![Four timeline features, numbered like the app. 1, Choose your time frame: follow a condition's visits, medicines and test results over time, and pick Custom dates to focus on one period, such as the months around a hospital stay. 2, Build my own timeline: pick the records you want to see together, such as furosemide, potassium results and a hospital stay, then select Save my timeline to name it and reopen it in this tab until you sign out. 3 and 4, Visits, milestones and medicines: select a milestone or medicine to read the care team's notes when available, and remove a Suggested connection if a medicine may not belong to the condition; the prescription stays on the medication list. 5, Choose which results to show: add lab results, vital signs, procedures or studies, such as blood pressure before and after a prescription change.](docs/guide/explore-timeline.png)

<img src="docs/guide/bars/r1-sub.svg" width="72" height="6" alt="">

### 2. Review your health information

![Choose a category under Your health information to find records from your clinics. What changed shows medication changes over the past 12 months. What I added collects your notes. Connected records shows each clinic, when its records were updated and what couldn’t load.](docs/guide/review-health-info.png)

<details>
<summary><img src="docs/guide/bars/r1-details.svg" height="22" alt=""> <strong>Your health information · 7 record categories</strong></summary>

| Side panel selection | What patients can do |
| :--- | :--- |
| **Medications** | Compare prescription directions with the dose and schedule they follow at home. Report a difference, mark a medicine as stopped or add a missing medicine. |
| **Allergies** | Review allergies, intolerances and reactions. Flag a disagreement, explain what happened or add a missing entry. |
| **Health conditions** | Review long-term diagnoses or select **Show all recorded conditions** to see the full list. |
| **Vaccinations** | Check vaccine names, dates and available dose details, or add a missing vaccination. |
| **Lab results** | Browse results and scans, newest first. Select a test to see its history, reference range or report when available. |
| **Procedures and devices** | Review recorded procedures and devices or add a missing entry with its date and outcome. |
| **Hospitalizations and urgent care visits** | Check dates and reasons for hospital stays, emergency visits and urgent care visits. Add care received elsewhere. |

</details>

<img src="docs/guide/bars/rule.svg" width="100%" height="2" alt="">

<details>
<summary><img src="docs/guide/bars/r1-details.svg" height="22" alt=""> <strong>Summaries and reviews · 5 ways to revisit your records</strong></summary>

| Side panel selection | What patients can do |
| :--- | :--- |
| **Read the story** | Choose a condition from the list to open its plain-language summary. |
| **What changed** | Review medication orders, changes in directions and personal updates from the past 12 months. See the latest recorded fill and dose given for each medicine when available. |
| **Completed reviews** | Revisit reviews completed during the session. |
| **What I added** | Look back at personal notes and additions to discuss with the care team. |
| **Connected records** | See which sources are connected, when records were last updated and which records could be retrieved. |

</details>

<img src="docs/guide/bars/rule.svg" width="100%" height="2" alt="">

<img src="docs/guide/bars/r1-sub.svg" width="72" height="6" alt="">

### 3. Prepare for your next visit

![Read my story shows how treatment and test results changed for one condition. Save for my visit keeps a question beside its record without sending it. With any teaching patient, choose and preview what to share by QR code, link or printout. Each link requires a six-digit passcode.](docs/guide/prepare-visit.png)

<img src="docs/guide/bars/r2.svg" width="100%" height="10" alt="">

## Requirement 2 — FHIR data retrieval and use

FHIR organizes health information into records called *resources*. The app requests 12 main resource types to build the timeline and side panel. Four of them describe different parts of a medication history.

<img src="docs/guide/bars/r2-sub.svg" width="72" height="6" alt="">

### Four places the same medicine can show up and disagree

![Eleanor's furosemide in four records, like a pharmacist's medication reconciliation. The doctor's order (MedicationRequest) says 40 mg, 1 tablet twice a day, written May 5, 2024. The pharmacy's fill history (MedicationDispense) shows the last fill on Oct 22, 2026, a 90-day supply. What the patient says (MedicationStatement): Eleanor answers 1 tablet once a day, like her old bottle. What the care team gave (MedicationAdministration): a 40 mg IV furosemide injection in the hospital on May 1, 2024. Why it matters: the order says twice a day but Eleanor says once a day, and a fill shows she picked it up, not how she takes it. The app brings all four together so the difference becomes a question for her next visit.](docs/guide/medication-resources.png)

<details open>
<summary><img src="docs/guide/bars/r2-details.svg" height="22" alt=""> <strong>Explore all 12 FHIR resources and where they appear in the app</strong></summary>

<table>
  <thead>
    <tr><th align="left" width="238">FHIR resource</th><th align="left" width="58%">Used for</th></tr>
  </thead>
  <tbody>
    <tr>
      <td><code>Patient</code></td>
      <td>Identifies the patient shown in the timeline header.</td>
    </tr>
    <tr>
      <td><code>Condi&#8203;tion</code></td>
      <td>Shows diagnoses and changes over time.</td>
    </tr>
    <tr>
      <td><code>Medi&#8203;cation&#8203;Request</code></td>
      <td>Shows what was prescribed, the order status, directions and dates.</td>
    </tr>
    <tr>
      <td><code>Medi&#8203;cation&#8203;Statement</code></td>
      <td>Shows what someone reported taking, when available, separately from the prescription.</td>
    </tr>
    <tr>
      <td><code>Medi&#8203;cation&#8203;Dispense</code></td>
      <td>Shows when a pharmacy dispensed a medicine (timeline and last-fill dates; not shared as a list).</td>
    </tr>
    <tr>
      <td><code>Medi&#8203;cation&#8203;Admin&#8203;istration</code></td>
      <td>Shows when the care team gave a medicine, such as an infusion or injection (shared as <strong>Infusions and injections given</strong>).</td>
    </tr>
    <tr>
      <td><code>Allergy&#8203;Intol&#8203;erance</code></td>
      <td>Lists allergies and reported reactions.</td>
    </tr>
    <tr>
      <td><code>Obser&#8203;vation</code></td>
      <td>Tracks lab results, blood pressure and other readings.</td>
    </tr>
    <tr>
      <td><code>Encoun&#8203;ter</code></td>
      <td>Shows hospital stays, urgent care visits and office visits.</td>
    </tr>
    <tr>
      <td><code>Immuni&#8203;zation</code></td>
      <td>Lists recorded vaccines.</td>
    </tr>
    <tr>
      <td><code>Proce&#8203;dure</code></td>
      <td>Shows tests and procedures that were performed.</td>
    </tr>
    <tr>
      <td><code>Diag&#8203;nostic&#8203;Report</code></td>
      <td>Shows findings and conclusions from reports.</td>
    </tr>
  </tbody>
</table>

</details>

<img src="docs/guide/bars/rule.svg" width="100%" height="2" alt="">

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
<summary><img src="docs/guide/bars/r2-code.svg" height="22" alt=""> <strong>Show code · Patient ID checks, pagination and result filtering</strong></summary>

**In the code.** The app verifies the patient ID before building each search. ([assets/start.js, lines 123–134](https://github.com/qrx1239/Health_Through_Time/blob/6184bbbc9de3b1f319b89b2f84e16451cfbb1bb8/assets/start.js#L123-L134))

```js
const patient = await fhirRead(()=>client.patient.read({signal}));
if (!patient?.id || patient.id !== client.patient.id) throw new Error('The patient record did not match the selected patient. Please sign in again.');
// …
const query = new URLSearchParams({patient: client.patient.id, _count: '100'});
if (type === 'MedicationRequest' || type === 'MedicationStatement' || type === 'MedicationDispense' || type === 'MedicationAdministration') query.set('_include', type+':medication');
const search=()=>fhirRead(()=>client.request({url:type+'?'+query,signal},{flat:true,pageLimit:0}));
```

The result filter checks patient ownership and excludes draft prescriptions. ([assets/start.js, lines 143–144](https://github.com/qrx1239/Health_Through_Time/blob/6184bbbc9de3b1f319b89b2f84e16451cfbb1bb8/assets/start.js#L143-L144))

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

[![Sign-in demo showing patient selection, read-only approval and the timeline for fictional patient Eleanor Smith](docs/SMART-sign-in.gif)](https://qrx1239.github.io/Health_Through_Time/docs/SMART-sign-in.mp4)

[Watch the full-size video](https://qrx1239.github.io/Health_Through_Time/docs/SMART-sign-in.mp4) · 18 seconds · Silent with captions

<img src="docs/guide/bars/r3-sub.svg" width="72" height="6" alt="">

### How the sign-in code works

#### 1. Why do you choose a patient only once?

The app includes Eleanor Smith’s patient ID in the server address. The sandbox uses that ID to skip its second patient picker.

<details open>
<summary><img src="docs/guide/bars/r3-code.svg" height="22" alt=""> <strong>Show code · Build the server address</strong></summary>

[launch.html, lines 189–197](https://github.com/qrx1239/Health_Through_Time/blob/6184bbbc9de3b1f319b89b2f84e16451cfbb1bb8/launch.html#L189-L197) passes the selected ID to [authorize.js, lines 5–13](https://github.com/qrx1239/Health_Through_Time/blob/6184bbbc9de3b1f319b89b2f84e16451cfbb1bb8/assets/authorize.js#L5-L13). The part in braces represents the encoded launch options.

```text
https://launch.smarthealthit.org/v/r4/sim/{encoded-launch-options}/fhir
```

The SMART library finds the sign-in and token endpoints by checking `.well-known/smart-configuration`. If discovery fails, it checks the server’s FHIR capability statement.

</details>

<img src="docs/guide/bars/rule.svg" width="100%" height="2" alt="">

#### 2. What happens when you select “Approve”?

The sandbox grants **read-only access** to the approved records, such as prescriptions, allergies and lab results. The app cannot edit Eleanor’s chart.

<details open>
<summary><img src="docs/guide/bars/r3-code.svg" height="22" alt=""> <strong>Show code · Request read access</strong></summary>

[authorize.js, lines 15–20](https://github.com/qrx1239/Health_Through_Time/blob/6184bbbc9de3b1f319b89b2f84e16451cfbb1bb8/assets/authorize.js#L15-L20) calls `authorize()` to start sign-in. The `scope` line is abbreviated here.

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

Each permission is called a *scope*. In [authorize.js L17](https://github.com/qrx1239/Health_Through_Time/blob/6184bbbc9de3b1f319b89b2f84e16451cfbb1bb8/assets/authorize.js#L17), `launch/patient` asks for the selected patient’s ID. The scopes `openid` and `fhirUser` ask who signed in. The remaining scopes request read access to the record types in [Requirement 2](#requirement-2--fhir-data-retrieval-and-use).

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

The sandbox may grant fewer permissions. **Record availability** shows whether access was denied, a request failed or a search found no records. Other results remain visible.

</details>

<img src="docs/guide/bars/rule.svg" width="100%" height="2" alt="">

#### 3. How does the app know it has the right chart?

After approval, the sandbox sends you back to the app. The app checks that the patient ID in the returned chart matches the ID from sign-in. **If either ID is missing or they differ, the timeline stays closed.**

<details open>
<summary><img src="docs/guide/bars/r3-code.svg" height="22" alt=""> <strong>Show code · Finish sign-in and check the patient</strong></summary>

[start.js, lines 251–262](https://github.com/qrx1239/Health_Through_Time/blob/6184bbbc9de3b1f319b89b2f84e16451cfbb1bb8/assets/start.js#L251-L262) calls `ready()` to complete sign-in. The library checks that `state` matches the original request and exchanges a short-lived authorization code for a temporary access token.

```js
try { client = await FHIR.oauth2.ready(); }
```

[start.js, lines 122–126](https://github.com/qrx1239/Health_Through_Time/blob/6184bbbc9de3b1f319b89b2f84e16451cfbb1bb8/assets/start.js#L122-L126) uses `client.patient.read()` to check the chart. Only then does [client.request()](https://github.com/qrx1239/Health_Through_Time/blob/6184bbbc9de3b1f319b89b2f84e16451cfbb1bb8/assets/start.js#L128-L146) retrieve the permitted records for the timeline.

</details>

<img src="docs/guide/bars/rule.svg" width="100%" height="2" alt="">

<img src="docs/guide/bars/r3-sub.svg" width="72" height="6" alt="">

### SMART settings in the code

The app supplies these settings automatically. Select a setting to see the exact lines in the project.

| Setting | App value | What it does |
| :--- | :--- | :--- |
| [Launch&nbsp;type](https://github.com/qrx1239/Health_Through_Time/blob/6184bbbc9de3b1f319b89b2f84e16451cfbb1bb8/assets/authorize.js#L3-L10) | `3` (patient standalone) | Tells the R4 sandbox how to start. The app includes the patient ID and skips a second patient picker. |
| [FHIR&nbsp;server](https://github.com/qrx1239/Health_Through_Time/blob/6184bbbc9de3b1f319b89b2f84e16451cfbb1bb8/assets/authorize.js#L11-L13) | `iss: sandboxIss` | Gives the SMART library the server address for this launch. |
| [Client&nbsp;ID](https://github.com/qrx1239/Health_Through_Time/blob/6184bbbc9de3b1f319b89b2f84e16451cfbb1bb8/assets/authorize.js#L16) | `my_web_app` | Identifies Health Through Time™ to the sandbox. |
| [Client&nbsp;secret](https://github.com/qrx1239/Health_Through_Time/blob/6184bbbc9de3b1f319b89b2f84e16451cfbb1bb8/assets/authorize.js#L15-L20) | None | A browser app cannot keep an app secret private. |
| [Redirect&nbsp;URI](https://github.com/qrx1239/Health_Through_Time/blob/6184bbbc9de3b1f319b89b2f84e16451cfbb1bb8/assets/authorize.js#L18) | `index.html` | Sends the browser back to the [app’s return page](https://qrx1239.github.io/Health_Through_Time/index.html) after authorization. |
| [Client&nbsp;library](https://github.com/qrx1239/Health_Through_Time/blob/6184bbbc9de3b1f319b89b2f84e16451cfbb1bb8/index.html#L14) | `fhirclient` 3.0.1 | Loads from jsDelivr, handles sign-in and sends the access token with authorized FHIR requests. |

<details>
<summary><img src="docs/guide/bars/r3-details.svg" height="22" alt=""> <strong>How the library protects the sign-in code</strong></summary>

The [SMART launch rules](https://hl7.org/fhir/smart-app-launch/app-launch.html) require the return address to match a registered address. When the server advertises `S256`, the library uses Proof Key for Code Exchange (PKCE). It sends a hash of a one-time random value at sign-in and the original value when requesting the token. Someone with only the authorization code lacks that value.

</details>

<img src="docs/guide/bars/rule.svg" width="100%" height="2" alt="">

<details open>
<summary><img src="docs/guide/bars/r3-details.svg" height="22" alt=""> <strong>Teaching patient setup, Riverbend Clinic and record refresh</strong></summary>

**Restoring a teaching patient.** Before sign-in, [launch.html L112–148](https://github.com/qrx1239/Health_Through_Time/blob/6184bbbc9de3b1f319b89b2f84e16451cfbb1bb8/launch.html#L112-L148) checks `GET https://r4.smarthealthit.org/Patient/{id}`. Only a missing patient (`404` or `410`) triggers a `POST` of that patient’s FHIR transaction bundle to `https://r4.smarthealthit.org`. This setup is separate from read-only chart access. Other sandbox patients skip it.

**Connecting Riverbend Clinic.** For the complex care teaching patient, the app [matches the synthetic ID, official name and birth date](https://github.com/qrx1239/Health_Through_Time/blob/6184bbbc9de3b1f319b89b2f84e16451cfbb1bb8/assets/record-sources.js#L11-L35) before offering a second record. Riverbend uses a [sample file](assets/cases/riverbend.json), so you sign in only once. Switch between timelines or choose records from both for one summary. The connection survives a reload until you remove it or sign out.

**Refreshing records.** [Refresh records](https://github.com/qrx1239/Health_Through_Time/blob/6184bbbc9de3b1f319b89b2f84e16451cfbb1bb8/assets/app.js#L932-L1004) checks the selected source. If a reviewed prescription or allergy changes, the app asks before clearing the affected answers. If the refresh fails, earlier records stay visible with a warning. The retrieval date shows when the app fetched the records. The summary date shows when you created the shared copy.

</details>

<img src="docs/guide/bars/rule.svg" width="100%" height="2" alt="">

[View the sequence diagram](#sequence-diagram)

<img src="docs/guide/bars/r4.svg" width="100%" height="10" alt="">

## Requirement 4 — Accurate and understandable information

Read the timeline from left to right. Find a medication change, then look above and below it for visits and test results around the same date. Select an item in the app for details.

| Symbols&nbsp;on&nbsp;your&nbsp;health&nbsp;timeline | What to look for |
| :--- | :--- |
| <img src="docs/timeline/visit.png" width="36" align="middle" alt="">&nbsp;**Visit** | Check the visit type, date and reason, if recorded. |
| <img src="docs/timeline/milestone.png" width="36" align="middle" alt="">&nbsp;**Condition&nbsp;milestone** | See what changed, when it was recorded and what the care team wrote. |
| <img src="docs/timeline/supply.png" width="36" align="middle" alt="">&nbsp;**Supply&nbsp;or&nbsp;reported&nbsp;use**<br><img src="docs/timeline/stopped.png" width="36" align="middle" alt="">&nbsp;**Stopped&nbsp;medicine** | The gray bar marks a medicine that was discontinued or that you reported stopping. Select a medication bar to review the prescription directions and record how you take the medicine. |
| <img src="docs/timeline/directions.png" width="36" align="middle" alt="">&nbsp;**Directions&nbsp;changed**<br><img src="docs/timeline/review.png" width="36" align="middle" alt="">&nbsp;**Needs&nbsp;your&nbsp;review** | Check what changed in the directions or which item needs your review. The legend also identifies orders and doses given when those markers appear. |
| <img src="docs/timeline/high.png" width="36" align="middle" alt="">&nbsp;**Above&nbsp;normal**<br><img src="docs/timeline/normal.png" width="36" align="middle" alt="">&nbsp;**Normal**<br><img src="docs/timeline/low.png" width="36" align="middle" alt="">&nbsp;**Below&nbsp;normal**<br><img src="docs/timeline/varies.png" width="36" align="middle" alt="">&nbsp;**Range&nbsp;varies**<br><img src="docs/timeline/trend.png" width="36" align="middle" alt="">&nbsp;**Results&nbsp;over&nbsp;time** | Select a lab result or vital sign to see the date, value, units and available reference range. The line connects comparable readings. |
| <img src="docs/timeline/report.png" width="36" align="middle" alt="">&nbsp;**Test&nbsp;with&nbsp;a&nbsp;report**<br><img src="docs/timeline/no-report.png" width="36" align="middle" alt="">&nbsp;**Test,&nbsp;no&nbsp;report&nbsp;found**<br><img src="docs/timeline/procedure.png" width="36" align="middle" alt="">&nbsp;**Procedure** | Select a test or procedure to see the recorded details and any findings. An outlined report means the test took place, but the app couldn’t find a report. |
| <img src="docs/timeline/patient.png" width="36" align="middle" alt="">&nbsp;**Patient&nbsp;entry** | Compare what you added with what your care team recorded. |

<img src="docs/guide/bars/r4-sub.svg" width="72" height="6" alt="">

### What the record can explain

A **condition milestone** can show a change in cancer stage, rheumatoid arthritis activity or heart failure symptom class. For heart failure, **Improved**, **Worse** or **No change** appears alongside an explanation of how symptoms affect daily activities.

> **Did a test result lead to a prescription change?** Timing alone can’t tell you why a prescription changed. Look for the reason in the care team’s note and ask about any **Suggested connection**.

<img src="docs/guide/bars/r4-sub.svg" width="72" height="6" alt="">

### Reading prescriptions and reported use

An **Active** order tells you what was prescribed. You can record what you take at home separately. These examples use fictional records.

<table>
<tr>
<td width="33%" valign="middle"><img src="docs/records-differ.png" width="100%" alt="Atorvastatin 40 mg is active in the SMART FHIR sandbox and stopped at Riverbend Clinic. The patient can answer yes, no or not sure."></td>
<td valign="middle">
<h4>Two clinics disagree about atorvastatin</h4>
<p><b>What the records say</b><br>The SMART FHIR sandbox lists atorvastatin 40 mg as <b>Active</b>. Riverbend Clinic lists it as <b>Stopped</b>. The app shows both under <b>Medication records differ</b>.</p>
<p><b>What you can do</b><br>Choose <b>Yes, taking</b>, <b>No, not taking</b> or <b>Not sure</b>. You can also describe how you take it. Confirm the plan with your care team. Your answer leaves both clinics’ records unchanged.</p>
<p><b>What the clinician sees</b><br>If you share the current medicine, the summary flags the disagreement once and leaves out the stopped order.</p>
</td>
</tr>
</table>

#### Two medicines share an ingredient

The app shows **macitentan** and **Opsynvi** together because both contain macitentan. You answer once for the pair. You can select either medicine, both, neither or **Not sure**.

<img src="docs/same-ingredient.png" width="690" alt="The patient reports taking macitentan alone. The app points out that Opsynvi also contained tadalafil and suggests asking the care team about it.">

#### Other medication details to check

| What you see | What it means |
| :--- | :--- |
| **Different&nbsp;strengths** | Aspirin 81 mg and aspirin 325 mg stay on separate rows so you can compare the orders. |
| **Review&nbsp;flags** | The record details and shared summary flag possible duplicates, including brand and generic versions, as well as shared ingredients and conflicting directions. |
| **Red&nbsp;last-fill&nbsp;date** | Available fills suggest a possible gap. The medicine may appear under **Overdue refill** or another review group. Active prescriptions show the last fill and an estimate of when the supply may run out when the days of supply are reliable. |

<details>
<summary><img src="docs/guide/bars/r4-details.svg" height="22" alt=""> <strong>How to read order statuses and dates</strong></summary>

The medication list and record details use **Active**, **Paused**, **Finished**, **Stopped**, **Cancelled before starting** and **Unknown**. Order details include the original code when available, such as **Paused (on-hold)**. Complete order dates use **MM/DD/YYYY**.

Missing or unfamiliar statuses never count as active. Reported use has its own labels, such as **Use unknown**. If one clinic lists an active order and another lists it as stopped, finished, cancelled or paused, the app shows both statuses for review.

</details>

<img src="docs/guide/bars/rule.svg" width="100%" height="2" alt="">

<details>
<summary><img src="docs/guide/bars/r4-details.svg" height="22" alt=""> <strong>How the app groups prescriptions and saves answers</strong></summary>

- **Current medicines.** The app checks the care setting and order type. It skips drafts, entries marked in error and instructions not to perform an order. For a patient who has died, it shows records on file without asking about current use.
- **Matching orders.** The app groups orders by RxNorm code and strength when available. Otherwise, it matches names while ignoring capitalization and extra spaces, keeping the first display name.
- **Comparing ingredients.** The app uses RxNorm ingredient and strength data when available to compare brands and generics. It checks for shared base ingredients across strengths and lists every ingredient in combination products, including extended-release medicines.
- **One answer for a pair.** The browser saves the answer for medicines that share an ingredient. It appears on both cards and in the International Patient Summary (IPS) `MedicationStatement` note.

</details>

<img src="docs/guide/bars/rule.svg" width="100%" height="2" alt="">

<img src="docs/guide/bars/r4-sub.svg" width="72" height="6" alt="">

### Comparing lab results

| Where&nbsp;to&nbsp;look | What the app shows |
| :--- | :--- |
| **Timeline** | Before drawing a line, the app compares units, reference ranges, methods and sources. It explains why it keeps some results separate, such as a reading with missing units or a result that may change. |
| **Shared&nbsp;summary** | Each clinic’s latest result for each test appears with its date, source and **High**, **Low** or **Normal** flag when a range is available. **Preliminary** means the result may change. Older selected results remain in the structured data. |

<img src="docs/guide/bars/r4-sub.svg" width="72" height="6" alt="">

### When something seems to be missing

<table>
<tr>
<td width="38%" valign="middle"><img src="docs/record-availability.png" width="100%" alt="Record availability shows 17 prescriptions and zero vaccine records returned."></td>
<td valign="middle">
<h4>Check what the app received</h4>
<p><b>1. Check the timeline.</b><br>Choose <b>All time</b> and make sure the relevant rows are visible. A blank row or missing report alone can’t tell you whether a visit or test took place.</p>
<p><b>2. Open Record availability.</b><br>Each request shows a plain name and its FHIR resource, such as <b>Prescriptions (MedicationRequest)</b>. Here, the clinic returned 17 prescriptions and zero vaccine records. The patient may still have received vaccines.</p>
<p><b>3. Look for a notice at the top.</b><br>If a request failed, the notice names the missing information, such as lab results and vital signs. Condition cards show <b>Couldn't load</b>.</p>
</td>
</tr>
</table>

#### How to interpret allergy records

| What&nbsp;the&nbsp;record&nbsp;shows | What you can conclude |
| :--- | :--- |
| **No&nbsp;known&nbsp;allergies** | The clinic explicitly documented this. A note about drug allergies alone says nothing about food or other allergies. |
| **No&nbsp;entries&nbsp;returned** | The search succeeded but found no entries. That alone doesn’t confirm the patient has no allergies. |
| **Couldn't load** | The request failed. The app could not check the allergy history. |

The allergy view, record details and shared summary distinguish these cases and flag incomplete or conflicting records.

<details open>
<summary><img src="docs/guide/bars/r4-code.svg" height="22" alt=""> <strong>Show code · How the app checks permission to read records</strong></summary>

The app checks granted scopes before searching. If the server omits the scope list, the app attempts all record types. ([assets/fhir-data.js, lines 788–794](https://github.com/qrx1239/Health_Through_Time/blob/6184bbbc9de3b1f319b89b2f84e16451cfbb1bb8/assets/fhir-data.js#L788-L794))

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

**Use fictional information only.** This classroom demo includes three sandbox teaching patients, a [sample Riverbend Clinic file](assets/cases/riverbend.json) and a public sharing service. It helps patients prepare questions and does not provide medical advice.

<img src="docs/guide/bars/r5-sub.svg" width="72" height="6" alt="">

### How long your work is kept

The app reads your records but never changes them. Your work is kept until you sign out. If you choose, medication and allergy answers can be saved in your browser for next time.

![Work is kept until you sign out, 15 minutes pass with no activity or you close the tab. If you choose, medication and allergy answers, dose changes and medicines you add are saved in this browser for up to 90 days. The clinic’s record never changes, and shared links stay active after sign-out.](docs/guide/work-kept.png)

<table>
<tr>
<td width="50%" valign="top"><img src="docs/privacy/remember.png" width="100%" alt="Remember my answers on this device is unchecked. The app warns against using it on a shared or public computer."><p><b>Choosing to remember answers.</b> Leave this off on a shared or public computer.</p></td>
<td width="50%" valign="top"><img src="docs/privacy/idle.png" width="100%" alt="Still here? The 60-second warning offers Stay signed in and Sign out now."><p><b>The 1-minute warning.</b> Choose <b>Stay signed in</b> or the app signs you out at 15 minutes. Sign out of your health portal separately.</p></td>
</tr>
</table>

<details>
<summary><img src="docs/guide/bars/r5-details.svg" height="22" alt=""> <strong>Details for each saved item</strong></summary>

| Saved&nbsp;item&nbsp;and&nbsp;app&nbsp;control | Default behavior in this tab |
| :--- | :--- |
| **Medication&nbsp;review**<br><img src="docs/privacy/meds.png" width="198" alt="Medications"> | Answers and dose edits survive a reload. **Refresh** keeps reviews for unchanged medicines.<br><img src="docs/privacy/refresh.png" width="67" alt="Refresh"> |
| **Allergy&nbsp;review**<br><img src="docs/privacy/allergies.png" width="198" alt="Allergies"> | Answers stay with the selected patient until sign-out. |
| **Connected&nbsp;records**<br><img src="docs/privacy/connected.png" width="139" alt="See connected records"> | The app remembers the Riverbend connection and reloads the sample file as needed. Disconnecting or signing out clears the connection. |
| **Timeline&nbsp;preferences**<br><img src="docs/privacy/build.png" width="186" alt="Build my own timeline"> | Named views and condition preferences stay with the selected patient until sign-out. |
| **Visit&nbsp;draft**<br><img src="docs/privacy/visit.png" width="194" alt="Questions for my next visit"> | Questions, concerns and selected records stay here until sign-out. To remove them sooner, choose **Clear visit draft** and confirm. |

If authorization expires while you’re using the app, signing in again preserves your work in this tab.

</details>

<img src="docs/guide/bars/rule.svg" width="100%" height="2" alt="">

<details open>
<summary><img src="docs/guide/bars/r5-code.svg" height="22" alt=""> <strong>Show code · How the inactivity timer works</strong></summary>

The warning appears one minute before sign-out. Only user activity resets the timer. ([assets/privacy.js, line 4](https://github.com/qrx1239/Health_Through_Time/blob/6184bbbc9de3b1f319b89b2f84e16451cfbb1bb8/assets/privacy.js#L4) and [lines 168–176](https://github.com/qrx1239/Health_Through_Time/blob/6184bbbc9de3b1f319b89b2f84e16451cfbb1bb8/assets/privacy.js#L168-L176))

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

<img src="docs/privacy/share.png" width="250" alt="Share my health information">

> **Shared links stay active after sign-out.** To withdraw a link, open **Manage links** in the same tab, choose **Stop sharing** and confirm before signing out or closing the tab.

| Step&nbsp;and&nbsp;sharing&nbsp;control | What happens |
| :--- | :--- |
| **1. Choose**<br><img src="docs/privacy/next-check.png" width="250" alt="Next: Check what you're sharing"> | Select topics or individual records by clinic. Under **Your questions**, check any saved questions you want to include. Open **Review record details** to see warnings or print without creating a link. |
| **2. Check**<br><img src="docs/privacy/looks-right.png" width="217" alt="Looks right · Create my link"> | Review the summary sheet by clinic, then check your questions and the **Not included** list. Select **Change** to return to that topic. |
| **3. Share**<br><img src="docs/privacy/copy.png" width="184" alt="Copy link"> | Choose how long the link should work and select **Create my link**. The browser encrypts the selected FHIR records and narrative before sending the snapshot to `api.vaxx.link`. Every link requires a random **6-digit passcode**. The patient says it out loud to the recipient. The QR code and link contain the decryption key but never the passcode. The service locks the link after five wrong tries. Refreshing your timeline leaves the snapshot unchanged. |
| **Stop&nbsp;sharing**<br><img src="docs/privacy/manage.png" width="248" alt="Manage links (1 active)"><br><img src="docs/privacy/stop.png" width="105" alt="Stop sharing"> | Patients can request that sharing be stopped. The demo cannot independently verify expiration or revocation. Previously saved copies and printouts remain available. Signing out or closing the tab removes the sharing controls. |

<details>
<summary><img src="docs/guide/bars/r5-details.svg" height="22" alt=""> <strong>What the shared document includes and leaves out</strong></summary>

- **Included.** The document preserves clinical values and includes selected visit questions as text. **Problems** shows the most recent record for each selected diagnosis.
- **Left out.** The app excludes source patient IDs, references to unselected records, chart notes, attachments, extensions and the SMART access token. It replaces references between selected records with identifiers local to the document.
- **Printed copies.**<br><img src="docs/privacy/print.png" width="141" alt="Print summary"><br> A warning on the printout explains that it cannot be withdrawn.

</details>

<img src="docs/guide/bars/rule.svg" width="100%" height="2" alt="">

<img src="docs/guide/bars/r5-sub.svg" width="72" height="6" alt="">

### How the app protects credentials and uses external services

The app uses two National Library of Medicine services. The app leaves patient identifiers and SMART access tokens out of these requests. The screenshots show where you review or add medicines. The services work in the background.

| Service&nbsp;and&nbsp;app&nbsp;control | What the app sends | Why |
| :--- | :--- | :--- |
| **RxNav**<br><img src="docs/privacy/meds.png" width="175" alt="Medications"> | RxNorm codes | Compare brand and generic medicines and check for shared ingredients. If RxNav is unavailable, the app keeps its existing medication matching and skips the ingredient check. |
| **RxTerms**<br><img src="docs/privacy/addmed.png" width="175" alt="Add a medication"> | Words you type into the medicine search | Find a medicine to add to your list. |

<details>
<summary><img src="docs/guide/bars/r5-details.svg" height="22" alt=""> <strong>How the app handles credentials and checks libraries</strong></summary>

- **Credentials.** The browser app has no client secret. The repository contains no live tokens, passwords or private keys.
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

1. **Choose.** Open **Share my health information**. Check a topic to include the whole category, or use **Choose** to pick individual records. If two clinics are connected, each clinic's topics are listed under its own name. **Infusions and injections given** covers doses given in an office, infusion center or hospital. **Hospital stays and visits** groups encounters by care setting.
2. **Add a question if you like.** Under **My questions for the visit**, type a question and press Enter or **+ Add**. New questions start checked and also appear in **Questions for my next visit**. Uncheck a question to keep it out of the summary.
3. **Check.** Select **Next: Check what you're sharing →**. Verify the name and birth date. The sheet lists every selected item and question. **Not included** lists available topics you left out. Use **Change** to edit a topic.
4. **Share.** Select **Looks right · Create my link →**. Pick **24 hours** (the default), **7 days** or **30 days**. Only **Create my link** sends the encrypted summary to the demo service.
5. **Say the passcode out loud.** The recipient scans the QR code and enters the six digits shown beneath it. The passcode is separate from the QR code and link. After five wrong tries the service locks the link. Use **Open shared summary** to try the recipient view, or **Copy link** to share the same snapshot. Reopen sharing in the same signed-in tab to find active codes under **Manage links**.
6. **Print if needed.** Select **Print summary** for a clean printout. When a link exists, the QR code and expiration print at the top of page 1. The passcode stays off the printout.

</details>

<img src="docs/guide/bars/rule.svg" width="100%" height="2" alt="">

> **Need to correct a summary?** Open **Manage links** and stop the earlier link before signing out or closing the tab. Review the corrected preview and create a new link. A replacement alone leaves the earlier link active.

<img src="docs/guide/bars/r6-sub.svg" width="72" height="6" alt="">

### What the recipient sees

At check-in, the clinician opens a dated **International Patient Summary (IPS)**. In this fictional example, the patient’s question and medication list point to the same issue.

![The patient asks whether to keep taking atorvastatin because Riverbend says it was stopped. The prescription says 40 mg once daily. The patient reports no. The clinician is asked to confirm whether the medicine should have been stopped.](docs/Check-in-example.png)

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

The two metformin orders appear together under **Possible duplicates**. The clinician can compare the patient’s answers with each clinic’s prescription, then review allergies, active problems, lab results, procedures and visits.

[![Two-clinic IPS showing six medications flagged for review, five with no discrepancies found and a separate table for infusions and injections.](docs/ips-everything.png)](docs/ips-everything.png)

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

This illustration uses fictional records to show duplicate medicines, an overdue refill and differences between the patient’s account and the allergy list. At the bottom, compare four ways an empty section can appear, including the difference between unavailable records and a documented **No known allergies** entry.

<details>
<summary><img src="docs/guide/bars/r6-details.svg" height="22" alt=""> <b>Show the illustration</b> (made-up records)</summary>
<br>

[![Illustrated IPS with medication and allergy review flags, followed by examples of information left out, records unavailable, no matches found and no known allergies.](docs/summary-situations.png)](docs/summary-situations.png)

</details>

<img src="docs/guide/bars/rule.svg" width="100%" height="2" alt="">

[Back to IPS examples](#international-patient-summary-ips-examples)

<img src="docs/guide/bars/r6-sub.svg" width="72" height="6" alt="">

### How to read the labels

- **✓ Yes** means the patient confirmed taking the medicine in the app.
- **⚠ Needs clinician review** flags possible duplicates, differing doses or directions, medicines the patient may have stopped, overdue refills and uncertain or missing answers.
- **✓ No discrepancies found** means the app found nothing to flag. A clinician may still need to review these medicines.

<details>
<summary><img src="docs/guide/bars/r6-details.svg" height="22" alt=""> <strong>Why a section might be empty</strong></summary>

- **Not included in this summary** means the patient left the section out.
- **No intolerances found in the shared records** means the search succeeded and returned no matches.
- **A warning about missing records** means a request failed. The app could not confirm what was on file.

</details>

<img src="docs/guide/bars/rule.svg" width="100%" height="2" alt="">

<details>
<summary><img src="docs/guide/bars/r6-details.svg" height="22" alt=""> <strong>Clinical tables, dates and color key</strong></summary>

In the colon cancer example, the patient included vaccinations and left out allergies.

The summary includes the patient’s name, date of birth when available, selected records and any questions they included. Retrieval dates appear when available. The summary warns about incomplete or outdated information. Refreshing the timeline won’t change an existing snapshot.

- **Medications.** Each row shows the medicine, latest directions, patient’s answer, last recorded fill or clinic dose, and source. Past prescriptions stay on the timeline and out of the shared summary.
- **Infusions and injections given.** A separate table shows the most recent dose and the first and last administration dates for each medicine given in an office, infusion center or hospital.
- **Allergies and intolerances.** Separate tables show reaction, severity, clinical and verification status, source, recorded date, patient review and any follow-up needed. Reviews can say **Agrees**, **Disagrees**, **Unsure** or **Not reviewed**. Recorded criticality appears as **Risk** with **High**, **Low** or **Unable to assess**. Only high risk appears in red.
- **Problems, procedures and immunizations.** Problems show when they started and who recorded them. Procedures and vaccines appear oldest first. Vaccines added by the patient say **Patient stated in app**.
- **Hospital stays and visits.** Encounters are grouped by care setting, including hospital stays, emergency and urgent care, and office visits.
- **Color and text.** Red marks high-risk allergies, high lab results, possible refill gaps and the clinician review warning. Green marks patient confirmations and normal results. Blue marks low results. Written labels keep the summary readable in black and white.

</details>

<img src="docs/guide/bars/rule.svg" width="100%" height="2" alt="">

<img src="docs/guide/bars/r6-sub.svg" width="72" height="6" alt="">

### How the app builds the summary

The app creates a FHIR document with three required sections — **Medication Summary**, **Allergies and Intolerances**, and **Problems**. It links patient answers to prescriptions and encrypts the snapshot before uploading it.

<details open>
<summary><img src="docs/guide/bars/r6-code.svg" height="22" alt=""> <strong>View both code examples</strong></summary>

#### Linking the patient’s answer to the prescription

A separate `MedicationStatement` identifies the patient as the source of each answer and links it to the original prescription when available. ([assets/health-link.js, lines 444–452](https://github.com/qrx1239/Health_Through_Time/blob/6184bbbc9de3b1f319b89b2f84e16451cfbb1bb8/assets/health-link.js#L444-L452))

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

The browser sends the passcode to the demo service when creating the link. The SMART Health Link flag `P` tells the viewer to ask for it. The passcode stays out of the QR code, URL and IPS document. The app keeps it in the tab’s active link list in `sessionStorage` and removes it when sharing stops, the link expires or the patient signs out. Signing out leaves existing links active.

#### Encrypting the snapshot

The browser generates a fresh encryption key for each summary. The key travels in the QR code or link and stays out of the upload. ([assets/health-link.js, lines 720–722](https://github.com/qrx1239/Health_Through_Time/blob/6184bbbc9de3b1f319b89b2f84e16451cfbb1bb8/assets/health-link.js#L720-L722))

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
<td width="33%" valign="top"><img src="docs/guide/check-tests.png" width="164" alt="All automated tests passed"><p>The latest run passed all 282 tests, including checks for FHIR mapping, medication review, sharing, privacy and sign-in.</p></td>
<td width="33%" valign="top"><img src="docs/guide/check-files.png" width="153" alt="4 teaching files validated"><p>The HL7 FHIR R4 Validator found zero errors in the three teaching records and the Riverbend sample.</p></td>
<td width="34%" valign="top"><img src="docs/guide/check-ips.png" width="141" alt="3 summaries validated"><p>All three patients’ summaries passed HL7 IPS profile validation with terminology checking enabled and zero errors.</p></td>
</tr>
</table>

<img src="docs/guide/bars/rx-sub.svg" width="72" height="6" alt="">

### Phone emulation and desktop testing

<table>
<tr>
<td width="31%" valign="middle"><img src="docs/guide/iPhone-timeline.png" width="100%" alt="Portrait test showing the fictional patient Maya Reyes, sharing controls and timeline filters."></td>
<td valign="middle"><img src="docs/guide/iPhone-timeline-wide.png" width="100%" alt="Landscape test of the same teaching record with the patient and sharing buttons side by side."><p><b>iPhone 13 emulation in Playwright</b></p>These screenshots show the same fictional patient in portrait and landscape during an earlier WebKit test. A physical iPhone was not used.</td>
</tr>
</table>

For all three teaching patients, testing covered sign-in, medication review, visit questions, sharing, printing and recovery after sign-in expired. Playwright ran WebKit, the browser engine behind Safari, in both phone orientations and a desktop window.

<img src="docs/guide/bars/rx-sub.svg" width="72" height="6" alt="">

### Accessibility and additional test cases

- **Keyboard and screen reader.** A manual VoiceOver check on a Mac confirmed that users could sign in, explore the timeline and share a summary using the keyboard and spoken labels.
- **Automated accessibility scan.** A WCAG 2.1 AA scan reported no issues on the welcome page, launch page, timeline or sharing screen.

<details>
<summary><img src="docs/guide/bars/rx-details.svg" height="22" alt=""> <strong>Which other patients and situations were tested?</strong></summary>

Regular SMART sandbox records included a 9-week-old baby, a patient who had died, a patient over 100 and a record with more than 600 lab results and vital signs. Additional checks covered a failed record request, expired authorization, dates in a US time zone, phone layouts and 200% zoom.

</details>

<img src="docs/guide/bars/rule.svg" width="100%" height="2" alt="">

[Browse the automated tests](tests) · Run locally with `npm test`

<img src="docs/guide/bars/rx.svg" width="100%" height="10" alt="">

## Future Improvements

The classroom demo uses fictional records and a public sharing service. The changes below would help prepare it for clinical use.

![Three proposals for clinical use. Full text follows in the expandable sections.](docs/guide/priorities.png)

<details>
<summary><img src="docs/guide/bars/rx-details.svg" height="22" alt=""> <strong>Connecting clinics · EHR registration, SMART permissions and chart updates</strong></summary>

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
<summary><img src="docs/guide/bars/rx-details.svg" height="22" alt=""> <strong>Between visits · Storage, privacy and mobile sharing</strong></summary>

<table>
<thead><tr><th align="left" width="39%">What&nbsp;the&nbsp;demo&nbsp;does&nbsp;today</th><th align="left" width="61%">Proposed change</th></tr></thead>
<tbody>
<tr><td>Questions and saved views last for one tab session.</td><td>Add patient accounts, encryption and a privacy policy for longer storage. Assess whether the FTC’s Health Breach Notification Rule applies if HIPAA does not.</td></tr>
<tr><td>Sharing uses a public demo service.</td><td>Use a production SMART Health Link host and show patients when their shared link was opened.</td></tr>
<tr><td>Phone users may need to rotate the screen or zoom out.</td><td>Design the recipient’s view to fit a phone screen.</td></tr>
</tbody>
</table>

</details>

<img src="docs/guide/bars/rule.svg" width="100%" height="2" alt="">

<details>
<summary><img src="docs/guide/bars/rx-details.svg" height="22" alt=""> <strong>Treatment details · Languages, dosing and hospital medicines</strong></summary>

<table>
<thead><tr><th align="left" width="39%">What&nbsp;the&nbsp;demo&nbsp;does&nbsp;today</th><th align="left" width="61%">Proposed change</th></tr></thead>
<tbody>
<tr><td>The app is available in English only.</td><td>Next in development: an Español button that switches the app’s own words to Spanish, starting with Read my story. Medicine names, directions and other record details stay as the clinic sent them, and a bilingual clinician reviews the medical wording. Other languages and plain language throughout would follow.</td></tr>
<tr><td>Cycles, tapers and sliding scales are hard to compare with reported doses.</td><td>Show how the prescribed dose changes over time so patients and clinicians can review differences together.</td></tr>
<tr><td>The table shows each clinic’s latest dose of each medicine. Earlier doses stay in the structured data.</td><td>Use the recorded route to separate tablets and inhaled treatments from infusions and injections in hospital records.</td></tr>
</tbody>
</table>

</details>

<img src="docs/guide/bars/rule.svg" width="100%" height="2" alt="">

<img src="docs/guide/bars/rx.svg" width="100%" height="10" alt="">

## Sequence diagram

Patients can keep their visit draft in this tab or share a summary with their care team.

![Choose a patient and sign in, review records, prepare questions, then optionally preview and share by QR code.](docs/guide/journey.png)

![Sequence diagram from teaching patient setup and SMART sign-in through record retrieval, visit preparation, summary preview, IPS document creation, QR code creation and recipient scan](health-through-time-sequence.svg)

[Open the full-size sequence diagram ↗](health-through-time-sequence.svg)

<img src="docs/guide/bars/rx.svg" width="100%" height="10" alt="">

## Repository guide

Select a file below to open it on GitHub.

<table>
<tr>
<td width="33%" valign="top"><img src="docs/guide/label-teaching-records.png" width="127" alt="Teaching records"><p>Check every three hours and restore missing teaching records from sample FHIR bundles.</p><a href="assets/cases">FHIR bundles</a><br><a href=".github/workflows/restore-teaching-patients.yml">Restore workflow</a></td>
<td width="33%" valign="top"><img src="docs/guide/label-sign-in-privacy.png" width="137" alt="Sign-in and privacy"><p>Patient selection, record restoration, sign-in, timeouts and clearing saved work.</p><a href="launch.html">Launch page</a><br><a href="assets/authorize.js">authorize.js</a><br><a href="assets/privacy.js">privacy.js</a></td>
<td width="33%" valign="top"><img src="docs/guide/label-loading-records.png" width="120" alt="Loading records"><p>Restore the session, retrieve records and map FHIR data to the timeline.</p><a href="index.html">App page</a><br><a href="assets/start.js">start.js</a><br><a href="assets/fhir-data.js">fhir-data.js</a></td>
</tr>
<tr>
<td width="33%" valign="top"><img src="docs/guide/label-clinical-review.png" width="113" alt="Clinical review"><p>Check identity, compare medicines and ingredients, save answers and review allergies.</p><a href="assets/record-sources.js">record-sources.js</a><br><a href="assets/ingredient-review.js">ingredient-review.js</a><br><a href="assets/allergy-record.js">allergy-record.js</a></td>
<td width="33%" valign="top"><img src="docs/guide/label-patient-views.png" width="101" alt="Patient views"><p>Build the timeline, visit draft, summary preview and responsive layout.</p><a href="assets/app.js">app.js</a><br><a href="assets/app-template.json">app-template.json</a><br><a href="assets/app.css">app.css</a></td>
<td width="33%" valign="top"><img src="docs/guide/label-sharing-print.png" width="128" alt="Sharing and print"><p>Encrypt summaries, manage link expiration and withdrawal, and format printouts.</p><a href="assets/health-link.js">health-link.js</a><br><a href="assets/print.js">print.js</a><br><a href="assets/print.css">print.css</a></td>
</tr>
</table>
