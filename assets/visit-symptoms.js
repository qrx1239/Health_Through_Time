// Draft suggestions for review. Match only the condition the patient selected.
window.HTT_VISIT_SYMPTOMS = [
  [/heart failure/i, ['Shortness of breath', 'Swelling in legs or ankles', 'Trouble breathing lying down', 'Sudden weight gain', 'Very tired']],
  [/type (2|II) diabetes|diabetes mellitus type (2|II)/i, ['Very thirsty', 'Peeing a lot', 'Blurry vision', 'Shaky or sweaty', 'Very tired']],
  [/chronic kidney disease/i, ['Swelling', 'Peeing less', 'Itchy skin', 'Upset stomach', 'Very tired']],
  [/^(?:essential (?:\(primary\) )?hypertension|hypertension|high blood pressure)\b/i, ['Headache', 'Dizziness', 'Blurry vision', 'Chest pain', 'Shortness of breath']],
  [/high cholesterol|hypercholesterolemia/i, []]
];
