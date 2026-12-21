# Health Through Time — development roadmap

Recorded December 10, 2026. Baseline: v0.1.0 Patient Prototype; application commit efb2762763d39f035d8924b449de3b39a33ec2d5.

## 1. Stable prototype
Freeze visual design; preserve a demonstration snapshot; publish a prerelease tag; use a development branch for future work. Update README with purpose, screenshots, features, limitations; track issues and regressions. Snapshot branch: release/v0.1.0. A GitHub release/tag still needs to be published.

## 2. Clinical data mapping and validation (next priority)
Build a FHIR R4 mapping and validation workbook with resource, element, source, transformation, missing-data behavior, expected result, and test evidence. Cover Patient, Condition, MedicationRequest, MedicationDispense, MedicationStatement, MedicationAdministration, Observation, DiagnosticReport, Procedure, Encounter, AllergyIntolerance, Immunization, and Provenance; evaluate ExplanationOfBenefit and DocumentReference later.
- Investigate oral tablet records grouped as Route not recorded; distinguish explicit route from formulation-based inference.
- Validate strength, quantity, units, frequency, PRN, dose change dates, discontinuation versus expiration, supply estimation, and brand/generic duplicates.
- Keep orders, fills, administration, reported use, and adherence distinct. Preserve original source and review status.
- Validate condition-medication associations, missing data, historical dates, and patient-reported additions. Never invent missing information.

## 3. Terminology
Start with RxNorm/RxNav for medication autocomplete, ingredient/brand normalization, available strengths and dosage forms, duplicate detection. Evaluate SNOMED CT for clinical concepts, LOINC for tests, ICD-10-CM for diagnoses, UCUM for measurement units, and NDC for products. Review terminology licensing and versioning.
Reference: https://lhncbc.nlm.nih.gov/RxNav/APIs/

## 4. Functional validation checklist
- [ ] Confirm medication and directions
- [ ] Correct strength, quantity, dosage form, frequency, and PRN
- [ ] Report discontinued medication
- [ ] Add missing medication
- [ ] Add samples and OTC medications
- [ ] Preserve source records after patient corrections
- [ ] Validate date filters
- [ ] Validate medication-condition associations
- [ ] Select conditions
- [ ] Select labs and procedures
- [ ] Add patient-reported events
- [ ] Save and restore custom timelines
- [ ] Share selected information through QR workflow
- [ ] Evaluate secure sharing expiration and revocation
- [ ] Verify clinician-friendly shared medication summary
- [ ] Save contributions securely
- [ ] Prevent cross-patient information leakage

## 5. SMART on FHIR and architecture
Test standalone and EHR launch, authorization scopes, session handling, pagination, absent resources, errors, and multiple sandbox environments. Evaluate SMART Health IT sandbox, Epic on FHIR, and Inferno conformance tests. Evaluate a Python/FastAPI backend for persistent contributions, secure sharing, and multiple authorized data sources; not required for every read-only workflow.
References: https://sandbox.smarthealthit.org/ ; https://fhir.epic.com/ ; https://inferno.healthit.gov/test-kits/ ; https://hl7.org/fhir/smart-app-launch/

## 6. Privacy, security, and clinical safety
Before real patient data: authentication, authorization, encryption, storage and retention, audit trail, QR sharing security and revocation, privacy notice, data limitations, threat modeling, and applicable HIPAA/FTC/FDA/state regulatory assessment. Keep synthetic data only in public GitHub and demo environments. Do not claim production readiness or clinical validation until independently verified.

## 7. Usability testing and commercial readiness
Test patients and clinicians without coaching: locate kidney function, identify dose change, correct directions, add doctor sample, find hospitalization, share medication list, explain review symbol. Track task completion, time, errors, requests for assistance, and satisfaction; evaluate accessibility and mobile responsiveness. Consider pilot partners, documentation, and business model after validation.

## Next development sequence
1. Preserve current prototype and publish v0.1.0 prerelease.
2. Comprehensive code and security audit.
3. FHIR data mapping and validation workbook.
4. RxNorm integration.
5. Expand synthetic patients: oncology, diabetes, COPD, heart failure, polypharmacy, incomplete records.
6. Validate every clinical workflow and document test outcomes.

Status: UI prototype established; FHIR data validation next; workflows partially developed; interoperability expansion, production architecture, usability testing, and commercial readiness remain ahead. This is a plan, not a completed audit or a claim that features have passed testing.
