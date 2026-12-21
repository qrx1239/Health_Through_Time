(function(root){
'use strict';
// Short, general educational explanations. Not an interpretation of an individual result.
const entries=[
[['33914-3','62238-1','98979-8','48642-3','48643-1'],['egfr','estimated glomerular filtration rate'],'This test estimates how well your kidneys filter waste from your blood.','https://medlineplus.gov/lab-tests/glomerular-filtration-rate-gfr-test/'],
[['2160-0','38483-4'],['creatinine'],'This test measures a waste product in your blood. Your kidneys help remove it.','https://medlineplus.gov/lab-tests/creatinine-test/'],
[['2823-3','6298-4'],['potassium'],'This test measures a mineral that helps your heart, nerves, and muscles work.','https://medlineplus.gov/lab-tests/potassium-blood-test/'],
[['2951-2'],['sodium'],'This test measures a mineral that helps balance water in your body. It also helps your nerves and muscles work.','https://medlineplus.gov/lab-tests/sodium-blood-test/'],
[['3094-0'],['bun','blood urea nitrogen'],'This test measures a waste product in your blood. It helps check how well your kidneys work.','https://medlineplus.gov/lab-tests/bun-blood-urea-nitrogen/'],
[['2075-0'],['chloride'],'This test measures a mineral that helps balance fluids and acids in your body.','https://medlineplus.gov/lab-tests/chloride-blood-test/'],
[['2028-9'],['co2','carbon dioxide','total carbon dioxide'],'This test helps check the balance of acids in your blood.','https://medlineplus.gov/lab-tests/carbon-dioxide-co2-in-blood/'],
[['17861-6'],['calcium','total calcium'],'This test measures calcium in your blood. Calcium helps your bones, muscles, and nerves work.','https://medlineplus.gov/lab-tests/calcium-blood-test/'],
[['1751-7'],['albumin'],'This test measures a protein made by your liver. It helps keep fluid inside your blood vessels.','https://medlineplus.gov/lab-tests/albumin-blood-test/'],
[['2885-2'],['total protein'],'This test measures the total amount of certain proteins in your blood.','https://medlineplus.gov/lab-tests/total-protein-and-albumin-globulin-a-g-ratio/'],
[['1975-2'],['total bilirubin','bilirubin total'],'This test measures a substance made when old red blood cells break down. Your liver helps remove it.','https://medlineplus.gov/lab-tests/bilirubin-blood-test/'],
[['1742-6'],['alt','alanine aminotransferase'],'This test measures a substance found mostly in your liver. Its level can rise when liver cells are damaged.','https://medlineplus.gov/lab-tests/alt-blood-test/'],
[['1920-8'],['ast','aspartate aminotransferase'],'This test measures a substance found in your liver, muscles, and other parts of your body.','https://medlineplus.gov/lab-tests/ast-test/'],
[['6768-6'],['alkaline phosphatase','alp'],'This test measures a substance found mostly in your liver and bones.','https://medlineplus.gov/lab-tests/alkaline-phosphatase/'],
[['2345-7','2339-0'],['glucose','blood glucose'],'This test measures how much sugar is in your blood.','https://medlineplus.gov/lab-tests/blood-glucose-test/'],
[['4548-4','17856-6'],['hemoglobin a1c','hba1c','a1c'],'This test shows your average blood sugar over the past two to three months.','https://medlineplus.gov/lab-tests/hemoglobin-a1c-hba1c-test/'],
[['718-7'],['hemoglobin'],'This test measures a protein in red blood cells that carries oxygen around your body.','https://medlineplus.gov/lab-tests/hemoglobin-test/'],
[['4544-3'],['hematocrit'],'This test shows how much of your blood is made up of red blood cells.','https://medlineplus.gov/lab-tests/hematocrit-test/'],
[['6690-2'],['white blood cell count','wbc'],'This test counts white blood cells. These cells help your body fight infections.','https://medlineplus.gov/lab-tests/white-blood-count-wbc/'],
[['777-3'],['platelets','platelet count'],'This test counts tiny blood cells that help stop bleeding by forming clots.','https://medlineplus.gov/lab-tests/platelet-tests/'],
[['789-8'],['red blood cell count','rbc'],'This test counts red blood cells. These cells carry oxygen through your body.','https://medlineplus.gov/lab-tests/red-blood-cell-rbc-count/'],
[['2093-3'],['total cholesterol','cholesterol'],'This test measures the total amount of cholesterol in your blood.','https://medlineplus.gov/lab-tests/cholesterol-levels/'],
[['2089-1','13457-7','18262-6'],['ldl','ldl cholesterol'],'This test measures a type of cholesterol that can build up inside blood vessels.','https://medlineplus.gov/lab-tests/cholesterol-levels/'],
[['2085-9'],['hdl','hdl cholesterol'],'This test measures a type of cholesterol that helps carry cholesterol away from your blood vessels.','https://medlineplus.gov/lab-tests/cholesterol-levels/'],
[['2571-8'],['triglycerides'],'This test measures a type of fat in your blood.','https://medlineplus.gov/lab-tests/triglycerides-test/'],
[['3016-3'],['tsh','thyroid stimulating hormone'],'This test measures a hormone that helps control how your thyroid gland works.','https://medlineplus.gov/lab-tests/tsh-thyroid-stimulating-hormone-test/'],
[['33762-6'],['nt-probnp','nt pro bnp','n-terminal pro b-type natriuretic peptide'],'This test measures a substance released by your heart when it is under extra stress.','https://medlineplus.gov/lab-tests/natriuretic-peptide-tests-bnp-nt-probnp/'],
[['30934-4'],['bnp','b-type natriuretic peptide'],'This test measures a hormone released by your heart when it is under extra stress.','https://medlineplus.gov/lab-tests/natriuretic-peptide-tests-bnp-nt-probnp/'],
[['10230-1','8807-0','18043-0'],['lvef','left ventricular ejection fraction','ejection fraction','lv ejection fraction','left ventricular ejection fraction lvef','ejection fraction lvef','lv ejection fraction lvef','left ventricular ejection fraction percent','lvef percent'],'This measures the percentage of blood your heart’s main pumping chamber pushes out with each beat. It helps show how well your heart pumps blood.','https://www.heart.org/en/health-topics/heart-failure/diagnosing-heart-failure/ejection-fraction-heart-failure-measurement'],
[['8310-5'],['body temperature','temperature'],'This measures how warm your body is.','https://medlineplus.gov/ency/article/002341.htm'],
[['8867-4'],['heart rate','pulse'],'This measures how many times your heart beats in one minute.','https://medlineplus.gov/ency/article/003399.htm'],
[['8480-6'],['systolic blood pressure'],'This is the top blood pressure number. It measures the pressure in your blood vessels when your heart beats.','https://medlineplus.gov/bloodpressure.html'],
[['8462-4'],['diastolic blood pressure'],'This is the bottom blood pressure number. It measures the pressure in your blood vessels between heartbeats.','https://medlineplus.gov/bloodpressure.html'],
[['59408-5','2708-6'],['oxygen saturation','spo2'],'This measures how much oxygen your blood is carrying.','https://medlineplus.gov/lab-tests/pulse-oximetry/'],
[[],['echocardiogram','echocardiography','transthoracic echocardiogram','transthoracic echocardiography','tte'],'This test uses sound waves to make pictures of your heart. It shows how your heart moves and pumps blood.','https://medlineplus.gov/ency/article/003869.htm'],
[[],['electrocardiogram','ecg','ekg'],'This test records the electrical signals in your heart. It helps check your heart rate and rhythm.','https://medlineplus.gov/lab-tests/electrocardiogram/'],
[[],['chest x ray','chest radiograph'],'This test uses a small amount of radiation to take pictures of your lungs, heart, and chest.','https://medlineplus.gov/ency/article/003804.htm'],
[[],['ct scan','computed tomography'],'This test uses X-rays and a computer to make detailed pictures of the inside of your body.','https://medlineplus.gov/ctscans.html'],
[[],['mri','magnetic resonance imaging'],'This test uses a strong magnet and radio waves to make pictures of the inside of your body.','https://medlineplus.gov/mriscans.html'],
[[],['ultrasound'],'This test uses sound waves to make pictures of the inside of your body.','https://medlineplus.gov/lab-tests/sonogram/']
];
const normalize=s=>String(s||'').toLowerCase().replace(/\s*\((?:serum(?: or plasma)?|plasma|blood|serum\/plasma)\)\s*/g,' ').replace(/[^a-z0-9]+/g,' ').trim();
function lookup(test){
 const codes=(test.concept?.coding||[]).filter(x=>x.system==='http://loinc.org').map(x=>x.code);
 let match=entries.find(e=>e[0].some(c=>codes.includes(c)));
 if(!match){const names=[test.sourceName,test.name,test.displayName,...(test.concept?.coding||[]).map(x=>x.display)].map(normalize).filter(Boolean);
   // Exact-name fallback for recognized terms; never use a right ventricular result as LVEF.
   match=entries.find(e=>e[1].some(n=>names.includes(normalize(n))));
   if(!match&&names.some(n=>!/(?:right ventricular|right ventricle|rvef|rv ejection)/.test(n)&&(/^(?:lv |left ventricular )?ejection fraction(?: |$)/.test(n)||/^lvef(?: |$)/.test(n))))match=entries.find(e=>e[1].includes('lvef'));
 }
 return match?{text:match[2],source:match[3]}:null;
}
root.HTT_TEST_EDUCATION={lookup};
})(window);
