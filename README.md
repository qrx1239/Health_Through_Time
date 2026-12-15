# Health Through Time

Health Through Time is a patient-facing SMART on FHIR app for people managing chronic conditions. It brings visits, medication orders, test results and condition milestones onto one timeline. Patients can follow what changed, open the underlying records and save questions for their next appointment.

Patients can select a condition to see medication changes alongside test results and visits. They can read the care team’s original note for a documented reason for a change and record how they take the medicine at home.

[Open the app](https://qrx1239.github.io/Health_Through_Time/) · [View the sequence diagram](#sequence-diagram)

## Launch instructions

<table>
  <thead>
    <tr>
      <th scope="col" width="160">Item</th>
      <th scope="col">Health Through Time</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td>First page</td>
      <td><a href="https://qrx1239.github.io/Health_Through_Time/">Open the timeline app</a> and select <strong>Sign in to see your timeline</strong>.</td>
    </tr>
    <tr>
      <td>Patient selection</td>
      <td>The <a href="https://qrx1239.github.io/Health_Through_Time/launch.html">launch page</a> lets you choose a synthetic patient for the SMART Health IT R4 sandbox.</td>
    </tr>
    <tr>
      <td>Launch mode</td>
      <td>Patient standalone. The launch page supplies the settings and passes the selected patient to the sandbox.</td>
    </tr>
  </tbody>
</table>

1. On the launch page, select **Browse patients**, choose a synthetic record and complete sandbox authorization.
2. Open a condition and select a flag, medication bar or lab point to read its details. The timeline opens to the last five years. Select **All time** for earlier records.
3. Select **For my next visit** on the timeline to add a question and choose records to discuss. Sharing is optional.

## Requirement 1 — Purpose and patient workflow

<table>
  <thead>
    <tr>
      <th scope="col" width="256">Patient<br>question</th>
      <th scope="col">What patients can do</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>“What has changed<br>over time?”</strong></td>
      <td>Open a condition’s timeline to explore medi­cation orders, test results and key events such as an emergency visit. Use <strong>Read my story</strong> for a written account, then open a connected record to inspect the details behind it.</td>
    </tr>
    <tr>
      <td><strong>“Which results do I<br>want to follow?”</strong></td>
      <td>Use <strong>Choose what to show</strong> to find a lab, vital sign, procedure or study. For example, bring blood pressure readings into the hypertension timeline and examine them alongside prescription dates. Results with different units or reference ranges stay separate so the comparison is meaningful.</td>
    </tr>
    <tr>
      <td><strong>“Can I focus on what<br>matters for this visit?”</strong></td>
      <td>Choose the conditions to display, adjust the time window and hide rows that distract from the question. Save a named view in the current browser to return to that selection for the same patient.</td>
    </tr>
    <tr>
      <td><strong>“Does my medication list<br>reflect what I take?”</strong></td>
      <td>Review each medicine, mark whether you take it or are unsure, and enter the amount and frequency. Add a missing medicine by searching for its name and strength, or enter it manually. Medication review edits stay in the session. Patients can compare them with the original prescription. Separately, <strong>Save for my visit</strong> keeps a concern in the browser for a future visit.</td>
    </tr>
    <tr>
      <td><strong>“Why is this medicine<br>shown here?”</strong></td>
      <td>Inspect the connection. The app shows whether the record gives a reason or the app found a <strong>Possible match · review</strong> suggestion. Patients can remove a suggested placement from their view while keeping the prescription in their medi­cation list.</td>
    </tr>
    <tr>
      <td><strong>“What details do I remember<br>that the chart misses?”</strong></td>
      <td>Use <strong>Add to your health history</strong> to capture a detail or note in your own words. Review allergies or intolerances and revisit the review history to see what was recorded during the session.</td>
    </tr>
    <tr>
      <td><strong>“What does the next<br>clinician need to know?”</strong></td>
      <td>Use <strong>Share my health information</strong> to select and preview a summary. After SMART sign-in with an eligible synthetic record, create a SMART Health Link and let the recipient scan its QR code. This is the <strong>Kill the Clipboard</strong> workflow described below.</td>
    </tr>
  </tbody>
</table>

## Requirement 2 — FHIR data retrieval and use

All clinical record requests listed below use `GET`. `{id}` is the patient ID from the authorized SMART session. Each search requests 100 results per page (`_count=100`). The app follows the next-page links and checks that every clinical record belongs to that patient.

<table>
  <thead>
    <tr>
      <th scope="col" width="248">FHIR resource</th>
      <th scope="col">Used for</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><code>Patient</code></td>
      <td>Identifies the patient shown in the timeline header.</td>
    </tr>
    <tr>
      <td><code>Condition</code></td>
      <td>Shows diagnoses and changes over time.</td>
    </tr>
    <tr>
      <td><code>Medication&#8203;Request</code></td>
      <td>Shows prescription orders, directions and dates.</td>
    </tr>
    <tr>
      <td><code>Medication&#8203;Dispense</code></td>
      <td>Shows when a pharmacy dispensed a medicine.</td>
    </tr>
    <tr>
      <td><code>Medication&#8203;Admin&#8203;istration</code></td>
      <td>Shows when a medicine was given.</td>
    </tr>
    <tr>
      <td><code>Allergy&#8203;Intolerance</code></td>
      <td>Lists allergies and reported reactions.</td>
    </tr>
    <tr>
      <td><code>Obser&#8203;vation</code></td>
      <td>Tracks lab results, blood pressure and other readings.</td>
    </tr>
    <tr>
      <td><code>Encounter</code></td>
      <td>Shows hospital stays, urgent care visits and office visits.</td>
    </tr>
    <tr>
      <td><code>Immuni&#8203;zation</code></td>
      <td>Lists recorded vaccines.</td>
    </tr>
    <tr>
      <td><code>Procedure</code></td>
      <td>Shows tests and procedures that were performed.</td>
    </tr>
    <tr>
      <td><code>Diagnostic&#8203;Report</code></td>
      <td>Shows findings and conclusions from reports.</td>
    </tr>
  </tbody>
</table>

**Requests**

```http
GET Patient/{id}
GET Condition?patient={id}&_count=100
GET MedicationRequest?patient={id}&_count=100&_include=MedicationRequest:medication
GET MedicationDispense?patient={id}&_count=100&_include=MedicationDispense:medication
GET MedicationAdministration?patient={id}&_count=100&_include=MedicationAdministration:medication
GET AllergyIntolerance?patient={id}&_count=100
GET Observation?patient={id}&_count=100
GET Encounter?patient={id}&_count=100
GET Immunization?patient={id}&_count=100
GET Procedure?patient={id}&_count=100
GET DiagnosticReport?patient={id}&_count=100
```

The three medication searches use `_include=...:medication` to retrieve linked `Medication` records in the same call, when the server supports the include. If that search fails, the app retries the patient search without `_include`.

## Requirement 3 — SMART workflow and settings

Health Through Time uses a **patient standalone launch**. Patients start from the app and select a synthetic record. SMART authorization gives the browser permission to read that record and supplies the patient ID used to build the timeline.

<table>
  <thead>
    <tr>
      <th scope="col" width="164">Launch setting</th>
      <th scope="col">How Health Through Time uses it</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td>Launch type</td>
      <td><code>3</code> selects patient standalone mode in the SMART Health IT R4 sandbox. The launch options include the chosen patient ID and skip the sandbox’s second patient picker.</td>
    </tr>
    <tr>
      <td>FHIR server (<code>iss</code>)</td>
      <td>The launch page builds the server address from the encoded sandbox options. The SMART client uses that address to discover where to request authorization and exchange the code for a token.</td>
    </tr>
    <tr>
      <td>Client ID</td>
      <td><code>my_web_app</code> identifies this public browser app to the sandbox. The app runs without a client secret.</td>
    </tr>
    <tr>
      <td>Redirect URI</td>
      <td><code>index.html</code> is the return page after authorization. On GitHub Pages it resolves to <a href="https://qrx1239.github.io/Health_Through_Time/index.html">the hosted return page</a>.</td>
    </tr>
    <tr>
      <td>Client library</td>
      <td><code>fhirclient</code> version 3.0.1, loaded from jsDelivr, handles the authorization flow and sends the access token with authorized FHIR requests.</td>
    </tr>
  </tbody>
</table>

The configured FHIR server address follows this pattern:

```text
https://launch.smarthealthit.org/v/r4/sim/{encoded-launch-options}/fhir
```

### Requested permissions

A *scope* describes what the app asks the sandbox to allow. `launch/patient` requests the selected patient’s ID. `openid` and `fhirUser` request the signed-in user’s identity. The following scopes request read access to the resources used in Requirement 2.

```text
patient/Patient.read
patient/AllergyIntolerance.read
patient/Condition.read
patient/MedicationRequest.read
patient/MedicationDispense.read
patient/MedicationAdministration.read
patient/Immunization.read
patient/Observation.read
patient/Encounter.read
patient/Procedure.read
patient/DiagnosticReport.read
```

### From sign-in to timeline

1. **Select a patient.** The launch page places the selected synthetic patient ID in the sandbox launch options and calls `FHIR.oauth2.authorize()` with the server address, client ID, requested scopes and redirect URI.
2. **Return to the app.** After authorization, the sandbox redirects the browser to `index.html` with a short-lived authorization code and a `state` value that ties the response to the launch. The startup script calls `FHIR.oauth2.ready()` to complete the code exchange and obtain an authorized client.
3. **Verify the record.** The app requires a patient ID in the authorized session. It calls `client.patient.read()` and checks that the returned ID matches. A missing or mismatched ID stops the timeline from loading.
4. **Load the timeline.** The app uses `client.request()` for the patient-scoped searches in Requirement 2. If a resource search fails, **Record availability** identifies the missing resource type and the timeline uses the records that loaded.

[Launch configuration](launch.html) · [Session initialization](assets/start.js) · [Sequence diagram](#sequence-diagram)

## Requirement 4 — Accurate and understandable information

Patients can read a condition’s timeline from left to right to see when events happened. The legends beneath timeline rows explain the symbols used in each section. Select a marker to open its details, or choose **Read my story** for a written account of the condition’s history.

<table>
  <thead>
    <tr>
      <th scope="col" width="194">Timeline item</th>
      <th scope="col">Meaning</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td>Visit icon</td>
      <td>Select the icon to see the type of visit, when it happened and the recorded reason, when available. Nearby medi­cation changes give patients a starting point for questions about the visit.</td>
    </tr>
    <tr>
      <td>Milestone flag</td>
      <td>Select a flag to see what changed and when it was recorded. For a change in heart failure symptom class, <strong>Improved</strong>, <strong>Worse</strong> or <strong>No change</strong> appears alongside an explanation of how symptoms affect activity. Patients can also read the care team’s original note.</td>
    </tr>
    <tr>
      <td>Medication bar</td>
      <td>The legend distinguishes recorded supply or reported use from <strong>Discontinued / no longer taking</strong>. An order marks when a medicine was prescribed. Patients can review the directions and record how they actually take it.</td>
    </tr>
    <tr>
      <td>Medication symbols</td>
      <td>A diamond means <strong>Directions changed</strong>. An exclamation mark means <strong>Needs your review</strong>. The legend also identifies order and administration markers when they appear.</td>
    </tr>
    <tr>
      <td>Lab or vital sign</td>
      <td>An upward triangle means above range, a downward triangle means below range, and a filled circle means within range. An open circle means <strong>Range varies</strong>. Select a point for its date, value and units. The detail panel identifies a lab interpretation, a lab-supplied range or, for supported tests, a general adult range used for comparison. The connecting line shows the sequence of readings.</td>
    </tr>
    <tr>
      <td>Test or procedure</td>
      <td>The legend distinguishes <strong>Test with a report</strong>, <strong>Test done, no report found</strong> and <strong>Procedure</strong>. Select the item to see the recorded details and any available findings.</td>
    </tr>
    <tr>
      <td>Patient contri­bution</td>
      <td>The <strong>Patient-reported information</strong> legend identifies details patients added themselves. Patients can compare their account with the clinical record.</td>
    </tr>
  </tbody>
</table>

**Why an item appears.** Patients can inspect a medicine’s connection to a condition. The app identifies reasons documented in the record and labels suggested associations for review. Dates show which event came first. When the care team documented why treatment changed, patients can open the note to read that explanation.

**When information is missing.** The timeline opens to five years of history. Patients can choose **All time** to look for older events and check **Record availability** to see which requests succeeded or failed. A missing report or an empty row alone cannot establish that a test or visit never happened.

## Requirement 5 — Responsible handling of information

Health Through Time is a classroom demonstration for synthetic records. It requests read access to the SMART sandbox. Reviewing a medicine, saving a question or preparing a summary leaves the original clinical record unchanged.

<table>
  <thead>
    <tr>
      <th scope="col" width="192">Saved item</th>
      <th scope="col">Where it goes and how long it lasts</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td>Medication review</td>
      <td>Details patients enter about how they take a medicine stay in the open app session. Refreshing or closing the page clears those session edits.</td>
    </tr>
    <tr>
      <td>Timeline preferences</td>
      <td>Named timeline views and condition display preferences are saved for the patient in the browser’s local storage. Patients can reopen them in the same browser on the same device.</td>
    </tr>
    <tr>
      <td>Visit draft</td>
      <td><strong>Save for my visit</strong> adds a concern to the draft. <strong>For my next visit</strong> saves questions, concerns and record selections in the same browser’s local storage. They remain after the app closes. Saving a draft does not notify the care team.</td>
    </tr>
  </tbody>
</table>

Signing out clears the tab’s session storage and returns to the app’s welcome page. Visit drafts and saved preferences stay in local storage. Patients can use **Clear visit draft** to remove the draft after confirmation. Clearing the site’s browser data also removes locally saved drafts and preferences. On a shared device, someone with access to the same browser profile and patient view could see the draft.

### What gets shared

1. **Preview the contents.** Under **Share my health information**, patients can review the selected categories and records. Questions entered in the visit draft appear under **For my next visit** in the preview, along with any concerns or discussion records selected for inclusion. The summary includes the synthetic patient’s name and, when available, date of birth.
2. **Create the link.** For an eligible synthetic record, the browser builds a FHIR document from the preview, encrypts it locally and uploads the encrypted snapshot to the public demo service at `api.vaxx.link`. The SMART access token stays out of the shared document and upload.
3. **Give the recipient access.** The viewer link and QR code carry the information needed to decrypt the snapshot. Anyone who receives either can read or forward it. Editing or clearing the local draft leaves an existing snapshot unchanged. The demo does not verify link expiration or revocation.

[Browser storage and preview](assets/app.js) · [Health link creation](assets/health-link.js)

## Requirement 6 — Kill the Clipboard

Patients can bring a selected summary to intake so they can review medications, conditions and questions with their care team without reconstructing their history from memory. To try the full QR workflow, use SMART sign-in and choose a sandbox record with an identifier whose system is `https://health-through-time.example/synthetic`. Link creation requires both the synthetic marker and a supported SMART Health IT server.

1. **Open the sharing dialog.** On the patient timeline, select **Share my health information**.
2. **Choose what to include.** Under **Include in summary**, medications and chronic diagnoses start selected when available. Patients can turn categories on or off for this handoff. Under **For my next visit**, they can also enter a question and choose individual records or saved concerns to discuss.
3. **Check the preview.** Read **Summary preview** to see the effect of each choice. For example, patients can check that a question and the lab reading they want to discuss appear together. If the preview includes an unwanted category or record, change the selection and check again. The shared document also includes the synthetic patient’s name and available date of birth.
4. **Create the QR code.** Select **Create health link**. The browser turns the preview into a FHIR summary, encrypts it locally and uploads the encrypted snapshot to the demo service. When the link is ready, the app displays a QR code for that snapshot.
5. **Review it with the recipient.** The recipient can scan the code with a phone camera. Patients can also select **Open shared summary** to check the recipient’s view or **Copy link** to share the same snapshot. Anyone who receives the code or link can read it.

To revise a snapshot, select **Change selected information**, review the updated preview and create a new link. The earlier link still points to its original snapshot.

[Health link implementation](assets/health-link.js) · [Original classroom summary](summary.html) · [Sequence diagram](#sequence-diagram)

## Sequence diagram

Read from top to bottom. Patients authorize access, open their timeline and can save a visit draft in their browser. Sharing begins when they open **Share my health information**. They can change their selections under **Include in summary** or **For my next visit**, check the result in **Summary preview**, then choose **Create health link**. The last steps show the encrypted upload, QR code creation and recipient handoff.

![Sequence diagram from SMART sign-in through patient record retrieval, visit preparation, summary preview, QR code creation and recipient scan](health-through-time-sequence.svg)

## Repository guide

<table>
  <thead>
    <tr>
      <th scope="col" width="192">File</th>
      <th scope="col">Responsibility</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><a href="launch.html">Launch page</a></td>
      <td>Selects the synthetic patient and starts SMART authorization</td>
    </tr>
    <tr>
      <td><a href="index.html">App page</a> · <a href="assets/start.js">start.js</a></td>
      <td>Open the app, restore the session and load records</td>
    </tr>
    <tr>
      <td><a href="assets/fhir-data.js">FHIR mapping</a></td>
      <td>Maps FHIR resources into condition histories and timeline entries</td>
    </tr>
    <tr>
      <td><a href="assets/app.js">app.js</a> · <a href="assets/app-template.json">template</a></td>
      <td>Build the patient views, visit draft and sharing preview</td>
    </tr>
    <tr>
      <td><a href="assets/app.css">app.css</a></td>
      <td>Defines timeline, panel and responsive layout styles</td>
    </tr>
    <tr>
      <td><a href="assets/health-link.js">Health link</a></td>
      <td>Builds and encrypts the selected synthetic summary</td>
    </tr>
  </tbody>
</table>
