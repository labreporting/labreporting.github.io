// Standard test list with adult reference ranges (common Indian lab / kit-insert values).
// Loaded automatically for a new lab, and by "Update standard tests" on the Tests & Rates page.
// Rates are examples only — each lab sets its own rate; updating never changes a lab's rates.
// Every lab should still check ranges against its own analyser / kit insert.
window.STD_TESTS_VER = 6;   // raise when ranges/parameters change, so labs see "Update standard tests"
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
  const WIDOPT = "No Agglutination, 1:20, 1:40, 1:80, 1:160, 1:320, 1:640";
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
    t("cbc_full", "Complete Blood Count (CBC) - Detailed", HAEM, 350, "CBC+", "EDTA Blood", "Automated Cell Counter", [
      n("Hemoglobin", "g/dL", "13.5", "17.5", "12.0", "15.5"),
      n("Total Leukocyte Count (TLC)", "/cumm", 4000, 11000),
      h("Differential Leucocyte Count (DLC)"),
      n("Neutrophils", "%", 40, 75),
      n("Lymphocytes", "%", 20, 45),
      n("Monocytes", "%", 2, 10),
      n("Eosinophils", "%", 1, 5),
      n("Red Blood Count (RBC)", "million/µl", 3.8, 4.8),
      n("Packed Cell Volume (PCV/HCT)", "%", 36, 46),
      sf(n("Mean Corpuscular Volume (MCV)", "fL", "83.0", "101.0"), "{Packed Cell Volume (PCV/HCT)} / {Red Blood Count (RBC)} * 10"),
      sf(n("Mean Corpuscular Hemoglobin (MCH)", "pg", 27, 32), "{Hemoglobin} / {Red Blood Count (RBC)} * 10"),
      sf(n("Mean Corpuscular Hb Concentration (MCHC)", "g/dL", 31.5, 34.5), "{Hemoglobin} / {Packed Cell Volume (PCV/HCT)} * 100"),
      n("RDW-SD", "fl", 37, 54),
      n("RDW-CV", "%", 11.6, 14),
      n("Platelet Count", "lakh/cumm", 1.5, 4.5),
      n("Mean Platelet Volume (MPV)", "fL", 6.5, "12.0"),
      n("Platelet Haematocrit (PCT)", "%", 0.1, 0.28),
      n("Platelet Distribution Width (PDW)", "fl", 15, 18)]),
    t("malaria_pvpf", "Malaria Parasite P. Vivax and P. Falciparum Antigen", HAEM, 300, "MPAG2", "EDTA Whole Blood", "Rapid card", [
      x("Plasmodium Vivax Antigen", "Negative", PN), x("Plasmodium Falciparum Antigen", "Negative", PN)],
      "1. In the gametogony stage, P. falciparum antigen may not be secreted. Such carriers may show a falsely negative result.\n2. This test is also used to see response to treatment. A positive result 5 - 10 days after treatment may indicate a resistant strain of malaria.\n3. Test conducted on EDTA whole blood."),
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
    t("widal_slide", "Widal Test - Slide Agglutination", SER, 150, "WIDAL2", "Serum", "Slide agglutination based assay", [
      x("Salmonella Typhi -\"O\" Antigen", "No Agglutination", WIDOPT), x("Salmonella Typhi -\"H\" Antigen", "No Agglutination", WIDOPT), x("Salmonella Paratyphi - A-H Antigen", "No Agglutination", WIDOPT), x("Salmonella Paratyphi - B-H Antigen", "No Agglutination", WIDOPT), x("IMPRESSION", "Negative", PN)],
      "Widal test is a serological test used in the diagnosis of enteric (typhoid) fever. The patient's serum is mixed with killed Salmonella antigens (O, H, AH, BH) and observed for clumping, which shows that the matching antibody is present."),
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
      x("Occult Blood", "Negative", PN)]),
    /* ---------- ADDED: more routine & checkup tests (v5b) ---------- */
    // Haematology
    t("pcv", "PCV / Haematocrit", HAEM, 80, "PCV", "EDTA Blood", "Automated", [n("PCV / Haematocrit", "%", 40, 50, 36, 46)]),
    t("tlc", "Total Leucocyte Count (TLC)", HAEM, 80, "TLC", "EDTA Blood", "Automated", [n("Total Leucocyte Count", "cumm", 4000, 11000)]),
    t("rbc", "Total RBC Count", HAEM, 80, "RBC", "EDTA Blood", "Automated", [n("Total RBC Count", "million/cumm", 4.5, 5.5, 3.8, 4.8)]),
    t("dct", "Direct Coombs Test (DCT)", HAEM, 300, "DCT", "EDTA Blood", "Tube / Gel card", [x("Direct Coombs Test", "Negative", PN)]),
    t("ict", "Indirect Coombs Test (ICT)", HAEM, 300, "ICT", "Serum", "Tube / Gel card", [x("Indirect Coombs Test", "Negative", PN)]),
    t("g6pd", "G6PD (Qualitative)", HAEM, 350, "G6PD", "EDTA Blood", "Fluorescent spot / Dye reduction", [x("G6PD Screening", "Normal enzyme activity", "Normal enzyme activity, Deficient, Partially deficient")]),
    t("ddimer", "D-Dimer", HAEM, 900, "DDIMER", "Citrate plasma", "Immunoturbidimetry / ELISA", [n("D-Dimer", "ng/mL FEU", "", 500, "", "", "< 500")]),
    t("fibrino", "Fibrinogen", HAEM, 500, "FIB", "Citrate plasma", "Clauss method", [n("Fibrinogen", "mg/dL", 200, 400)]),
    t("hbhplc", "Haemoglobin Electrophoresis (HPLC)", HAEM, 900, "HPLC", "EDTA Blood", "HPLC", [
      n("HbA", "%", 95, 98), n("HbA2", "%", 1.5, 3.5), n("HbF", "%", "0", "1.0", "", "", "Adults < 1.0"), x("Abnormal variants (HbS / HbD / HbC / HbE)", "Not detected", "Not detected, HbS detected, HbD detected, HbC detected, HbE detected"), x("Impression", "Normal pattern", "Normal pattern, Beta thalassemia trait, Sickle cell trait, Sickle cell disease, Other")]),
    // Biochemistry
    t("chol", "Total Cholesterol", BIO, 150, "CHOL", "Serum (12 hr fasting)", "Enzymatic", [n("Total Cholesterol", "mg/dL", "", 200, "", "", "Desirable < 200; Borderline 200 - 239; High >= 240")]),
    t("tg", "Triglycerides", BIO, 150, "TG", "Serum (12 hr fasting)", "Enzymatic", [n("Triglycerides", "mg/dL", "", 150, "", "", "Normal < 150; Borderline 150 - 199; High 200 - 499")]),
    t("hdl", "HDL Cholesterol", BIO, 150, "HDL", "Serum", "Direct enzymatic", [n("HDL Cholesterol", "mg/dL", 40, "", 50, "")]),
    t("ldl", "LDL Cholesterol (Direct)", BIO, 200, "LDL", "Serum", "Direct enzymatic", [n("LDL Cholesterol", "mg/dL", "", 100, "", "", "Optimal < 100; Near optimal 100 - 129; Borderline 130 - 159; High >= 160")]),
    t("alp", "Alkaline Phosphatase (ALP)", BIO, 150, "ALP", "Serum", "Kinetic", [n("Alkaline Phosphatase", "U/L", 44, 147)]),
    t("ggt", "GGT (Gamma GT)", BIO, 250, "GGT", "Serum", "Kinetic", [n("GGT", "U/L", 10, 71, 6, 42)]),
    t("tprot", "Total Protein", BIO, 100, "TP", "Serum", "Biuret", [n("Total Protein", "g/dL", 6.4, 8.3)]),
    t("alb", "Serum Albumin", BIO, 100, "ALB", "Serum", "BCG", [n("Serum Albumin", "g/dL", 3.5, 5.2)]),
    t("na", "Serum Sodium", BIO, 150, "NA", "Serum", "ISE", [n("Serum Sodium", "mmol/L", 135, 145)]),
    t("k", "Serum Potassium", BIO, 150, "K", "Serum", "ISE", [n("Serum Potassium", "mmol/L", 3.5, 5.1)]),
    t("cl", "Serum Chloride", BIO, 150, "CL", "Serum", "ISE", [n("Serum Chloride", "mmol/L", 98, 107)]),
    t("bun", "Blood Urea Nitrogen (BUN)", BIO, 100, "BUN", "Serum", "Kinetic UV", [n("Blood Urea Nitrogen", "mg/dL", 7, 20)]),
    t("ldh", "LDH (Lactate Dehydrogenase)", BIO, 350, "LDH", "Serum", "Kinetic", [n("LDH", "U/L", 140, 280)]),
    t("cpk", "CPK (Total)", BIO, 400, "CPK", "Serum", "Kinetic", [n("CPK Total", "U/L", 39, 308, 26, 192)]),
    t("ckmb", "CK-MB", BIO, 450, "CKMB", "Serum", "Kinetic / Immunoinhibition", [n("CK-MB", "U/L", "", 25, "", "", "< 25")]),
    t("ogtt", "Glucose Tolerance Test (GTT, 75 g)", BIO, 300, "GTT", "Fluoride Plasma", "GOD-POD", [
      n("Fasting Glucose", "mg/dL", 70, 99, "", "", "Normal 70 - 99; Impaired fasting 100 - 125; Diabetes >= 126"),
      n("1 Hour Glucose", "mg/dL", "", "", "", "", "Pregnancy: < 180"),
      n("2 Hour Glucose", "mg/dL", "", 140, "", "", "Normal < 140; Impaired tolerance 140 - 199; Diabetes >= 200")], "75 g glucose in 250-300 mL water after 8-12 hours overnight fast. For pregnancy (75 g): Fasting < 92, 1 hr < 180, 2 hr < 153 (IADPSG)."),
    t("gct", "Glucose Challenge Test (50 g)", BIO, 200, "GCT", "Plasma", "GOD-POD", [n("Glucose 1 Hour after 50 g", "mg/dL", "", 140, "", "", "< 140")]),
    t("acr", "Urine Albumin / Creatinine Ratio (ACR)", BIO, 450, "ACR", "Spot urine", "Immunoturbidimetry / Jaffe", [
      n("Urine Albumin", "mg/L"), n("Urine Creatinine", "mg/dL"),
      f(n("Albumin / Creatinine Ratio", "mg/g", "", 30, "", "", "Normal < 30; Microalbuminuria 30 - 300; Macroalbuminuria > 300"), "{Urine Albumin} / {Urine Creatinine} * 100")]),
    t("up24", "24 Hour Urine Protein", BIO, 250, "UP24", "24 hr urine", "Pyrogallol red", [
      n("24 Hr Urine Volume", "mL"), n("Urine Protein", "mg/dL"),
      f(n("Protein in 24 Hours", "mg/24 hr", "", 150, "", "", "< 150 mg/24 hr"), "{Urine Protein} * {24 Hr Urine Volume} / 100")]),
    t("homocys", "Homocysteine", BIO, 1200, "HCY", "Serum", "CLIA / Enzymatic", [n("Homocysteine", "µmol/L", 5, 15)]),
    t("hscrp", "hs-CRP (Cardiac Risk)", BIO, 600, "HSCRP", "Serum", "Immunoturbidimetry", [n("hs-CRP", "mg/L", "", 3, "", "", "< 1.0 low risk; 1.0 - 3.0 average risk; > 3.0 high risk")]),
    t("lpa", "Lipoprotein (a)", BIO, 1000, "LPA", "Serum", "Immunoturbidimetry", [n("Lipoprotein (a)", "mg/dL", "", 30, "", "", "< 30")]),
    // Hormones / immunoassay / tumour markers
    t("fsh", "FSH", HOR, 600, "FSH", "Serum", "CLIA", [n("FSH", "mIU/mL", 1.5, 12.4, 3.5, 12.5, "Female: Follicular 3.5 - 12.5; Mid-cycle 4.7 - 21.5; Luteal 1.7 - 7.7; Post-menopause 25.8 - 134.8")]),
    t("lh", "LH", HOR, 600, "LH", "Serum", "CLIA", [n("LH", "mIU/mL", 1.7, 8.6, 2.4, 12.6, "Female: Follicular 2.4 - 12.6; Mid-cycle 14.0 - 95.6; Luteal 1.0 - 11.4; Post-menopause 7.7 - 58.5")]),
    t("testo", "Testosterone (Total)", HOR, 800, "TESTO", "Serum", "CLIA", [n("Testosterone Total", "ng/dL", 270, 1070, 15, 70)]),
    t("e2", "Estradiol (E2)", HOR, 700, "E2", "Serum", "CLIA", [n("Estradiol", "pg/mL", 10, 40, 30, 120, "Female: Follicular 30 - 120; Mid-cycle 130 - 370; Luteal 70 - 250; Post-menopause < 30")]),
    t("prog", "Progesterone", HOR, 700, "PROG", "Serum", "CLIA", [n("Progesterone", "ng/mL", 0.2, 1.4, "", "", "Female: Follicular 0.2 - 1.5; Luteal 5.0 - 20.0; Post-menopause < 0.7")]),
    t("cortisol", "Cortisol (Morning, 8 AM)", HOR, 700, "CORT", "Serum", "CLIA", [n("Cortisol (8 AM)", "µg/dL", 6.2, 19.4)]),
    t("amh", "AMH (Anti-Mullerian Hormone)", HOR, 1800, "AMH", "Serum", "CLIA", [n("AMH", "ng/mL", 1.0, 3.5, "", "", "Adult women 1.0 - 3.5; Low reserve < 1.0")]),
    t("tpo", "Anti-TPO Antibody", HOR, 800, "ATPO", "Serum", "CLIA", [n("Anti-TPO", "IU/mL", "", 35, "", "", "< 35")]),
    t("pth", "PTH (Intact Parathyroid Hormone)", HOR, 1200, "PTH", "Serum", "CLIA", [n("PTH Intact", "pg/mL", 15, 65)]),
    t("folate", "Folic Acid (Folate)", HOR, 700, "FOLATE", "Serum", "CLIA", [n("Folic Acid", "ng/mL", 3.0, 17.0)]),
    t("ca125", "CA-125", HOR, 900, "CA125", "Serum", "CLIA", [n("CA-125", "U/mL", "", 35, "", "", "< 35")]),
    t("cea", "CEA", HOR, 800, "CEA", "Serum", "CLIA", [n("CEA", "ng/mL", "", 5.0, "", "", "Non-smoker < 3.8; Smoker < 5.5")]),
    t("afp", "AFP (Alpha Fetoprotein)", HOR, 800, "AFP", "Serum", "CLIA", [n("AFP", "ng/mL", "", 10, "", "", "< 10")]),
    t("ca199", "CA 19-9", HOR, 900, "CA199", "Serum", "CLIA", [n("CA 19-9", "U/mL", "", 37, "", "", "< 37")]),
    t("fpsa", "PSA Total & Free (Ratio)", HOR, 1300, "PSAF", "Serum", "CLIA", [
      n("PSA Total", "ng/mL", "", 4.0, "", "", "< 4.0"), n("PSA Free", "ng/mL"),
      f(n("Free / Total PSA Ratio", "%", 25, "", "", "", "> 25% suggests benign; < 10% higher cancer risk"), "{PSA Free} / {PSA Total} * 100")]),
    t("ige", "Total IgE", HOR, 800, "IGE", "Serum", "CLIA", [n("Total IgE", "IU/mL", "", 100, "", "", "< 100")]),
    t("accp", "Anti-CCP", HOR, 1500, "CCP", "Serum", "CLIA / ELISA", [n("Anti-CCP", "U/mL", "", 20, "", "", "Negative < 20; Weak positive 20 - 39; Positive >= 40")]),
    t("procal", "Procalcitonin", HOR, 1800, "PCT", "Serum", "CLIA", [n("Procalcitonin", "ng/mL", "", 0.5, "", "", "< 0.5; > 2.0 high risk of sepsis")]),
    t("ana", "ANA (Antinuclear Antibody)", HOR, 1000, "ANA", "Serum", "IFA / ELISA", [x("ANA", "Negative", PN), x("Titre / Pattern", "", "", "")]),
    // Serology / infection
    t("hbc", "Anti HBc (Total)", SER, 700, "HBC", "Serum", "CLIA / ELISA", [x("Anti HBc Total", "Non-Reactive", NR)]),
    t("hbvprof", "Hepatitis B Profile", SER, 1200, "HBVP", "Serum", "Rapid card / CLIA", [
      x("HBsAg", "Non-Reactive", NR), x("Anti HBs", "", "Non-Reactive, Reactive"), x("HBeAg", "Non-Reactive", NR), x("Anti HBe", "", "Non-Reactive, Reactive"), x("Anti HBc", "Non-Reactive", NR)]),
    t("rubella", "Rubella IgM / IgG", SER, 900, "RUB", "Serum", "CLIA / ELISA", [x("Rubella IgM", "Negative", PN), x("Rubella IgG", "", PN)]),
    t("cmv", "CMV IgM / IgG", SER, 1000, "CMV", "Serum", "CLIA / ELISA", [x("CMV IgM", "Negative", PN), x("CMV IgG", "", PN)]),
    t("toxo", "Toxoplasma IgM / IgG", SER, 1000, "TOXO", "Serum", "CLIA / ELISA", [x("Toxoplasma IgM", "Negative", PN), x("Toxoplasma IgG", "", PN)]),
    t("torch", "TORCH Profile (IgM)", SER, 2500, "TORCH", "Serum", "CLIA / ELISA", [
      x("Toxoplasma IgM", "Negative", PN), x("Rubella IgM", "Negative", PN), x("CMV IgM", "Negative", PN), x("HSV 1 & 2 IgM", "Negative", PN)]),
    t("scrub", "Scrub Typhus IgM", SER, 900, "SCRUB", "Serum", "ELISA / Rapid card", [x("Scrub Typhus IgM", "Negative", PN)]),
    // Clinical pathology / microbiology
    t("semen", "Semen Analysis", CLIN, 400, "SEMEN", "Semen", "Manual / WHO 2021", [
      h("Physical Examination"),
      x("Abstinence", "", "", "days"), x("Colour", "Greyish white", "Greyish white, Yellowish, Reddish, Brownish"),
      n("Volume", "mL", 1.4, "", "", "", "Lower reference limit 1.4"),
      n("Liquefaction Time", "minutes", "", 60, "", "", "Within 60"),
      x("Viscosity", "Normal", "Normal, Increased"), n("pH", "", 7.2, "", "", "", ">= 7.2"),
      h("Sperm Count & Motility"),
      n("Sperm Concentration", "million/mL", 16, "", "", "", ">= 16"),
      sf(n("Total Sperm Number", "million/ejaculate", 39, "", "", "", ">= 39"), "{Sperm Concentration} * {Volume}"),
      n("Progressive Motility", "%", 30, "", "", "", ">= 30"), n("Non-Progressive Motility", "%"),
      sf(n("Total Motility", "%", 42, "", "", "", ">= 42"), "{Progressive Motility} + {Non-Progressive Motility}"),
      n("Immotile", "%"), n("Vitality (live sperms)", "%", 54, "", "", "", ">= 54"),
      h("Morphology & Cells"),
      n("Normal Forms", "%", 4, "", "", "", ">= 4 (strict criteria)"),
      x("Pus Cells", "Nil", CELLS, "/hpf"), x("RBCs", "Nil", CELLS, "/hpf"), x("Round cells / Epithelial cells", "Occasional", "Nil, Occasional, Few, Plenty"),
      x("Impression", "Normozoospermia", "Normozoospermia, Oligozoospermia, Asthenozoospermia, Teratozoospermia, Oligoasthenoteratozoospermia, Azoospermia, Aspermia")]),
    t("sputum", "Sputum for AFB (ZN Stain)", CLIN, 150, "AFB", "Sputum", "Ziehl-Neelsen stain", [
      x("AFB (Acid Fast Bacilli)", "Not seen", "Not seen, Scanty (1-9 per 100 fields), 1+ (10-99 per 100 fields), 2+ (1-10 per field), 3+ (more than 10 per field)")]),
    t("gram", "Gram Stain", CLIN, 150, "GRAM", "Swab / Pus / Fluid", "Gram stain", [
      x("Pus Cells", "", CELLS, "/hpf"), x("Gram Positive Cocci", "", "Not seen, Seen"), x("Gram Negative Bacilli", "", "Not seen, Seen"), x("Gram Negative Diplococci", "", "Not seen, Seen"), x("Yeast cells", "", "Not seen, Seen"), x("Remarks", "")]),
    t("ucs", "Urine Culture & Sensitivity", CLIN, 500, "UCS", "Midstream urine", "Culture", [
      x("Culture result", "No growth after 48 hours", "No growth after 48 hours, Growth of organism, Mixed growth (contamination)"),
      x("Organism isolated", ""), x("Colony count", "", "", "CFU/mL"), x("Sensitive to", ""), x("Resistant to", "")]),
    t("fluid", "Body Fluid Analysis (Pleural / Ascitic / CSF)", CLIN, 500, "FLUID", "Body fluid", "Manual", [
      x("Fluid type", "", "Pleural fluid, Ascitic fluid, CSF, Synovial fluid, Other"),
      x("Colour", "", "Colourless, Straw, Yellow, Blood stained, Turbid"), x("Appearance", "", "Clear, Slightly turbid, Turbid"),
      n("Total Cell Count", "/cumm"), n("Polymorphs", "%"), n("Lymphocytes", "%"),
      n("Protein", "mg/dL", "", "", "", "", "CSF 15 - 45"), n("Sugar", "mg/dL", "", "", "", "", "CSF 40 - 70"), x("Remarks", "")])
  ];

  // Method + description printed under the test (only where it helps the reader). Labs may edit them in Tests & Rates.
  const DESC = {
  "fbs": "A blood glucose (sugar) test measures the amount of glucose in the blood. Glucose is the body's main source of energy. Fasting sample is taken after at least 8 hours without food. Fasting value 100 - 125 mg/dL suggests prediabetes and 126 mg/dL or more on two occasions suggests diabetes mellitus.",
  "ppbs": "Post prandial sugar is measured 2 hours after a meal (or 75 g glucose load). It shows how well the body clears glucose after eating. Value of 200 mg/dL or more suggests diabetes; 140 - 199 mg/dL suggests impaired glucose tolerance.",
  "rbs": "Random blood sugar is measured at any time of the day, irrespective of the last meal. A value of 200 mg/dL or more with symptoms such as excess thirst, frequent urination or weight loss suggests diabetes mellitus.",
  "widal": "Widal test is a serological test used for the diagnosis of enteric (typhoid) fever. A single positive titre needs correlation with clinical findings. Previous typhoid vaccination or past infection may give a raised titre. A fourfold rise in paired samples is more meaningful.",
  "typhidot": "Typhi Dot detects IgM and IgG antibodies against Salmonella typhi. IgM positive suggests recent (acute) infection; IgG positive with IgM negative suggests past infection or vaccination. Correlate clinically.",
  "crp": "C-Reactive Protein is an acute phase protein produced by the liver. Its level rises rapidly in bacterial infection, inflammation and tissue injury, and falls when the condition improves.",
  "esr": "ESR is a non-specific test. It rises in infection, inflammation, anaemia, pregnancy and malignancy, and it is useful to follow the course of a disease. A normal ESR does not rule out disease.",
  "dengue": "Dengue NS1 antigen is detected in the blood from day 1 to about day 5 of fever. A positive result confirms dengue infection. A negative result does not rule it out; repeat the test or do IgM / IgG after 5 days if fever continues.",
  "dengueab": "Dengue IgM appears after 4 - 5 days of fever and suggests recent infection. IgG appears later and, if present alone, suggests past infection. Correlate with clinical findings and platelet count.",
  "dengue3": "NS1 antigen is positive in the early phase (day 1 - 5). IgM suggests recent infection and IgG suggests past or secondary infection. A negative result in the early phase does not rule out dengue; repeat if fever continues.",
  "malaria": "Rapid malaria antigen test detects P. vivax specific (pLDH) and P. falciparum specific (HRP-II) antigens. In the gametogony stage, P. falciparum antigen may not be secreted. A negative result does not rule out malaria; confirm with a peripheral smear if fever continues.",
  "hiv": "This is a screening test for antibodies to HIV 1 and 2. A reactive result must be confirmed by a confirmatory test (ELISA / Western blot / NAT) before any diagnosis is made. Counselling is advised.",
  "hbsag": "HBsAg is the first marker to appear in hepatitis B infection. A reactive result needs confirmation and further evaluation (HBV profile, LFT, viral load) along with clinical correlation.",
  "hcv": "This test detects antibodies to the hepatitis C virus. A reactive result needs confirmation by HCV RNA (PCR) as antibodies may also be seen in past, cleared infection.",
  "upt": "Urine pregnancy test detects hCG hormone in urine. First morning sample is best. A negative result in very early pregnancy may be false; repeat after 3 - 7 days or do serum Beta hCG if pregnancy is suspected.",
  "tsh": "TSH is the most sensitive test for thyroid function. Raised TSH with low T3 / T4 suggests hypothyroidism; low TSH with raised T3 / T4 suggests hyperthyroidism. Values change with time of day, pregnancy and medicines (biotin may interfere).",
  "thyroid": "Raised TSH with low T3 / T4 suggests hypothyroidism; low TSH with raised T3 / T4 suggests hyperthyroidism. Results may be affected by pregnancy, illness and some medicines (biotin).",
  "ftft": "Free T3 and free T4 are the active forms of thyroid hormone. Raised TSH with low FT4 suggests hypothyroidism; low TSH with raised FT3 / FT4 suggests hyperthyroidism.",
  "vitd": "Vitamin D is needed for strong bones and for calcium absorption. Deficiency can cause bone pain, muscle weakness, rickets in children and osteomalacia in adults. Levels below 20 ng/mL indicate deficiency and 20 - 30 ng/mL insufficiency.",
  "b12": "Vitamin B12 is needed for the nervous system and for making red blood cells. Low levels may cause megaloblastic anaemia, tingling, numbness and memory problems. Strict vegetarians and patients taking metformin are at higher risk.",
  "urine": "Urine examination helps in the diagnosis of urinary tract infection, kidney disease, diabetes and liver disease. A fresh, clean-catch midstream sample is advised.",
  "lipid": "Lipid profile is done after 10 - 12 hours of fasting. Raised LDL, total cholesterol and triglycerides and low HDL increase the risk of heart disease. LDL goal is lower for patients with diabetes or heart disease.",
  "lft": "Liver function tests help to find liver damage and bile flow problems. Raised SGOT / SGPT suggest liver cell injury; raised ALP and bilirubin may suggest bile duct blockage. Correlate with clinical findings.",
  "kft": "Kidney function tests help to assess how well the kidneys remove waste. Raised urea and creatinine suggest reduced kidney function. Dehydration and some medicines can also raise these values.",
  "ra": "Rheumatoid factor is raised in rheumatoid arthritis, but it can also be raised in other autoimmune diseases, chronic infections and in some healthy elderly persons. Correlate clinically; Anti-CCP is more specific.",
  "aso": "ASO titre is raised after a streptococcal infection such as sore throat. It is used in the work-up of rheumatic fever and post-streptococcal glomerulonephritis. A rising titre in paired samples is more significant.",
  "vdrl": "VDRL / RPR is a screening test for syphilis. A reactive result must be confirmed by a treponemal test (TPHA / FTA-ABS). False positive results can occur in pregnancy, autoimmune disease and some infections.",
  "occult": "Stool occult blood detects hidden (non-visible) blood in stool, which may come from the gut. A positive result needs further evaluation. Red meat, some vegetables and iron tablets can interfere.",
  "pt": "Prothrombin time measures the extrinsic clotting pathway and is used to monitor warfarin treatment through INR. Prolonged PT may be seen in liver disease, vitamin K deficiency and anticoagulant therapy.",
  "aptt": "APTT measures the intrinsic clotting pathway. It is prolonged in haemophilia, von Willebrand disease, liver disease, and in patients on heparin.",
  "bgroup": "Blood group is determined by forward grouping with anti-A, anti-B and anti-D antisera. Rh negative mothers need antenatal care for Rh incompatibility.",
  "mpsmear": "Thick and thin smears are stained and examined for malaria parasites. A negative smear does not exclude malaria; repeat after 6 - 12 hours if fever continues.",
  "hpylori": "H. pylori antibody test shows exposure to the bacteria. It may stay positive for long after treatment, so it is not suitable to check cure. Stool antigen is preferred for active infection.",
  "ferritin": "Ferritin shows the iron stores of the body. Low value indicates iron deficiency; raised value may be seen in inflammation, liver disease and iron overload."
};
  window.DEFAULT_TESTS.forEach(d => { if (!d.note && DESC[d.id]) d.note = DESC[d.id]; if (d.id === "cbc" || d.id === "cbc_full") d.method = ""; });
})();
