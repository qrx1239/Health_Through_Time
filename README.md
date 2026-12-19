# Health Through Time™

**Health Through Time™**, created by Christina Corona, PharmD, is a patient-facing SMART on FHIR app that helps people understand their health history. It brings visits, medications, test results and condition changes together on one timeline, so patients can see what changed, when it changed and how it all connects.

It's built for anyone whose health story is spread across different visits and doctors, whether they're managing a long-term condition, recovering from a hospital stay, keeping track of a new diagnosis or helping a family member.

Patients can compare a prescription with what they take at home, see how test results changed around a visit and open the care team’s notes for context. **Questions for my next visit** keeps questions alongside the records that prompted them. Patients can preview exactly what they’ve selected and share a dated summary by QR code or link.

[Open the app](https://qrx1239.github.io/Health_Through_Time/) · [View the sequence diagram](#sequence-diagram)

![Health Through Time for a fictional patient: the heart failure timeline with visits, milestones, medication dose changes, lab trends and test reports; places to add questions, medications and missing items; the medication list in the side panel; and the share screen's QR code in the corner](docs/timeline-screenshot.png)
*Fictional teaching patient on the SMART Health IT sandbox. The QR code is from the share screen.*

**Jump to:** [Try it in 3 minutes](#try-it-in-3-minutes) · [Launch instructions](#launch-instructions) · [Requirement 1](#requirement-1--working-app-and-clear-purpose) · [2](#requirement-2--fhir-data-retrieval-and-use) · [3](#requirement-3--smart-workflow-and-settings) · [4](#requirement-4--accurate-and-understandable-information) · [5](#requirement-5--responsible-development) · [6](#requirement-6--kill-the-clipboard) · [How it was tested](#how-it-was-tested) · [Future Improvements](#future-improvements)

## Highlights

- **Your health history, told as a story.** Each condition gets its own timeline that lines up visits, milestones, medication changes and test results, so patients can see what changed and when. **Read my story** turns it into a plain-language written account, and **Questions for my next visit** keeps questions next to the records that raised them.
- **The patient is the final voice on their medication list.** Patients can say whether they take each medicine, how they actually take it, or that they stopped. The original chart never changes, and the care team sees the prescription and the patient's answer side by side.
- **It catches the medication problems clinicians look for.** The app flags a medicine that's active at one clinic and stopped at another, brand and generic versions of the same medicine, multiple strengths and conflicting directions. When a combination medicine shares an ingredient with another current medicine, such as Opsynvi and macitentan, the patient answers once: which one they take, both, neither or not sure. Combination medicines show every ingredient.
- **It kills the clipboard with a validated health summary.** Patients choose exactly what to share, including current medications and infusions and injections given. The summary is an International Patient Summary (IPS) FHIR document that passed the HL7 FHIR Validator, shared by QR code, link or a printed page.
- **It's honest about missing information.** The app tells patients when records couldn't be loaded, when a record says "none," and when nothing came back, so an empty row is never mistaken for a clean history.
- **It's built for real families.** Baby ages show in days, weeks or months. When a record shows a patient has passed away, the app shows the medicines as records only instead of asking questions. If a sign-in expires, patients sign in again without losing their work.
- **Privacy comes first.** After sign-in, the app has read-only access to the patient's chart. Patients review and can change the selected records before sharing. Patients decide when to share a summary and which records to include. Questions are excluded unless the patient chooses to include them. Shared summaries contain no patient IDs or sign-in tokens, the FHIR client and QR code library are integrity-checked, and the app signs out after 15 minutes without activity.
- **Designed for accessibility.** It works with a keyboard and screen readers, respects reduced motion, and adjusts for phones and 200% zoom.
- **Designed by a pharmacist** with more than 15 years in retail, hospital, infusion and specialty pharmacy.

## Try it in 3 minutes

Open [the app](https://qrx1239.github.io/Health_Through_Time/) and select **Sign in to see your timeline**. Then follow these steps.

1. **See a medication conflict.** Choose **Many conditions, complex care**. Select **See where my records come from**, then **Add Riverbend Clinic (sample)** and **Connect Riverbend Clinic**. In **Your health information**, choose **Medications**. Atorvastatin shows **Medication records differ**: Active in the sandbox and Stopped at Riverbend.
2. **Answer as the patient.** Select atorvastatin and choose **No, not taking**. The chart doesn't change.
3. **See what the care team gets.** Select **Share my health information**, then **Jump to preview**. Atorvastatin shows the active prescription next to "Patient reports not taking". It’s flagged for the clinician because Riverbend lists it as stopped.
4. **Follow a cancer story.** Sign out and choose **Colon cancer, chemo dose changes**. On the colon cancer timeline, select the first milestone flag in 2025 (August) to see the stage change from Stage IVA to Stage IVB, with the care team's note. The timeline also shows chemotherapy dose reductions and the CEA trend. In the share preview, include **Infusions and injections given** to see each chemotherapy medicine's last and first dose.
5. **Kill the clipboard.** Select **Create health link** to get a QR code, then **Print summary** for a clean printout with the QR code at the top of page 1.

## Launch instructions

This classroom demo uses the SMART Health IT R4 sandbox in **patient standalone launch** mode. There are no settings or values to enter. Use synthetic information only, including anything you type into the app.

1. Open [https://qrx1239.github.io/Health_Through_Time/](https://qrx1239.github.io/Health_Through_Time/) and select **Sign in to see your timeline**.
2. On the [launch page](https://qrx1239.github.io/Health_Through_Time/launch.html), choose one of three fictional teaching patients. All three support QR sharing.
   - **Rheumatoid arthritis, medication changes**
   - **Colon cancer, chemo dose changes**
   - **Many conditions, complex care** — choose this patient to try connecting the Riverbend Clinic sample record.
3. Sign-in starts automatically once the patient is ready. Approve access if prompted.
4. Choose a condition. Select a visit, medication bar or test result to see the details behind it. The timeline opens to the last five years. Choose **All time** to see earlier records.
5. Open **Questions for my next visit** to jot down a question and select a record to go with it. Select **Save note** to keep it in this tab during the session. Saving it doesn't send it to anyone.

**After the nightly reset.** The SMART Health IT sandbox clears custom patients nightly. The app automatically restores missing teaching patients, which may take about a minute. A scheduled GitHub Action helps minimize this delay.

**To use another patient**, select **Choose a different sandbox patient**. The SMART patient browser opens in a popup. Select a patient and submit your choice. If the popup is blocked, allow popups for this site and try again.

**What a successful launch looks like.**
- While records load, a progress card checks off each record type. On a slow connection this can take up to a minute.
- The patient's name and age appear in the header. Baby ages show in days, weeks or months. When the record shows the patient has passed away, the header shows when they passed away and their age, when available, or **Deceased**.
- Select a condition to see visits, medications and results on the timeline.

**On a phone**, rotate the screen to see more dates at once or choose **Continue in portrait**. Selecting an item brings its details into view. The app respects the device’s reduced motion setting.

## Requirement 1 — Working app and clear purpose

Patients can start with a question about their health, explore the records that help answer it and make a note of anything they still want to ask their provider.

### 1. Explore your health timeline

<table>
  <thead><tr><th align="left" width="36%">Feature</th><th align="left">What patients can do</th></tr></thead>
  <tbody>
    <tr>
      <td><strong>Health timeline</strong><br><img src="docs/walkthrough/range.png" width="155" alt="Custom dates"></td>
      <td>Follow visits, medication changes and test results for a condition. Choose <strong>Custom dates</strong> to focus on a particular period.</td>
    </tr>
    <tr>
      <td><strong>Choose what to show</strong><br><img src="docs/walkthrough/choose.png" width="254" alt="Choose what to show with six items shown"></td>
      <td>Add lab results, vital signs, procedures or studies to the timeline. For example, compare blood pressure readings before and after a prescription change.</td>
    </tr>
    <tr>
      <td><strong>Milestones and medication details</strong><br><img src="docs/walkthrough/events.png" width="194" alt="Key health events"></td>
      <td>Select a milestone or medication entry to read the care team’s explanation when available. Remove a <strong>Suggested connection</strong> to a condition while keeping the prescription on the medication list.</td>
    </tr>
    <tr>
      <td><strong>Build my own timeline</strong><br><img src="docs/walkthrough/build.png" width="192" alt="Build my own timeline"></td>
      <td>Combine selected records in a custom view. Choose <strong>Save my timeline</strong> to name it and reopen it in the same tab during the session.</td>
    </tr>
  </tbody>
</table>

### 2. Review your health information

Open the dropdown at the top of the side panel to switch between health records, summaries and reviews.

<img src="docs/walkthrough/side-panel.png" width="354" alt="Expanded side panel menu showing Your health information and Summaries and reviews, with Medications selected">

| Side panel selection | What patients can do |
| :--- | :--- |
| **Medications** | Compare prescription directions with the dose and schedule they follow at home. Report a difference, mark a medicine as stopped or add a missing medicine. |
| **Allergies** | Review allergies, intolerances and reactions. Flag a disagreement, explain what happened or add a missing entry. |
| **Health conditions** | Review long-term diagnoses or select **Show all recorded conditions** to see the full list. |
| **Vaccinations** | Check vaccine names, dates and available dose details, or add a missing vaccination. |
| **Lab results** | Browse results and scans, newest first. Select a test to see its history, reference range or report when available. |
| **Procedures and devices** | Review recorded procedures and devices or add a missing entry with its date and outcome. |
| **Hospitalizations and urgent care visits** | Check dates and reasons for hospital stays, emergency visits and urgent care visits. Add care received elsewhere. |
| **Read the story** | Choose a condition from the list to open its plain-language summary. |
| **What changed** | Review medication orders, changes in directions and personal updates from the past 12 months. See the latest recorded fill and dose given for each medicine when available. |
| **Completed reviews** | Revisit reviews completed during the session. |
| **What I added** | Look back at personal notes and additions to discuss with the care team. |
| **Connected records** | See which sources are connected, when records were last updated and which records could be retrieved. |

### 3. Prepare for your next visit

<table>
  <thead><tr><th align="left" width="36%">Feature</th><th align="left">What patients can do</th></tr></thead>
  <tbody>
    <tr>
      <td><strong>Read my story</strong><br><img src="docs/walkthrough/story.png" width="160" alt="Read my story"></td>
      <td>Open a condition’s story directly from its timeline to see how treatment and test results have changed over time.</td>
    </tr>
    <tr>
      <td><strong>Questions for my next visit</strong><br><img src="docs/walkthrough/questions.png" width="198" alt="Questions for my next visit"></td>
      <td>Use <strong>Save for my visit</strong> to keep a concern alongside the record that prompted it. Add questions and review selected records together before the appointment.</td>
    </tr>
    <tr>
      <td><strong>Share my health information</strong><br><img src="docs/walkthrough/share.png" width="254" alt="Share my health information"></td>
      <td>Choose what to include and preview the summary. With an eligible synthetic record, share it by QR code, link or printed page.</td>
    </tr>
  </tbody>
</table>

### What's new beyond the starter app provided at the start of the course

The [starter app](prompts/observations-and-ui.md) let patients sign in and see their basic information. Health Through Time™ adds the following ways to review and share records.

- Follow visits, medications and results together on a condition timeline or choose **Read my story** for a written account.
- Compare prescriptions with how they take medicines at home.
- Flag medicines whose status differs between connected records, such as active at one clinic and stopped at another.
- Build the shared summary as an International Patient Summary (IPS) FHIR document that passed HL7 validation.
- Follow changes in lab results and vital signs over time.
- Save timeline views and collect questions and records in **Questions for my next visit**.
- Connect the Riverbend Clinic sample record for the complex care teaching patient.
- Preview selected information and share it by QR code or SMART Health Link.
- Show all ingredients in combination medicines and flag possible duplicates, including brand and generic versions, for review.
- Flag current medicines that share an ingredient, such as Opsynvi and macitentan, in one review box where the patient answers which one they take, both, neither or not sure. If the medicine they stopped had an ingredient the other doesn't, the app tells them to ask their care team about it.
- Print a clean summary with the QR code on the first page.

## Requirement 2 — FHIR data retrieval and use

The timeline brings together several kinds of records from the same patient’s chart. FHIR is the standard the app uses to retrieve them. Each type of record, called a *resource*, answers a different question about the patient’s history.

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

### How the app retrieves records

All requests below use `GET`. `{id}` is the patient ID from the authorized SMART session. Each search requests 100 results per page (`_count=100`). The app follows the next-page links and checks that the clinical records belong to the selected patient.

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

The four medication searches use `_include=...:medication` to retrieve linked `Medication` records in the same call, when the server supports the include. If that search fails, the app retries the patient search without `_include`.

**In the code.** The app first confirms the Patient matches the sign-in. Then it searches each record type for that patient, 100 at a time, following every page, and pulls in linked Medication records for the four medication types. ([assets/start.js, lines 125–136](https://github.com/qrx1239/Health_Through_Time/blob/ebf7746077c5bd46cab49673277be856a31b42ba/assets/start.js#L125-L136))

```js
const patient = await fhirRead(()=>client.patient.read({signal}));
if (!patient?.id || patient.id !== client.patient.id) throw new Error('The patient record did not match the selected patient. Please sign in again.');
// …
const query = new URLSearchParams({patient: client.patient.id, _count: '100'});
if (type === 'MedicationRequest' || type === 'MedicationStatement' || type === 'MedicationDispense' || type === 'MedicationAdministration') query.set('_include', type+':medication');
const search=()=>fhirRead(()=>client.request({url:type+'?'+query,signal},{flat:true,pageLimit:0}));
```

Every result is kept only if it belongs to this patient. ([assets/start.js, lines 145–146](https://github.com/qrx1239/Health_Through_Time/blob/ebf7746077c5bd46cab49673277be856a31b42ba/assets/start.js#L145-L146))

```js
records[type] = result.filter(r => r.resourceType === type && HTT_FHIR.belongs(r, patient.id)
  && (type !== 'MedicationRequest' || r.status !== 'draft'));
```

### How the records connect

The app checks that each clinical entry belongs to the selected patient. It uses linked `Medication` records returned by `_include` to identify medicines. An order can point to a condition directly (`reasonReference`) or give a reason code (`reasonCode`) that matches one condition. Pharmacy fills can point back to a prescription (`authorizingPrescription`), and a dose given during care can point to its order (`request`).

The app connects vital signs to a visit when the reading identifies that visit. It displays report conclusions separately from individual readings and lines up dated events on the timeline. See [how the app processes FHIR responses](assets/fhir-data.js).

## Requirement 3 — SMART workflow and settings

Patients start in Health Through Time™ and choose a teaching patient or another sandbox patient. This is called a **patient standalone launch**. SMART authorization gives the app permission to read the selected record. The app checks the patient ID before displaying the timeline so that visits, medicines and results belong to the same person.

<table>
  <thead>
    <tr><th align="left" width="170">Launch setting</th><th align="left" width="70%">How Health Through Time™ uses it</th></tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Launch type</strong></td>
      <td><code>3</code> selects patient standalone mode in the SMART Health IT R4 sandbox. The launch options include the chosen patient ID and skip the sandbox’s second patient picker.</td>
    </tr>
    <tr>
      <td><strong>FHIR server (<code>iss</code>)</strong></td>
      <td>The launch page builds the server address from the encoded sandbox options. <strong>Discovery</strong> means finding the addresses for sign-in and token exchange. <code>fhirclient</code> looks them up at <code>.well-known/smart-configuration</code> on the FHIR server. If that fails, it checks the server’s capability statement.</td>
    </tr>
    <tr>
      <td><strong>Client ID, client secret and access token</strong></td>
      <td>The public client ID <code>my_web_app</code> names the app. A client secret would prove the app’s identity, but a public browser app can’t keep one private. This app has none. Instead, <code>fhirclient</code> uses PKCE (Proof Key for Code Exchange, <code>S256</code>). Before sign-in, it creates a one-time random value and sends only a scrambled version of it with the authorization request. When it trades the authorization code for the access token, it sends the original value, so a code taken by another app can't be exchanged for a token. After sign-in, the sandbox issues a temporary access token that lets the app read approved records.</td>
    </tr>
    <tr>
      <td><strong>Redirect URI</strong></td>
      <td><code>index.html</code> is the return page after authorization. On GitHub Pages it resolves to <a href="https://qrx1239.github.io/Health_Through_Time/index.html">the hosted return page</a>. Under the <a href="https://hl7.org/fhir/smart-app-launch/app-launch.html">SMART launch rules</a>, this address must match one registered for the app so the authorization code can’t be redirected somewhere else.</td>
    </tr>
    <tr>
      <td><strong>Client library</strong></td>
      <td><code>fhirclient</code> version 3.0.1, loaded from jsDelivr, handles the authorization flow and sends the access token with authorized FHIR requests.</td>
    </tr>
  </tbody>
</table>

**FHIR server address pattern**

```text
https://launch.smarthealthit.org/v/r4/sim/{encoded-launch-options}/fhir
```

**In the code.** The sign-in starts here. This one call sends the launch type, client ID, scopes, redirect URI and iss to the SMART library. The full scope list is under **Requested permissions** below. ([assets/authorize.js, lines 15–20](https://github.com/qrx1239/Health_Through_Time/blob/ebf7746077c5bd46cab49673277be856a31b42ba/assets/authorize.js#L15-L20))

```js
return FHIR.oauth2.authorize({
  clientId: "my_web_app",
  scope: "launch/patient openid fhirUser patient/Patient.read … patient/DiagnosticReport.read",
  redirectUri: "index.html",
  iss: sandboxIss
});
```

When the browser comes back, one line finishes sign-in. It checks the state, trades the authorization code (with PKCE) for the access token, and returns a client that sends the token with every request. ([assets/start.js, line 255](https://github.com/qrx1239/Health_Through_Time/blob/ebf7746077c5bd46cab49673277be856a31b42ba/assets/start.js#L255))

```js
try { client = await FHIR.oauth2.ready(); }
```

### Requested permissions

A *scope* describes what the app asks the sandbox to allow. `launch/patient` requests the selected patient’s ID. `openid` and `fhirUser` request the signed-in user’s identity. The following scopes request read access to the resources used in Requirement 2.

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

**Granted permissions can differ from the request.** The sandbox or the person signing in may allow fewer scopes. The app checks the scopes the sandbox actually granted. **Record availability** says when a record type wasn't shared with the app, and separately when a request failed. A successful search with no matches shows zero records. The timeline can still show the records that loaded.

### From sign-in to timeline

**Teaching patient setup.** Before sign-in, the launch page checks `GET https://r4.smarthealthit.org/Patient/{id}`. Only a missing record (`404` or `410`) triggers a `POST` of the selected patient’s FHIR transaction bundle to `https://r4.smarthealthit.org`. Choosing another sandbox patient skips this setup. Sign-in still goes through SMART on FHIR. The timeline uses the SMART access token for all sandbox record reads.

1. **Select a patient.** The launch page places the selected synthetic patient ID in the sandbox launch options and calls `FHIR.oauth2.authorize()` with the server address, client ID, requested scopes and redirect URI.
2. **Return to the app.** After authorization, the sandbox redirects the browser to `index.html` with a short-lived authorization code and a `state` value that ties the response to the launch. The startup script calls `FHIR.oauth2.ready()` to complete the code exchange and obtain an authorized client. `fhirclient` sends the PKCE code verifier with the code, so only the app that started the sign-in can finish it.
3. **Verify the record.** The app requires a patient ID in the authorized session. It calls `client.patient.read()` and checks that the returned ID matches. A missing or mismatched ID stops the timeline from loading.
4. **Load the timeline.** The app uses `client.request()` for the patient-scoped searches in Requirement 2. If a resource search fails, **Record availability** identifies the missing resource type and the timeline uses the records that loaded.

### Connecting and refreshing records

The complex care teaching patient has a second fictional record from **Riverbend Clinic (sample)**.
- **Matching.** Before asking the patient whether to connect it, the app checks the shared synthetic identifier, official name and date of birth.
- **Using both.** Patients can switch between the two timelines and choose information from each for one summary.
- **Where it comes from.** The second record is a [sample file](assets/cases/riverbend.json), so the demo needs only one live SMART sign-in.
- **How long it lasts.** The connection stays after a reload. It's cleared when the patient removes Riverbend Clinic or signs out.

**Refresh records** checks the selected source for updates. If a reviewed medicine or allergy has changed, the app asks before clearing answers for that item. If the update fails, the earlier records stay visible with a warning. The retrieval time tells patients when the app last got the records. The summary date tells them when the shared copy was made.

[Launch configuration](launch.html) · [Session initialization](assets/start.js) · [Sequence diagram](#sequence-diagram)

## Requirement 4 — Accurate and understandable information

Read a condition’s timeline from left to right. To see what was happening around the time of a medication change, find the medication bar and look above or below it for visits and test results near the same date. Select a symbol for details or check the legend beneath the row.

<table>
  <thead>
    <tr><th align="left" width="179">Timeline item</th><th align="left" width="68%">Meaning</th></tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Visit icon</strong></td>
      <td>Select the icon to see the type of visit, when it happened and the recorded reason, when available. Nearby medication changes give patients a starting point for questions about the visit.</td>
    </tr>
    <tr>
      <td><strong>Milestone flag</strong></td>
      <td>Select a flag to see what changed and when it was recorded. Milestones can show a change in cancer stage, rheumatoid arthritis activity or heart failure symptom class. For heart failure, <strong>Improved</strong>, <strong>Worse</strong> or <strong>No change</strong> appears alongside an explanation of how symptoms affect activity. Patients can also read the care team’s original note.</td>
    </tr>
    <tr>
      <td><strong>Medi&shy;cation bar</strong></td>
      <td>The legend distinguishes recorded supply or reported use from <strong>Discontinued / no longer taking</strong>. An order marks when a medicine was prescribed. Patients can review the directions and record how they actually take it.</td>
    </tr>
    <tr>
      <td><strong>Medi&shy;cation symbols</strong></td>
      <td>A diamond means <strong>Directions changed</strong>. An exclamation mark means <strong>Needs your review</strong>. The legend also identifies order and administration markers when they appear.</td>
    </tr>
    <tr>
      <td><strong>Lab or vital sign</strong></td>
      <td>A red upward triangle means <strong>Above normal</strong>, a green circle means <strong>Normal</strong> and a white downward triangle on blue means <strong>Below normal</strong>. An open circle means <strong>Range varies</strong>. A line connects comparable readings. Select a point to see its date, value, units and available range information.</td>
    </tr>
    <tr>
      <td><strong>Test or procedure</strong></td>
      <td>The legend distinguishes <strong>Test with a report</strong>, <strong>Test done, no report found</strong> and <strong>Procedure</strong>. Select the item to see the recorded details and any available findings.</td>
    </tr>
    <tr>
      <td><strong>Patient contri&shy;bution</strong></td>
      <td>The <strong>Patient-reported information</strong> legend identifies details patients added themselves. Patients can compare their account with the clinical record.</td>
    </tr>
  </tbody>
</table>

### What the record can explain

Dates show the order of events. A test result near a medication change can give a patient a useful question to ask, but timing alone cannot explain why the care team changed the prescription. Look for a documented reason in the original note. Treat a **Suggested connection** label as a suggestion to check with the care team.

### Reading prescriptions and reported use

An **Active** order tells the patient what was prescribed. It doesn’t confirm what they take at home. The app checks the care setting and order type before including an active order in the current list. Patients can compare the prescription with reported use and confirm any differences with their healthcare team.

- **Order status and date.** The medication list and sharing preview use **Active**, **Paused**, **Finished**, **Stopped**, **Cancelled before starting** or **Unknown**. Complete order dates appear as **MM/DD/YYYY**. Order details also show the original code when available, such as **Paused (on-hold)**. Missing or unfamiliar statuses never count as active. Reported use has its own wording, such as **Use unknown**.
- **When records disagree.** With two sources connected, the app compares active orders with stopped, finished, cancelled or paused orders for the same medicine.
  - The medicine shows **Medication records differ** with each source's status and asks the patient to confirm what they take with their care team.
  - A discrepancy counts once toward medications to confirm.
  - Sharing the current medicine flags the status difference for the clinician. The other clinic's stopped order stays out of the summary.
- **Which orders appear.** The app skips drafts, orders marked as entered in error and instructions not to perform an order. It groups orders by RxNorm code and strength when available. Otherwise it ignores capitalization and extra spaces in the name, keeping the first display name. Combination medicines, such as extended-release products with two ingredients, show every ingredient in the name.
- **What needs review.** The app flags these for review, and the preview and shared summary carry the warnings:
  - multiple strengths (aspirin 81 mg and aspirin 325 mg stay on separate rows), possible duplicates and conflicting directions
  - brand and generic versions of the same medicine, using RxNorm ingredient and strength information when available
  - current orders that share an RxNorm base ingredient, even at different strengths or in a combination product. The patient's confirmed answer is saved privately in the browser, shown on both medication cards and included in the shared summary and the IPS MedicationStatement note.

  Active prescriptions show the last fill and, when days of supply are reliable, about when the medicine should run out. In the shared summary, a red last-fill date flags a possible refill gap. The medicine may appear under **Overdue refill** or another review group. This is based only on the fills the app can see.

  Patients can check the individual orders before sharing. The original orders never change.
- **When a patient has passed away.** The app shows the medicines as records on file and doesn't ask whether they're being taken.

<table>
  <tr>
    <td width="50%" valign="top"><img src="docs/records-differ.png" alt="Atorvastatin card showing Medication records differ: Active in the SMART sandbox, Stopped at Riverbend Clinic, with the Do you take this medicine? question open" width="100%"><br><sub><b>Records that disagree.</b> The app shows both clinics and asks the patient. The chart never changes.</sub></td>
    <td width="50%" valign="top"><img src="docs/record-availability.png" alt="Record availability listing how many records each FHIR resource type returned, including zero immunizations" width="100%"><br><sub><b>Honest about gaps.</b> Zero records means none came back, not that none exist.</sub></td>
  </tr>
  <tr>
    <td colspan="2" valign="top"><img src="docs/same-ingredient.png" alt="Same ingredient in more than one medicine: macitentan and Opsynvi side by side, the patient's answer, and a note that Opsynvi also contained tadalafil" width="100%"><br><sub><b>Same ingredient, one question.</b> The patient answers once: which one they take, both, neither or not sure. Shown with the app's fictional test records.</sub></td>
  </tr>
</table>

### Comparing lab results

The app checks details such as units, reference ranges, methods and sources before connecting readings. If a result is missing its unit or may still change, patients can see the value and an explanation of why it’s shown separately. The shared summary shows the most recent result for each test from each clinic, with its date, source and a High, Low or Normal flag when a range is available, and marks results that may still change, such as **Preliminary**. Older selected results stay in the summary's data.

### When something seems to be missing

Choose **All time** to include older events and check which rows are visible. Then:
- **Open Record availability** to see which requests succeeded or failed. Each line gives a plain name first, such as **Prescriptions**, with the FHIR resource name in parentheses.
- **Look for a notice near the top.** If a record type couldn't be loaded, it names what's missing, such as lab results and vital signs, and condition cards show **Couldn't load** instead of an empty row.

An empty row or a missing report doesn't necessarily mean a visit or test never happened.

For example, **no known allergies** means the record explicitly says so. An empty search means no entries came back. If the app couldn’t retrieve the records, it can’t say what’s in them. The allergy view, preview and shared summary distinguish these situations and flag incomplete or conflicting information. A statement about drug allergies alone doesn’t rule out food or other allergies.

**In the code.** Before searching, the app checks the scopes the server actually granted, so "not shared with this app" is never confused with "couldn't load" or "nothing found." If the server doesn't report its scopes, the app treats every type as granted. ([assets/fhir-data.js, lines 709–715](https://github.com/qrx1239/Health_Through_Time/blob/ebf7746077c5bd46cab49673277be856a31b42ba/assets/fhir-data.js#L709-L715))

```js
function scopeGranted(scope, resourceType) {
  if (!scope?.trim()) return true;
  return scope.split(/\s+/).some(grant => {
    const match = /^(?:patient|user)\/(\*|[A-Za-z0-9]+)\.(?:read|\*|c?ru?d?s?)(?:\?.*)?$/.exec(grant);
    return !!match && (match[1] === '*' || match[1] === resourceType);
  });
}
```

## Requirement 5 — Responsible development

### Synthetic data

The demo uses three fictional teaching patients that the launch page restores to the SMART Health IT R4 sandbox, plus a [sample Riverbend Clinic file](assets/cases/riverbend.json). Enter only fictional information, including questions and notes.

### Secret protection

- **No client secret.** This is a public browser app, so it has none.
- **The access token stays in this tab.** The SMART client keeps it in the tab's session storage (`sessionStorage`). Signing out clears it. It's never saved in the repository or included in a shared summary.
- **Nothing private in the repository.** It contains no live access tokens, passwords or private keys.
- **Integrity checks.** The FHIR client and QR code library load with integrity checks, so the browser refuses copies that have been changed.

To compare brand and generic medicines and find shared ingredients, the app looks up RxNorm codes through the National Library of Medicine's RxNav API. It sends only medication codes, without patient information or SMART access tokens. If the service is unavailable, the app continues using its existing medication matching and skips the ingredient check.

When a patient searches for a medicine to add, the app sends only the search words to the National Library of Medicine's RxTerms service, without patient information or SMART access tokens.

### What stays in this tab

Medication and allergy answers stay in this tab unless you choose **Remember my answers on this device**, which saves them only in this browser for up to 90 days since your last visit. If your clinic updates a prescription, the app asks you about it again, and you can remove saved answers at sign-out or under **About your records**.

After sign-in, the app has read-only access to the sandbox record. Patients can compare their own account with the chart, customize the timeline and prepare for a visit without changing the original record. What they can return to depends on where the app saves each item.

<table>
  <thead>
    <tr><th align="left" width="187">Saved item</th><th align="left" width="67%">Where it goes and how long it lasts</th></tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Medi&shy;cation review</strong></td>
      <td>By default, medication answers and dose edits stay in this tab's session storage for the selected patient. They survive a reload and are cleared when you sign out. Using the app's <strong>Refresh</strong> control preserves reviews for unchanged medicines.</td>
    </tr>
    <tr>
      <td><strong>Allergy review</strong></td>
      <td>By default, allergy answers stay in this tab’s session storage for the selected patient until sign-out.</td>
    </tr>
    <tr>
      <td><strong>Connected records</strong></td>
      <td>The app remembers only that Riverbend Clinic (sample) is connected for the selected patient and reloads its records from the sample file. It's cleared when the patient removes the connection or signs out.</td>
    </tr>
    <tr>
      <td><strong>Timeline pref&shy;erences</strong></td>
      <td>The app keeps named views and condition preferences in this tab’s session storage for the selected patient.</td>
    </tr>
    <tr>
      <td><strong>Visit draft</strong></td>
      <td>Questions, concerns and selected records stay in this tab's session storage. Use <strong>Clear visit draft</strong> and confirm to remove the draft sooner.</td>
    </tr>
  </tbody>
</table>

**On a shared device**, leave the remember option off and stop any links you want to withdraw before signing out. Signing out clears this tab's session, including drafts, saved views, medication and allergy answers and connected records. The app warns patients before signing them out after **15 minutes of inactivity**. Choose **Stay signed in** to continue. The health portal may still be open, so sign out there too.

If the sign-in expires while someone is using the app, it asks them to sign in again and keeps their work in this tab. Inactivity sign-out clears the tab and keeps answers you chose to remember.

**In the code.** The inactivity timer is 15 minutes, with a one-minute warning. Only real activity from the person (not scripts) resets it. ([assets/privacy.js, line 4](https://github.com/qrx1239/Health_Through_Time/blob/ebf7746077c5bd46cab49673277be856a31b42ba/assets/privacy.js#L4) and [lines 150–158](https://github.com/qrx1239/Health_Through_Time/blob/ebf7746077c5bd46cab49673277be856a31b42ba/assets/privacy.js#L150-L158))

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

### What happens when patients share a summary

- **Before sharing**, patients can check **Summary preview** for their questions, selected concerns and records. The summary includes the synthetic patient’s name and, when available, date of birth.
- **When patients select Create health link**, the browser builds a FHIR document containing the selected records and the narrative summary, encrypts it locally and uploads the encrypted snapshot to the public demo service at `api.vaxx.link`. The SMART access token stays out of the document and upload.
- **Printed summaries** can't be withdrawn like links can. The printout says so.
- **Inside the document**, the app preserves the selected clinical values, replaces references with document-local identifiers and omits links to unselected records. It excludes source patient identifiers, chart notes, attachments and extensions. Patient answers are separate medication statements. Visit questions appear only as text when selected. The Problems section includes the most recent record for each selected diagnosis.
- **Anyone with the QR code or link** can open or forward the summary while the link is active. The link includes the decryption key. The summary warns readers that newer information may be missing. Refreshing the timeline doesn’t update an existing copy.
- **To stop sharing early**, open **Manage links** in the same tab, choose **Stop sharing** for the link and confirm. Do this before signing out or closing the tab, which ends access to these controls. Signing out leaves active links valid until expiration. Stopping a link or letting it expire can’t erase copies someone already saved.

[Browser storage and preview](assets/app.js) · [Health link creation](assets/health-link.js) · [Sign-out and inactivity](assets/privacy.js)

### Limitations

- Use only synthetic sandbox data. The launch page can restore a missing teaching patient. Changes made on the timeline stay out of the sandbox record.
- Visit drafts, saved timeline views and connected records last only for the tab’s session. Medication and allergy reviews can also be remembered in this browser.
- Riverbend Clinic uses a sample file. It has no live connection to a second health system.
- Sharing uses a public demo service. Anyone with an active link can open the selected summary.
- The app helps patients review information and prepare questions. It doesn’t give medical advice.

## Requirement 6 — Kill the Clipboard

Patients can use a SMART Health Link to bring a summary to check-in. Showing the provider a list of medicines, allergies and conditions can save patients from writing the same details on another form. They can review changes together.

**To try QR sharing**, choose any of the three teaching patients and sign in through SMART. Sharing works only for the teaching patients, because the app checks for their synthetic identifier before creating a link. Other sandbox patients can still use the timeline.

1. **Choose what to share.** Open **Share my health information**. Under **Include in summary**, select categories and individual items. Check the source when including records from both clinics. Choose **Infusions and injections given** to share doses given in an office, infusion center or hospital. **Hospital stays and visits** groups encounters by care setting.
2. **Add questions if helpful.** Under **Questions for my next visit**, select **Choose items** to include individual questions, concerns and related records.
3. **Check the summary.** Select **Jump to preview**. Review the patient details, record sources, dates and any warnings. Use **Edit choices** to make changes.
4. **Set an expiration and create a QR code.** Choose **24 hours** (the default), **7 days** or **30 days**, then select **Create health link**.
5. **Review it together.** Use **Enlarge QR code** for easier scanning, **Open shared summary** to see the recipient’s view or **Copy link** to share the same snapshot.
6. **Print if needed.** Select **Print summary** for a clean printout. When a link exists, the QR code and expiration print at the top of page 1.

To correct a shared summary, stop the earlier link in **Manage links**, review the corrected preview and create a new link. Creating a replacement alone leaves the earlier link active until it expires.

### What works now

- Patients choose individual records and questions, preview the summary, set an expiration, share an encrypted copy by QR code or link and stop sharing early.
- The shared summary is an International Patient Summary (IPS) FHIR document with the three required sections: Medication Summary, Allergies and Intolerances, and Problems. In testing, shared summaries for all three teaching patients passed the HL7 FHIR Validator against the IPS profiles, with terminology checking on, with no errors.
- Patients can review past prescriptions on their timeline. These orders stay out of the shared summary.
- Patients can print a clean summary, with the QR code on page 1 when a link has been created, for a check-in desk or a patient without a smartphone.

**What the recipient sees.** A dated summary with the patient's name, date of birth when available, the selected sections and any included questions.
- **Records stay as they are.** The summary includes copies of the selected FHIR records with their clinical values unchanged. Patient reports appear in the medication table, with the original prescriptions preserved.
- **Medicines** appear in up to two tables. **Needs clinician review** groups medicines by what needs attention: possible duplicates, a dose or directions that differ, a medicine the patient may have stopped, an overdue refill, or a medicine the patient was unsure about or didn't answer. Possible duplicates sit together and share one note. **No discrepancies found** lists the rest. That means the app found nothing to flag, not that a clinician reviewed them. Each row shows the medicine with its most recent directions, the patient's answer, the last recorded fill or clinic dose, and where it came from. **✓ Yes** means the patient confirmed it in the app. Infusions and injections given in an office, infusion center or hospital have their own table, so they aren't mistaken for prescriptions.
- **Allergies and intolerances** appear in separate tables. Each row shows the reaction and its severity, the record’s clinical and verification status, who supplied the record and when it was recorded. It also shows the patient’s review (Agrees, Disagrees, Unsure or Not reviewed) and what needs follow-up. When the record includes the allergy’s criticality, it shows as Risk: High, Low or Unable to assess. Only “Risk: High” is shown in red.
- **Problems, procedures, visits and immunizations** appear in short tables. Problems show when they started and who recorded them. Procedures and immunizations are listed oldest first, and a vaccine the patient added says **Patient stated in app**. Visits are grouped into hospital stays, emergency and urgent care, and office visits.
- **Color is used sparingly.** Red marks a high-risk allergy, a high lab result, an overdue refill and the warning sign on **Needs clinician review**. Green marks a medicine the patient confirmed and a normal lab result, and blue marks a low lab result. Every review note is written out in plain text, so the summary still makes sense printed in black and white.
- **Dates and limits.** The summary shows any available retrieval dates and warns that information may be missing or out of date. It won't update automatically.
- **Missing information is explained.** A section the patient didn't choose says **Not included in this summary**. When a clinic's records couldn't be retrieved, the section names that clinic and says some records may be missing. When records were retrieved and none were found, it says so, for example **No intolerances found in the shared records**.

<img src="docs/ips-everything.png" alt="SMART Health Link viewer showing the complex care patient's IPS from two clinics, with medicines split into Needs clinician review and No discrepancies found, the allergy table, and problems, lab results, procedures and visits as tables" width="100%">
<sub><b>Everything a patient can share.</b> This fictional teaching patient's summary combines records from two clinics. It shows the medication tables, the allergy table, and problems, lab results, procedures and visits as tables.</sub>

<img src="docs/ips-past-medications.png" alt="IPS for the colon cancer teaching patient: the medication tables with chemotherapy prescriptions, a separate Infusions and injections given table with each chemotherapy medicine's last and first dose, allergies marked Not included in this summary, and immunizations listed oldest first" width="100%">
<sub><b>Chemotherapy prescriptions, infusions and injections given, vaccines and a section left out.</b> The medication table lists prescriptions. Infusions and injections given shows one row per medicine, with its most recent dose and the first and last dates it was given. A section the patient didn't choose says "Not included in this summary."</sub>

<details>
<summary><b>See every situation the summary can show</b> (illustration with made-up records)</summary>
<br>
<img src="docs/summary-situations.png" alt="Illustration of a shared summary with made-up records showing every situation: each patient answer, each medication review group and note, duplicate pairs, an overdue refill, every allergy review note, problems, lab results, procedures, visits, immunizations, and the four ways an empty section can look" width="100%">
<sub><b>Every situation the summary can show.</b> An illustration with made-up records, not a real patient. It was made by running the app's own summary code on those records.</sub>
</details>

[Health link implementation](assets/health-link.js) · [Original classroom summary](summary.html) · [Sequence diagram](#sequence-diagram)

**In the code.** The patient's own answer goes into the IPS as a separate MedicationStatement. It names the patient as the source and links back to the prescription, so the chart and the patient's report never mix. ([assets/health-link.js, lines 116–124](https://github.com/qrx1239/Health_Through_Time/blob/ebf7746077c5bd46cab49673277be856a31b42ba/assets/health-link.js#L116-L124))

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

The summary is encrypted in the browser with a new random key before anything is uploaded. The demo host only receives the locked copy. The key travels in the QR code, not to the host. ([assets/health-link.js, lines 314–316](https://github.com/qrx1239/Health_Through_Time/blob/ebf7746077c5bd46cab49673277be856a31b42ba/assets/health-link.js#L314-L316))

```js
const key=crypto.getRandomValues(new Uint8Array(32));
const bytes=new TextEncoder().encode(JSON.stringify(documentBundle));
const token=await new jose.CompactEncrypt(bytes).setProtectedHeader({alg:'dir',enc:'A256GCM',cty:'application/fhir+json'}).encrypt(key);
```

## How it was tested

- All 272 automated tests passed. They cover FHIR mapping, medication review, sharing, privacy and sign-in behavior.
- All four teaching data files passed the HL7 FHIR R4 Validator with zero errors.
- Shared summaries for all three teaching patients passed the HL7 FHIR Validator against the IPS profiles with terminology checking on and no errors.
- An automated WCAG 2.1 AA accessibility scan found no issues on the welcome page, launch page, timeline and sharing screen.
- A manual check with the VoiceOver screen reader on a Mac confirmed that sign-in, the timeline and the sharing screen can be used with only a keyboard and spoken labels.
- The app was also tested in WebKit, the engine behind Safari, using Playwright with iPhone 13 emulation in portrait and landscape and a desktop window. All three teaching patients completed sign-in, medication review, visit questions, sharing, printing and the expired sign-in flow. Emulation approximates an iPhone but isn't the same as testing on a physical device.
- Beyond the teaching patients, the app was tested with regular SMART sandbox patients, including a 9-week-old baby, a patient whose record shows they passed away, a patient over 100 years old and a record with more than 600 lab results and vital signs.
- Testing also covered a failed record request, an expired sign-in, dates in a US time zone, phone screens and 200% zoom.

## Future Improvements

The features above are what the app does today. The ideas below are not part of the current app. They describe what it would take to use Health Through Time™ with real patients.

- **More than one health system.** Real patients often have records in several portals. Each EHR vendor, such as Epic or Oracle Health, requires the app to be registered before patients can connect. Riverbend Clinic shows how two sources could work together, but it uses a sample file.
- **Saving work between visits.** Questions and saved views last only for the browser tab's session. Keeping them longer would need patient accounts, encryption and a privacy policy. Consumer health apps that aren't covered by HIPAA can fall under the FTC's Health Breach Notification Rule.
- **Getting patient reports into the chart.** Patient-reported medication use reaches the care team only when the patient shares a summary. Support for importing SMART Health Links and International Patient Summaries varies by health system. A clinician may need to view the summary in a browser and update the chart by hand.
- **A production sharing service.** Sharing uses a public demo service. A real version would need a production SMART Health Link host, a passcode option and a record of when a link is opened.
- **Spanish and plain language.** The app is in English only. Many patients would need Spanish and other languages, with wording at a plain reading level.
- **Longer sign-in and newer SMART scopes.** Patients sign in each session. A real version could request longer-lived access with the patient's permission and use SMART App Launch 2.0 scopes, which newer certified EHRs expect.
- **Complex directions.** Cycles, tapers and sliding-scale doses are hard to compare with what a patient reports taking. These still need review with the care team.
- **Sorting medicines given in the hospital.** The **Infusions and injections given** table shows the most recent dose of each medicine from each clinic. Earlier doses are included in the summary’s structured data. A hospital record can also include tablets and inhaled treatments given during a stay. A real version could use the route in each record to list infusions and injections separately from other medicines given.
- **A mobile-friendly recipient view.** The public SMART Health Link viewer used for this demo is wider than a phone screen, so recipients on a phone may need to rotate it or zoom out. A production version could use a viewer designed for phones.

## Sequence diagram

The diagram follows a patient from choosing a teaching patient, through SMART sign-in, to visit preparation. Patients can keep their draft in the current tab or continue through the optional steps to preview a summary, choose an expiration and share a QR code.

![Sequence diagram from teaching patient setup and SMART sign-in through record retrieval, visit preparation, summary preview, IPS document creation, QR code creation and recipient scan](health-through-time-sequence.svg)

## Repository guide

<table>
  <thead>
    <tr><th align="left" width="170">File</th><th align="left" width="70%">Responsibility</th></tr>
  </thead>
  <tbody>
    <tr>
      <td><strong><a href="launch.html">Launch page</a> · <a href="assets/authorize.js">authorize.js</a></strong></td>
      <td>Lists the teaching patients, restores a missing one to the sandbox and starts SMART authorization. authorize.js is shared with Sign in again.</td>
    </tr>
    <tr>
      <td><strong><a href="assets/cases">Teaching patients</a></strong></td>
      <td>FHIR bundles for the three teaching patients and the Riverbend Clinic sample record</td>
    </tr>
    <tr>
      <td><strong><a href="index.html">App page</a> · <a href="assets/start.js">start.js</a></strong></td>
      <td>Open the app, restore the session and load records</td>
    </tr>
    <tr>
      <td><strong><a href="assets/fhir-data.js">FHIR mapping</a></strong></td>
      <td>Maps FHIR resources into condition histories and timeline entries</td>
    </tr>
    <tr>
      <td><strong><a href="assets/record-sources.js">Record sources</a> · <a href="assets/allergy-record.js">Allergy review</a></strong></td>
      <td>Check patient identity across sample records, compare medications across sources and look up RxNorm ingredients. Interpret allergy information.</td>
    </tr>
    <tr>
      <td><strong><a href="assets/ingredient-review.js">ingredient-review.js</a></strong></td>
      <td>Shows the same-ingredient review box, asks which of the medicines the patient takes and saves the answer.</td>
    </tr>
    <tr>
      <td><strong><a href="assets/app.js">app.js</a> · <a href="assets/app-template.json">template</a></strong></td>
      <td>Build the patient views, visit draft and sharing preview</td>
    </tr>
    <tr>
      <td><strong><a href="assets/app.css">app.css</a></strong></td>
      <td>Defines timeline, panel and responsive layout styles</td>
    </tr>
    <tr>
      <td><strong><a href="assets/print.js">print.js</a> · <a href="assets/print.css">print.css</a></strong></td>
      <td>Build the printed summary and print layouts</td>
    </tr>
    <tr>
      <td><strong><a href="assets/privacy.js">privacy.js</a></strong></td>
      <td>Handle sign-out, inactivity, expired sign-ins and clearing saved work</td>
    </tr>
    <tr>
      <td><strong><a href=".github/workflows/restore-teaching-patients.yml">Restore workflow</a></strong></td>
      <td>Checks every 3 hours and restores any missing teaching patient to the sandbox</td>
    </tr>
    <tr>
      <td><strong><a href="assets/health-link.js">Health link</a></strong></td>
      <td>Builds and encrypts the selected summary and manages link expiration and early withdrawal</td>
    </tr>
  </tbody>
</table>

## Copyright

Copyright © 2026 Christina Corona. All rights reserved. Health Through Time™ is a trademark of Christina Corona. The code in this repository is shared for review and learning. Please ask before copying or reusing it.
