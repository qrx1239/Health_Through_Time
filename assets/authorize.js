// Shared by the patient picker and in-tab SMART reauthorization.
function authorize(patientId) {
  // Slot 2 is the patient id. Slot 5 (the 1) is skip_login, so the sandbox
  // does not show its 10-person dropdown.
  var launchOptions = [
    3, patientId, "", "AUTO",
    1, 0, 0,
    "", "", "", "", "", "", "",
    0, 1, ""
  ];
  var sandboxIss = "https://launch.smarthealthit.org/v/r4/sim/"
    + btoa(JSON.stringify(launchOptions)).replace(/=+$/g, "").replace(/\+/g, "-").replace(/\//g, "_")
    + "/fhir";

  return FHIR.oauth2.authorize({
    clientId: "my_web_app",
    scope: "launch/patient openid fhirUser patient/Patient.read patient/AllergyIntolerance.read patient/Condition.read patient/MedicationRequest.read patient/MedicationStatement.read patient/MedicationDispense.read patient/MedicationAdministration.read patient/Immunization.read patient/Observation.read patient/Encounter.read patient/Procedure.read patient/DiagnosticReport.read",
    redirectUri: "index.html",
    iss: sandboxIss
  });
}
