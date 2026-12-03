// Standard test list with adult reference ranges (common Indian lab / kit-insert values).
// Loaded automatically for a new lab, and by "Update standard tests" on the Tests & Rates page.
// Rates are examples only — each lab sets its own rate; updating never changes a lab's rates.
// Every lab should still check ranges against its own analyser / kit insert.
window.STD_TESTS_VER = 5;   // raise when ranges/parameters change, so labs see "Update standard tests"
(function () {
  // n = number result: (name, unit, low, high, lowFemale, highFemale, referenceText)
  const n = (name, unit = "", low = "", high = "", lowF = "", highF = "", ref = "") => ({ name, unit, low: String(low), high: String(high), lowF: String(lowF), highF: String(highF), ref });
  // x = text result: (name, normal text, dropdown choices, unit)
  const x = (name, ref = "", options = "", unit = "") => ({ name, unit, low: "", high: "", lowF: "", highF: "", ref, ...(options ? { options } : {}) });
  // h = sub-heading inside a test (printed only if a result below it is filled)
  const h = name => ({ name, head: true });
  const f = (param, formula) => ({ ...param, formula });
  const sf = (param, formula) => ({ ...param, formula, soft: true });   // auto-filled, but the machine value can be typed over it
  const EGFR = { ...n("eGFR (CKD-EPI 2021)", "mL/min/1.73m²", 90, "", "", "", ">= 90 (60 - 89 mildly reduced; < 60 reduced)"), calc: "egfr" };
  const t = (id, name, category, price, code, sample, method, params, note) => ({ id, name, category, price, code, sample, method, params, ...(note ? { note } : {}), std: window.STD_TESTS_VER });

  const PN = "Negative, Positive", NR = "Non-Reactive, Reactive", GRADE = "Nil, Trace, +, ++, +++, ++++", SEEN = "Not seen, Seen";
  const CELLS = "Nil, 0-1, 1-2, 2-4, 3-5, 4-6, 6-8, 8-10, 10-15, 15-20, Plenty";
  const TITRE = "Negative, 1:20, 1:40, 1:80, 1:160, 1:320, 1:640, Positive";
  const HAEM = "Haematology", BIO = "Biochemistry", HOR = "Hormones / Immunoassay", SER = "Serology", CLIN = "Clinical Pathology";

  window.DEFAULT_TESTS = [
    /* ---------- HAEMATOLOGY ---------- */
    t("cbc", "Complete Blood Count (CBC)", HAEM, 300, "CBC", "EDTA Blood", "Automated Cell Counter", [
      n("Haemoglobin", "g/dL", "13.0", "17.0", "12.0", "15.0"),
      n("Total RBC Count", "million/cumm", 4.5, 5.5, 3.8, 4.8),
      n("PCV / Haematocrit", "%", 40, 50, 36, 46),
      h("Red Cell Indices"),
      sf(n("MCV", "fL", 83, 101), "{PCV / Haematocrit} / {Total RBC Count} * 10"),
      sf(n("MCH", "pg", 27, 32), "{Haemoglobin} / {Total RBC Count} * 10"),
      sf(n("MCHC", "g/dL", 31.5, 34.5), "{Haemoglobin} / {PCV / Haematocrit} * 100"),
      n("RDW-CV", "%", 11.6, "14.0"),
      h("Total Leucocyte Count"),
      n("Total WBC Count", "/cumm", 4000, 11000),
      h("Differential Leucocyte Count"),
      n("Neutrophils", "%", 40, 80),
      n("Lymphocytes", "%", 20, 40),
      n("Eosinophils", "%", 1, 6),
      n("Monocytes", "%", 2, 10),
      n("Basophils", "%", 0, 2),
      h("Platelets"),
      n("Platelet Count", "lakh/cumm", 1.5, 4.1),
      n("MPV", "fL", 7.5, 11.5)]),
    t("hb", "Haemoglobin (Hb)", HAEM, 60, "HB", "EDTA Blood", "", [n("Haemoglobin", "g/dL", "13.0", "17.0", "12.0", "15.0")]),
    t("tlcdlc", "TLC & DLC", HAEM, 120, "TLC/DLC", "EDTA Blood", "", [
      n("Total WBC Count", "/cumm", 4000, 11000),
      h("Differential Leucocyte Count"),
      n("Neutrophils", "%", 40, 80), n("Lymphocytes", "%", 20, 40), n("Eosinophils", "%", 1, 6), n("Monocytes", "%", 2, 10), n("Basophils", "%", 0, 2)]),
    t("plt", "Platelet Count", HAEM, 100, "PLT", "EDTA Blood", "", [n("Platelet Count", "lakh/cumm", 1.5, 4.1)]),
    t("esr", "ESR", HAEM, 80, "ESR", "EDTA Blood", "Westergren", [n("ESR", "mm/1st hr", 0, 15, 0, 20)]),
    t("aec", "Absolute Eosinophil Count (AEC)", HAEM, 150, "AEC", "EDTA Blood", "", [n("Absolute Eosinophil Count", "/cumm", 40, 440)]),
    t("retic", "Reticulocyte Count", HAEM, 200, "RETIC", "EDTA Blood", "Supravital stain", [n("Reticulocyte Count", "%", 0.5, 2.5)]),
    t("bgroup", "Blood Group & Rh", HAEM, 80, "BG", "EDTA Blood", "Slide agglutination", [
      x("ABO Group", "-", "A, B, AB, O"), x("Rh (D) Factor", "-", "Positive, Negative")]),
    t("btct", "Bleeding Time & Clotting Time", HAEM, 100, "BT/CT", "Capillary Blood", "Duke / Capillary tube", [
      n("Bleeding Time (BT)", "min", 1, 5), n("Clotting Time (CT)", "min", 4, 9)]),
    t("pt", "Prothrombin Time (PT / INR)", HAEM, 350, "PT", "Citrated Plasma", "Coagulometer", [
      n("Prothrombin Time (Patient)", "sec", 11, 14), n("Prothrombin Time (Control)", "sec", "", "", "", "", "-"), n("INR", "", 0.8, 1.2)],
      "Therapeutic INR on oral anticoagulants is usually 2.0 - 3.0 (as advised by the doctor)."),
    t("aptt", "APTT", HAEM, 400, "APTT", "Citrated Plasma", "Coagulometer", [
      n("APTT (Patient)", "sec", 25, 35), n("APTT (Control)", "sec", "", "", "", "", "-")]),
    t("pbs", "Peripheral Blood Smear", HAEM, 200, "PBS", "EDTA Blood", "Leishman stain", [
      x("RBC Morphology", "Normocytic Normochromic", "Normocytic Normochromic, Microcytic Hypochromic, Macrocytic, Dimorphic, Anisopoikilocytosis"),
      x("WBC", "Within normal limits", "Within normal limits, Leucocytosis, Leucopenia, Neutrophilia, Lymphocytosis, Eosinophilia"),
      x("Platelets", "Adequate", "Adequate, Reduced, Increased"),
      x("Haemoparasites", "Not seen", SEEN),
      x("Impression", "-")]),
    t("mpsmear", "Malaria Parasite (Smear)", HAEM, 100, "MP", "EDTA Blood", "Thick & thin smear", [
      x("Malaria Parasite", "Not seen", "Not seen, P. vivax seen, P. falciparum seen, Mixed infection")]),
    t("sickling", "Sickling Test", HAEM, 150, "SICK", "EDTA Blood", "Sodium metabisulphite", [x("Sickling Test", "Negative", PN)]),

    /* ---------- BIOCHEMISTRY ---------- */
    t("fbs", "Blood Sugar Fasting", BIO, 60, "FBS", "Fluoride Plasma", "GOD-POD", [
      n("Glucose Fasting", "mg/dL", 70, 100, "", "", "70 - 100 (Prediabetes 100 - 125; Diabetes >= 126)")]),
    t("ppbs", "Blood Sugar PP (2 hrs)", BIO, 60, "PPBS", "Fluoride Plasma", "GOD-POD", [
      n("Glucose Post Prandial", "mg/dL", 70, 140, "", "", "< 140 (Prediabetes 140 - 199; Diabetes >= 200)")]),
    t("rbs", "Blood Sugar Random", BIO, 60, "RBS", "Fluoride Plasma", "GOD-POD", [
      n("Glucose Random", "mg/dL", 70, 140, "", "", "70 - 140 (Diabetes >= 200)")]),
    t("hba1c", "HbA1c (Glycated Haemoglobin)", BIO, 450, "HBA1C", "EDTA Blood", "HPLC / Immunoturbidimetry", [
      n("HbA1c", "%", "4.0", 5.6, "", "", "Normal < 5.7; Prediabetes 5.7 - 6.4; Diabetes >= 6.5"),
      f(n("Estimated Average Glucose (eAG)", "mg/dL", 68, 114), "28.7 * {HbA1c} - 46.7")],
      "HbA1c shows the average blood sugar of the last 2 - 3 months. Target for most diabetics: below 7%."),
    t("lipid", "Lipid Profile", BIO, 500, "LIPID", "Serum (12 hr fasting)", "Enzymatic", [
      n("Total Cholesterol", "mg/dL", "", 200, "", "", "Desirable < 200; Borderline 200 - 239; High >= 240"),
      n("Triglycerides", "mg/dL", "", 150, "", "", "Normal < 150; Borderline 150 - 199; High 200 - 499"),
      n("HDL Cholesterol", "mg/dL", 40, "", 50, ""),
      f(n("LDL Cholesterol", "mg/dL", "", 100, "", "", "Optimal < 100; Near optimal 100 - 129; Borderline 130 - 159; High >= 160"), "{Total Cholesterol} - {HDL Cholesterol} - {Triglycerides} / 5"),
      f(n("VLDL Cholesterol", "mg/dL", 5, 40), "{Triglycerides} / 5"),
      f(n("Total Cholesterol / HDL Ratio", "", "", "5.0", "", "", "< 5.0"), "{Total Cholesterol} / {HDL Cholesterol}"),
      f(n("LDL / HDL Ratio", "", "", 3.5, "", "", "< 3.5"), "{LDL Cholesterol} / {HDL Cholesterol}")]),
    t("lft", "Liver Function Test (LFT)", BIO, 550, "LFT", "Serum", "", [
      h("Bilirubin"),
      n("Bilirubin Total", "mg/dL", 0.3, 1.2),
      n("Bilirubin Direct", "mg/dL", "0.0", 0.3),
      f(n("Bilirubin Indirect", "mg/dL", 0.1, "1.0"), "{Bilirubin Total} - {Bilirubin Direct}"),
      h("Liver Enzymes"),
      n("SGOT (AST)", "U/L", 0, 40, 0, 32),
      n("SGPT (ALT)", "U/L", 0, 41, 0, 33),
      n("Alkaline Phosphatase (ALP)", "U/L", 40, 129, 35, 104),
      n("Gamma GT (GGT)", "U/L", 10, 71, 6, 42),
      h("Proteins"),
      n("Total Protein", "g/dL", 6.4, 8.3),
      n("Albumin", "g/dL", 3.5, 5.2),
      f(n("Globulin", "g/dL", "2.0", 3.5), "{Total Protein} - {Albumin}"),
      f(n("A/G Ratio", "", "1.0", 2.2), "{Albumin} / {Globulin}")]),
    t("kft", "Kidney Function Test (KFT / RFT)", BIO, 500, "KFT", "Serum", "", [
      n("Blood Urea", "mg/dL", 17, 43),
      f(n("Blood Urea Nitrogen (BUN)", "mg/dL", 8, 20), "{Blood Urea} / 2.14"),
      n("Serum Creatinine", "mg/dL", 0.7, 1.3, 0.6, 1.1),
      EGFR,
      f(n("BUN / Creatinine Ratio", "", 10, 20), "{Blood Urea Nitrogen (BUN)} / {Serum Creatinine}"),
      n("Uric Acid", "mg/dL", 3.5, 7.2, 2.6, "6.0"),
      n("Calcium", "mg/dL", 8.6, 10.2),
      n("Phosphorus", "mg/dL", 2.5, 4.5),
      h("Serum Electrolytes"),
      n("Sodium (Na+)", "mmol/L", 136, 145),
      n("Potassium (K+)", "mmol/L", 3.5, 5.1),
      n("Chloride (Cl-)", "mmol/L", 98, 107)]),
    t("urea", "Blood Urea", BIO, 100, "UREA", "Serum", "Urease-GLDH", [n("Blood Urea", "mg/dL", 17, 43)]),
    t("creat", "Serum Creatinine", BIO, 120, "CREAT", "Serum", "Jaffe kinetic", [n("Serum Creatinine", "mg/dL", 0.7, 1.3, 0.6, 1.1), EGFR]),
    t("uric", "Uric Acid", BIO, 120, "UA", "Serum", "Uricase-POD", [n("Uric Acid", "mg/dL", 3.5, 7.2, 2.6, "6.0")]),
    t("bili", "Serum Bilirubin (T, D, I)", BIO, 150, "BIL", "Serum", "Diazo", [
      n("Bilirubin Total", "mg/dL", 0.3, 1.2), n("Bilirubin Direct", "mg/dL", "0.0", 0.3),
      f(n("Bilirubin Indirect", "mg/dL", 0.1, "1.0"), "{Bilirubin Total} - {Bilirubin Direct}")]),
    t("sgpt", "SGPT (ALT)", BIO, 120, "SGPT", "Serum", "IFCC", [n("SGPT (ALT)", "U/L", 0, 41, 0, 33)]),
    t("sgot", "SGOT (AST)", BIO, 120, "SGOT", "Serum", "IFCC", [n("SGOT (AST)", "U/L", 0, 40, 0, 32)]),
    t("electro", "Serum Electrolytes", BIO, 350, "ELEC", "Serum", "ISE", [
      n("Sodium (Na+)", "mmol/L", 136, 145), n("Potassium (K+)", "mmol/L", 3.5, 5.1), n("Chloride (Cl-)", "mmol/L", 98, 107)]),
    t("calcium", "Serum Calcium", BIO, 150, "CA", "Serum", "Arsenazo / OCPC", [n("Calcium", "mg/dL", 8.6, 10.2)]),
    t("phos", "Serum Phosphorus", BIO, 150, "PHOS", "Serum", "Phosphomolybdate", [n("Phosphorus", "mg/dL", 2.5, 4.5)]),
    t("mg", "Serum Magnesium", BIO, 250, "MG", "Serum", "Xylidyl blue", [n("Magnesium", "mg/dL", 1.6, 2.6)]),
    t("amylase", "Serum Amylase", BIO, 400, "AMY", "Serum", "Enzymatic", [n("Amylase", "U/L", 28, 100)]),
    t("lipase", "Serum Lipase", BIO, 500, "LIP", "Serum", "Enzymatic", [n("Lipase", "U/L", 13, 60)]),
    t("iron", "Iron Studies", BIO, 800, "IRON", "Serum", "", [
      n("Serum Iron", "µg/dL", 65, 175, 50, 170), n("TIBC", "µg/dL", 250, 450),
      f(n("Transferrin Saturation", "%", 20, 50), "{Serum Iron} / {TIBC} * 100")]),
    t("ferritin", "Serum Ferritin", HOR, 600, "FERR", "Serum", "CLIA", [n("Ferritin", "ng/mL", 30, 400, 13, 150)]),

    /* ---------- HORMONES / IMMUNOASSAY ---------- */
    t("thyroid", "Thyroid Profile (T3, T4, TSH)", HOR, 500, "TFT", "Serum", "CLIA", [
      n("T3 (Total)", "ng/mL", 0.8, "2.0"), n("T4 (Total)", "µg/dL", 5.1, 14.1), n("TSH", "µIU/mL", 0.27, 4.2)]),
    t("ftft", "Free Thyroid Profile (FT3, FT4, TSH)", HOR, 650, "FTFT", "Serum", "CLIA", [
      n("FT3 (Free T3)", "pg/mL", "2.0", 4.4), n("FT4 (Free T4)", "ng/dL", 0.93, 1.7), n("TSH", "µIU/mL", 0.27, 4.2)]),
    t("tsh", "TSH", HOR, 250, "TSH", "Serum", "CLIA", [n("TSH", "µIU/mL", 0.27, 4.2)],
      "TSH in pregnancy: 1st trimester 0.1 - 2.5; 2nd 0.2 - 3.0; 3rd 0.3 - 3.0 µIU/mL."),
    t("vitd", "Vitamin D (25-OH)", HOR, 1200, "VITD", "Serum", "CLIA", [
      n("25-OH Vitamin D", "ng/mL", 30, 100, "", "", "Deficient < 20; Insufficient 20 - 29; Sufficient 30 - 100")]),
    t("b12", "Vitamin B12", HOR, 900, "B12", "Serum", "CLIA", [n("Vitamin B12", "pg/mL", 197, 771)]),
    t("psa", "PSA (Total)", HOR, 700, "PSA", "Serum", "CLIA", [n("PSA (Total)", "ng/mL", "", "4.0", "", "", "< 4.0")]),
    t("prolactin", "Prolactin", HOR, 500, "PRL", "Serum", "CLIA", [n("Prolactin", "ng/mL", 4.04, 15.2, 4.79, 23.3)]),
    t("bhcg", "Beta hCG (Serum)", HOR, 600, "BHCG", "Serum", "CLIA", [n("Beta hCG", "mIU/mL", "", 5, "", "", "Non-pregnant < 5; Pregnancy > 25")]),
    t("insulin", "Insulin (Fasting)", HOR, 700, "INS", "Serum", "CLIA", [n("Insulin Fasting", "µIU/mL", 2.6, 24.9)]),

    /* ---------- SEROLOGY ---------- */
    t("widal", "Widal Test (Slide)", SER, 150, "WIDAL", "Serum", "Slide agglutination", [
      x("S. Typhi O", "< 1:80", TITRE), x("S. Typhi H", "< 1:160", TITRE), x("S. Paratyphi AH", "< 1:80", TITRE), x("S. Paratyphi BH", "< 1:80", TITRE), x("Interpretation", "Negative", PN)],
      "Titres of 1:160 and above for O antigen are significant. A rising titre on repeat test is more meaningful."),
    t("typhidot", "Typhi Dot (IgM / IgG)", SER, 400, "TYPHI", "Serum", "Rapid card", [x("Typhoid IgM", "Negative", PN), x("Typhoid IgG", "Negative", PN)]),
    t("crp", "CRP (Quantitative)", SER, 350, "CRP", "Serum", "Turbidimetry", [n("C-Reactive Protein", "mg/L", 0, 6, "", "", "< 6")]),
    t("ra", "RA Factor", SER, 300, "RA", "Serum", "Turbidimetry / Latex", [n("RA Factor", "IU/mL", 0, 20, "", "", "< 20")]),
    t("aso", "ASO Titre", SER, 350, "ASO", "Serum", "Turbidimetry / Latex", [n("ASO", "IU/mL", 0, 200, "", "", "< 200")]),
    t("dengue", "Dengue NS1 Antigen", SER, 600, "NS1", "Serum", "Rapid card", [x("Dengue NS1 Antigen", "Negative", PN)]),
    t("dengueab", "Dengue IgG / IgM", SER, 600, "DENG", "Serum", "Rapid card", [x("Dengue IgM", "Negative", PN), x("Dengue IgG", "Negative", PN)]),
    t("malaria", "Malaria Antigen (Pv / Pf)", SER, 300, "MPAG", "EDTA Blood", "Rapid card", [x("P. vivax", "Negative", PN), x("P. falciparum", "Negative", PN)]),
    t("dengue3", "Dengue Combo (NS1 + IgM + IgG)", SER, 900, "DCOMBO", "Serum", "Rapid card", [x("Dengue NS1 Antigen", "Negative", PN), x("Dengue IgM", "Negative", PN), x("Dengue IgG", "Negative", PN)]),
    t("lepto", "Leptospira IgM", SER, 600, "LEPTO", "Serum", "Rapid card", [x("Leptospira IgM", "Negative", PN)]),
    t("hpylori", "H. pylori Antibody", SER, 400, "HPYL", "Serum", "Rapid card", [x("H. pylori Antibody", "Negative", PN)]),
    t("hpyag", "H. pylori Antigen (Stool)", SER, 500, "HPAG", "Stool", "Rapid card", [x("H. pylori Antigen", "Negative", PN)]),
    t("trop", "Troponin I (Rapid)", SER, 500, "TROP", "Serum / Blood", "Rapid card", [x("Troponin I", "Negative", PN)]),
    t("hav", "Hepatitis A IgM (HAV)", SER, 600, "HAV", "Serum", "Rapid card", [x("HAV IgM Antibodies", "Non-Reactive", NR)]),
    t("hev", "Hepatitis E IgM (HEV)", SER, 600, "HEV", "Serum", "Rapid card", [x("HEV IgM Antibodies", "Non-Reactive", NR)]),
    t("antihbs", "Anti HBs (Hepatitis B Surface Antibody)", SER, 500, "AHBS", "Serum", "Rapid card", [x("Anti HBs", "Non-Reactive", NR)]),
    t("hbeag", "HBeAg", SER, 500, "HBEAG", "Serum", "Rapid card", [x("HBeAg", "Non-Reactive", NR)]),
    t("tbigg", "TB IgG / IgM (Rapid)", SER, 500, "TB", "Serum", "Rapid card", [x("TB Antibodies", "Negative", PN)]),
    t("cardiac", "Troponin / CK-MB Rapid", SER, 800, "CKMB", "Serum / Blood", "Rapid card", [x("CK-MB", "Negative", PN), x("Troponin I", "Negative", PN)]),
    t("occult", "Stool Occult Blood", SER, 200, "OCC", "Stool", "Rapid card", [x("Occult Blood", "Negative", PN)]),
    t("fob", "Rheumatoid Factor (Latex Slide)", SER, 250, "RAL", "Serum", "Latex slide", [x("RA Factor", "Negative", PN)]),
    t("chik", "Chikungunya IgM", SER, 600, "CHIK", "Serum", "Rapid card", [x("Chikungunya IgM", "Negative", PN)]),
    t("hiv", "HIV I & II", SER, 300, "HIV", "Serum", "Rapid card", [x("HIV I & II Antibodies", "Non-Reactive", NR)]),
    t("hbsag", "HBsAg", SER, 250, "HBSAG", "Serum", "Rapid card", [x("HBsAg", "Non-Reactive", NR)]),
    t("hcv", "Anti HCV", SER, 350, "HCV", "Serum", "Rapid card", [x("Anti HCV Antibodies", "Non-Reactive", NR)]),
    t("vdrl", "VDRL / RPR", SER, 150, "VDRL", "Serum", "Flocculation / Card", [x("VDRL", "Non-Reactive", NR)]),
    t("upt", "Urine Pregnancy Test", SER, 100, "UPT", "Urine", "Rapid card (hCG)", [x("Urine Pregnancy Test", "Negative", PN)]),

    /* ---------- CLINICAL PATHOLOGY ---------- */
    t("urine", "Urine Routine & Microscopy", CLIN, 150, "URINE", "Urine", "", [
      h("Physical Examination"),
      n("Quantity", "mL", "", "", "", "", "-"),
      x("Colour", "Pale Yellow", "Pale Yellow, Yellow, Dark Yellow, Straw, Amber, Reddish, Red"),
      x("Appearance", "Clear", "Clear, Slightly Turbid, Turbid"),
      n("Specific Gravity", "", 1.005, "1.030"),
      n("Reaction (pH)", "", 4.6, "8.0"),
      h("Chemical Examination"),
      x("Protein (Albumin)", "Nil", GRADE),
      x("Glucose (Sugar)", "Nil", GRADE),
      x("Ketone Bodies", "Negative", "Negative, Trace, +, ++, +++"),
      x("Bile Salts", "Negative", PN),
      x("Bile Pigments (Bilirubin)", "Negative", PN),
      x("Urobilinogen", "Normal", "Normal, Increased"),
      x("Blood", "Negative", "Negative, Trace, +, ++, +++"),
      x("Nitrite", "Negative", PN),
      h("Microscopic Examination"),
      x("Pus Cells", "0 - 5", CELLS, "/hpf"),
      x("RBCs", "Nil", CELLS, "/hpf"),
      x("Epithelial Cells", "0 - 5", CELLS, "/hpf"),
      x("Casts", "Nil", "Nil, Hyaline, Granular, RBC casts, WBC casts"),
      x("Crystals", "Nil", "Nil, Calcium oxalate, Uric acid, Amorphous phosphates, Triple phosphate"),
      x("Bacteria", "Nil", "Nil, Few, Present"),
      x("Yeast Cells", "Nil", "Nil, Present")]),
    t("usugar", "Urine Sugar & Albumin", CLIN, 60, "US/UA", "Urine", "Dipstick", [x("Urine Sugar", "Nil", GRADE), x("Urine Albumin", "Nil", GRADE)]),
    t("stool", "Stool Routine & Microscopy", CLIN, 150, "STOOL", "Stool", "", [
      h("Physical Examination"),
      x("Colour", "Brown", "Brown, Yellow, Green, Black, Clay coloured, Red"),
      x("Consistency", "Formed", "Formed, Semi-formed, Loose, Watery"),
      x("Mucus", "Absent", "Absent, Present"),
      x("Blood", "Absent", "Absent, Present"),
      h("Microscopic Examination"),
      x("Ova", "Not seen", "Not seen, Ascaris ova seen, Hookworm ova seen, Other ova seen"),
      x("Cysts", "Not seen", "Not seen, E. histolytica cysts seen, Giardia cysts seen"),
      x("Trophozoites", "Not seen", SEEN),
      x("Pus Cells", "Nil", CELLS, "/hpf"),
      x("RBCs", "Nil", CELLS, "/hpf"),
      x("Undigested Food Particles", "Absent", "Absent, Present"),
      x("Occult Blood", "Negative", PN)])
  ];
})();
