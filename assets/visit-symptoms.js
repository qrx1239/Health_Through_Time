// Draft suggestions for review. Match only the condition the patient selected.
window.HTT_VISIT_SYMPTOMS = [
  [/heart failure/i, ['Shortness of breath', 'Swelling in legs or ankles', 'Trouble breathing lying down', 'Sudden weight gain', 'Very tired']],
  [/type (2|II) diabetes|diabetes mellitus type (2|II)/i, ['Very thirsty', 'Peeing a lot', 'Blurry vision', 'Shaky or sweaty', 'Very tired']],
  [/chronic kidney disease/i, ['Swelling', 'Peeing less', 'Itchy skin', 'Upset stomach', 'Very tired']],
  [/^(?:essential (?:\(primary\) )?hypertension|hypertension|high blood pressure)\b/i, ['Headache', 'Dizziness', 'Blurry vision', 'Chest pain', 'Shortness of breath']],
  [/high cholesterol|hypercholesterolemia/i, []]
];

// Draft lists for the demo. Use a vetted source such as MedlinePlus or a standard code set in production.
window.HTT_VISIT_WORDS = {
  diagnoses: ['Pneumonia', 'Concussion', 'Sprained ankle', 'Broken bone', 'Flu', 'COVID-19', 'Urinary tract infection',
    'Kidney stone', 'Heart failure flare', 'High blood sugar', 'Low blood sugar', 'Dehydration',
    'Stroke', 'Heart attack', 'Allergic reaction', 'Cut or wound', 'Asthma attack'],
  conditions: ['Asthma', 'Atrial fibrillation', 'COPD', 'Gout', 'High cholesterol', 'Hypothyroidism',
    'Macular degeneration', 'Migraine', 'Osteoarthritis', 'Sleep apnea'],
  symptoms: ['Back pain', 'Chest pain', 'Chills', 'Confusion', 'Constipation', 'Cough', 'Diarrhea',
    'Dizziness', 'Fainting', 'Fever', 'Headache', 'Itchy skin', 'Joint pain', 'Loss of appetite',
    'Nausea', 'Numbness', 'Racing heart', 'Rash', 'Shortness of breath', 'Sore throat',
    'Stomach pain', 'Swelling', 'Trouble sleeping', 'Very tired', 'Vomiting']
};
