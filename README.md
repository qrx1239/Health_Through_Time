# Health Through Time

**Health Through Time** is a patient-facing SMART on FHIR app that helps people understand their health history. It brings visits, medications, test results and condition changes together on one timeline, so patients can see what changed, when it changed and how it all connects.

It's built for anyone whose health story is spread across different visits and doctors, whether they're managing a long-term condition, recovering from a hospital stay, keeping track of a new diagnosis or helping a family member.

Patients can select a condition to see medication changes side by side with test results and visits. They can open the original records, read their care team's notes to understand why a change was made and record how they actually take a medicine at home. As they review their timeline, patients can use **For my next visit** to save questions and concerns alongside relevant records. Keeping these details together helps them remember what to bring up with their provider and feel more prepared for their appointment.

[Open the app](https://qrx1239.github.io/Health_Through_Time/) · [View the sequence diagram](#sequence-diagram)

## Launch instructions

This classroom demo uses fictional patient records in the SMART Health IT sandbox. Use synthetic information only, including anything you type into the app.

1. [Open Health Through Time](https://qrx1239.github.io/Health_Through_Time/) and select **Sign in to see your timeline**.
2. On the [launch page](https://qrx1239.github.io/Health_Through_Time/launch.html), select **Browse patients**, choose a synthetic patient and approve access to the record.
3. Choose a condition. Select a visit, medication bar or test result to see the details behind it. The timeline opens to the last five years. Choose **All time** to see earlier records.
4. Open **For my next visit** to jot down a question and select a record to go with it. You can return to the draft in the same browser without sharing it.

## Requirement 1 — Purpose and patient workflow

Patients can start with a question about their health, explore the records that help answer it and make a note of anything they still want to ask their provider.

| Patient&nbsp;question | What patients can do |
| :--- | :--- |
| **“What&nbsp;changed<br>since&nbsp;my&nbsp;diagnosis?”** | Follow a condition’s timeline to see visits, medication changes and test results in order. Choose **Read my story** for a written account, then open a linked record for more detail. |
| **“How&nbsp;have&nbsp;my<br>results&nbsp;changed?”** | Use **Choose what to show** to add lab results, vital signs, procedures or studies. A patient tracking high blood pressure can compare readings before and after a prescription change. The app keeps results with different units or reference ranges separate. |
| **“Why&nbsp;did&nbsp;my<br>treatment&nbsp;change?”** | Open a milestone or medication entry to look for the care team’s explanation. When the reason is documented, patients can read the original note. A **Possible match · review** label means the app suggested a connection between a medicine and a condition. Patients can remove that suggestion and keep the prescription in their medication list. |
| **“Does&nbsp;my&nbsp;medication&nbsp;list<br>match&nbsp;what&nbsp;I&nbsp;take&nbsp;at&nbsp;home?”** | Patients can indicate whether they take a medicine or are unsure. They can record their usual dose and schedule and compare both with the prescription directions. If a medicine is missing, they can search by name and strength or enter it manually. |
| **“What’s&nbsp;missing<br>from&nbsp;my&nbsp;record?”** | Patients can describe a symptom or care they received elsewhere in their own words. They can also review allergies and intolerances and look back at earlier reviews during the session. |
| **“Can&nbsp;I&nbsp;come&nbsp;back<br>to&nbsp;this&nbsp;view?”** | Choose conditions, narrow the date range and hide rows to focus on a particular concern. Use **Save my timeline** to name the view and reopen it later for the same patient in the same browser. |
| **“What&nbsp;do&nbsp;I&nbsp;want&nbsp;to<br>bring&nbsp;up&nbsp;at&nbsp;my&nbsp;appointment?”** | Use **Save for my visit** to keep a concern as it comes up. In **For my next visit**, patients can add questions, select relevant records and review everything together before the appointment. |
| **“What&nbsp;would&nbsp;help&nbsp;my&nbsp;provider<br>understand&nbsp;my&nbsp;history?”** | Open **Share my health information** to choose which details to include and preview the summary. With an eligible synthetic record, patients can share it by QR code or link. |

## Requirement 2 — FHIR data retrieval and use

The timeline brings together several kinds of records from the same patient’s chart. FHIR is the standard the app uses to retrieve them. Each type of record, called a *resource*, answers a different question about the patient’s history.

| FHIR&nbsp;resource | Used for |
| :--- | :--- |
| `Patient` | Identifies the patient shown in the timeline header. |
| `Condition` | Shows diagnoses and changes over time. |
| `MedicationRequest` | Shows prescription orders, directions and dates. |
| `MedicationDispense` | Shows when a pharmacy dispensed a medicine. |
| `MedicationAdministration` | Shows when a medicine was given. |
| `AllergyIntolerance` | Lists allergies and reported reactions. |
| `Observation` | Tracks lab results, blood pressure and other readings. |
| `Encounter` | Shows hospital stays, urgent care visits and office visits. |
| `Immunization` | Lists recorded vaccines. |
| `Procedure` | Shows tests and procedures that were performed. |
| `DiagnosticReport` | Shows findings and conclusions from reports. |

### How the app retrieves records

All requests below use `GET`. `{id}` is the patient ID from the authorized SMART session. Each search requests 100 results per page (`_count=100`). The app follows the next-page links and checks that the clinical records belong to the selected patient.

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

Patients start in Health Through Time and choose a synthetic patient in the sandbox. This is called a **patient standalone launch**. SMART authorization gives the app permission to read the selected record. The app checks the patient ID before displaying the timeline so that visits, medicines and results belong to the same person.

| Launch&nbsp;setting | How Health Through Time uses it |
| :--- | :--- |
| **Launch&nbsp;type** | `3` selects patient standalone mode in the SMART Health IT R4 sandbox. The launch options include the chosen patient ID and skip the sandbox’s second patient picker. |
| **FHIR&nbsp;server&nbsp;(`iss`)** | The launch page builds the server address from the encoded sandbox options. The SMART client uses that address to discover where to request authorization and exchange the code for a token. |
| **Client&nbsp;ID** | `my_web_app` identifies this public browser app to the sandbox. The app runs without a client secret. |
| **Redirect&nbsp;URI** | `index.html` is the return page after authorization. On GitHub Pages it resolves to [the hosted return page](https://qrx1239.github.io/Health_Through_Time/index.html). |
| **Client&nbsp;library** | `fhirclient` version 3.0.1, loaded from jsDelivr, handles the authorization flow and sends the access token with authorized FHIR requests. |

**FHIR server address pattern**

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

Read a condition’s timeline from left to right. To see what was happening around the time of a medication change, find the medication bar and look above or below it for visits and test results near the same date. Select a symbol for details or check the legend beneath the row.

| Timeline&nbsp;item | Meaning |
| :--- | :--- |
| **Visit&nbsp;icon** | Select the icon to see the type of visit, when it happened and the recorded reason, when available. Nearby medication changes give patients a starting point for questions about the visit. |
| **Milestone&nbsp;flag** | Select a flag to see what changed and when it was recorded. For a change in heart failure symptom class, **Improved**, **Worse** or **No change** appears alongside an explanation of how symptoms affect activity. Patients can also read the care team’s original note. |
| **Medication&nbsp;bar** | The legend distinguishes recorded supply or reported use from **Discontinued / no longer taking**. An order marks when a medicine was prescribed. Patients can review the directions and record how they actually take it. |
| **Medication&nbsp;symbols** | A diamond means **Directions changed**. An exclamation mark means **Needs your review**. The legend also identifies order and administration markers when they appear. |
| **Lab&nbsp;or&nbsp;vital&nbsp;sign** | An upward triangle means above range, a downward triangle means below range, and a filled circle means within range. An open circle means **Range varies**. Select a point for its date, value and units. The detail panel identifies a lab interpretation, a lab-supplied range or, for supported tests, a general adult range used for comparison. The connecting line shows the sequence of readings. |
| **Test&nbsp;or&nbsp;procedure** | The legend distinguishes **Test with a report**, **Test done, no report found** and **Procedure**. Select the item to see the recorded details and any available findings. |
| **Patient&nbsp;contribution** | The **Patient-reported information** legend identifies details patients added themselves. Patients can compare their account with the clinical record. |

### What the record can explain

Dates show the order of events. A test result near a medication change can give a patient a useful question to ask, but timing alone cannot explain why the care team changed the prescription. Look for a documented reason in the original note. Treat a **Possible match · review** label as a suggestion to check with the care team.

### When something seems to be missing

Choose **All time** to include older events and check which rows are visible. Then open **Record availability** to see which requests succeeded or failed. An empty row or a missing report doesn’t necessarily mean a visit or test never happened.

## Requirement 5 — Responsible handling of information

The app has read-only access to the sandbox record. Patients can compare their own account with the chart, customize the timeline and prepare for a visit without changing the original record. What they can return to depends on where the app saves each item.

| Saved&nbsp;item | Where it goes and how long it lasts |
| :--- | :--- |
| **Medication&nbsp;review** | Details patients enter about how they take a medicine stay in the open app session. Refreshing or closing the page clears those session edits. |
| **Timeline&nbsp;preferences** | Named timeline views and condition display preferences are saved for the patient in the browser’s local storage. Patients can reopen them in the same browser on the same device. |
| **Visit&nbsp;draft** | **Save for my visit** adds a concern to the draft. **For my next visit** saves questions, concerns and record selections in the same browser’s local storage. They remain after the app closes. Saving a draft does not notify the care team. |

**On a shared device**, anyone using the same browser profile with access to that patient’s view could see the visit draft. Signing out clears the tab’s session storage and returns to the welcome page. Drafts and preferences remain in the browser. Select **Clear visit draft** and confirm to remove the draft. Clearing the site’s browser data removes both drafts and preferences.

### What happens when patients share a summary

- **Before sharing**, patients can check **Summary preview** for their questions, selected concerns and records. The summary includes the synthetic patient’s name and, when available, date of birth.
- **When patients select Create health link**, the browser builds a FHIR document from the preview, encrypts it locally and uploads the encrypted snapshot to the public demo service at `api.vaxx.link`. The SMART access token stays out of the document and upload.
- **Anyone with the QR code or link** can read or forward the snapshot. The link contains the information needed to decrypt it. Clearing a draft or creating another link does not revoke an earlier link. The demo does not verify expiration or revocation.

[Browser storage and preview](assets/app.js) · [Health link creation](assets/health-link.js)

## Requirement 6 — Kill the Clipboard

Patients can use a SMART Health Link to bring a summary to check-in. They can review their medicines, conditions and questions with a provider without having to reconstruct their history from memory.

**To try QR sharing**, sign in through SMART and choose a sandbox patient with an identifier whose system is `https://health-through-time.example/synthetic`. Creating a link requires both that marker and a supported SMART Health IT server.

1. **Choose the information to share.** Open **Share my health information** on the timeline. Under **Include in summary**, medications and chronic diagnoses start selected when available. Adjust the categories for this visit.
2. **Bring in the visit draft.** Under **For my next visit**, add or review questions and select saved concerns or individual records to include.
3. **Check the summary.** In **Summary preview**, make sure each question appears with the information that will help the provider answer it. Adjust the selections as needed.
4. **Create a QR code.** Select **Create health link**. The app displays a QR code once the encrypted summary is ready.
5. **Review the summary together.** The recipient can scan the code with a phone camera. Patients can select **Open shared summary** to see the recipient’s view or **Copy link** to share the same snapshot.

To make a correction, select **Change selected information**, review the updated preview and create a new link. The earlier link still opens the original version.

[Health link implementation](assets/health-link.js) · [Original classroom summary](summary.html) · [Sequence diagram](#sequence-diagram)

## Sequence diagram

Follow the diagram from top to bottom to see how SMART sign-in leads to a patient’s timeline. Patients can stop after saving a visit draft in their browser. The remaining steps show optional sharing, from previewing the summary to creating a link and scanning the QR code.

![Sequence diagram from SMART sign-in through patient record retrieval, visit preparation, summary preview, QR code creation and recipient scan](health-through-time-sequence.svg)

## Repository guide

| File | Responsibility |
| :--- | :--- |
| **[Launch&nbsp;page](launch.html)** | Selects the synthetic patient and starts SMART authorization |
| **[App&nbsp;page](index.html)&nbsp;·&nbsp;[start.js](assets/start.js)** | Open the app, restore the session and load records |
| **[FHIR&nbsp;mapping](assets/fhir-data.js)** | Maps FHIR resources into condition histories and timeline entries |
| **[app.js](assets/app.js)&nbsp;·&nbsp;[template](assets/app-template.json)** | Build the patient views, visit draft and sharing preview |
| **[app.css](assets/app.css)** | Defines timeline, panel and responsive layout styles |
| **[Health&nbsp;link](assets/health-link.js)** | Builds and encrypts the selected synthetic summary |
