// Starter test list, loaded once from the "Tests & Rates" page when no tests exist.
// Rates are examples only — change them to your own rates inside the app.
// p(name, unit, low, high, lowFemale, highFemale, referenceText)
(function () {
  const p = (name, unit = "", low = "", high = "", lowF = "", highF = "", ref = "") => ({ name, unit, low, high, lowF, highF, ref });
  const t = (id, name, category, price, code, sample, method, params) => ({ id, name, category, price, code, sample, method, params });
  window.DEFAULT_TESTS = [
    t("cbc", "Complete Blood Count (CBC)", "Haematology", 300, "CBC", "EDTA Blood", "", [
      p("Haemoglobin", "g/dL", "13", "17", "12", "15"),
      p("Total RBC Count", "million/cumm", "4.5", "5.5", "3.8", "4.8"),
      p("PCV / Haematocrit", "%", "40", "50", "36", "46"),
      p("MCV", "fL", "83", "101"),
      p("MCH", "pg", "27", "32"),
      p("MCHC", "g/dL", "31.5", "34.5"),
      p("Total WBC Count", "/cumm", "4000", "11000"),
      p("Neutrophils", "%", "40", "80"),
      p("Lymphocytes", "%", "20", "40"),
      p("Eosinophils", "%", "1", "6"),
      p("Monocytes", "%", "2", "10"),
      p("Basophils", "%", "0", "2"),
      p("Platelet Count", "lakh/cumm", "1.5", "4.1")]),
    t("esr", "ESR", "Haematology", 80, "ESR", "EDTA Blood", "Westergren", [p("ESR", "mm/1st hr", "0", "15", "0", "20")]),
    t("bgroup", "Blood Group & Rh", "Haematology", 80, "BG", "EDTA Blood", "Slide agglutination", [p("ABO Group", "", "", "", "", "", "-"), p("Rh Factor", "", "", "", "", "", "-")]),
    t("fbs", "Blood Sugar Fasting", "Biochemistry", 60, "FBS", "Fluoride Plasma", "GOD-POD", [p("Glucose Fasting", "mg/dL", "70", "100")]),
    t("ppbs", "Blood Sugar PP", "Biochemistry", 60, "PPBS", "Fluoride Plasma", "GOD-POD", [p("Glucose Post Prandial", "mg/dL", "70", "140")]),
    t("rbs", "Blood Sugar Random", "Biochemistry", 60, "RBS", "Fluoride Plasma", "GOD-POD", [p("Glucose Random", "mg/dL", "70", "140")]),
    t("hba1c", "HbA1c", "Biochemistry", 450, "HBA1C", "EDTA Blood", "", [p("HbA1c", "%", "", "5.6", "", "", "Normal < 5.7; Prediabetes 5.7 - 6.4; Diabetes >= 6.5")]),
    t("lipid", "Lipid Profile", "Biochemistry", 500, "LIPID", "Serum (fasting)", "", [
      p("Total Cholesterol", "mg/dL", "", "200", "", "", "< 200"),
      p("Triglycerides", "mg/dL", "", "150", "", "", "< 150"),
      p("HDL Cholesterol", "mg/dL", "40", "", "", "", "> 40"),
      p("LDL Cholesterol", "mg/dL", "", "100", "", "", "< 100"),
      p("VLDL Cholesterol", "mg/dL", "5", "40"),
      p("Total Cholesterol / HDL Ratio", "", "", "5", "", "", "< 5.0")]),
    t("lft", "Liver Function Test (LFT)", "Biochemistry", 550, "LFT", "Serum", "", [
      p("Bilirubin Total", "mg/dL", "0.3", "1.2"),
      p("Bilirubin Direct", "mg/dL", "0", "0.3"),
      p("Bilirubin Indirect", "mg/dL", "0.1", "1.0"),
      p("SGOT (AST)", "U/L", "0", "40"),
      p("SGPT (ALT)", "U/L", "0", "41"),
      p("Alkaline Phosphatase", "U/L", "40", "129"),
      p("Total Protein", "g/dL", "6.4", "8.3"),
      p("Albumin", "g/dL", "3.5", "5.2"),
      p("Globulin", "g/dL", "2.3", "3.5"),
      p("A/G Ratio", "", "1.1", "2.2")]),
    t("kft", "Kidney Function Test (KFT)", "Biochemistry", 500, "KFT", "Serum", "", [
      p("Blood Urea", "mg/dL", "17", "43"),
      p("BUN", "mg/dL", "7", "20"),
      p("Serum Creatinine", "mg/dL", "0.7", "1.3", "0.6", "1.1"),
      p("Uric Acid", "mg/dL", "3.5", "7.2", "2.6", "6.0"),
      p("Sodium", "mmol/L", "136", "145"),
      p("Potassium", "mmol/L", "3.5", "5.1"),
      p("Chloride", "mmol/L", "98", "107")]),
    t("thyroid", "Thyroid Profile (T3, T4, TSH)", "Hormones", 500, "TFT", "Serum", "CLIA", [
      p("T3 (Total)", "ng/mL", "0.8", "2.0"),
      p("T4 (Total)", "µg/dL", "5.1", "14.1"),
      p("TSH", "µIU/mL", "0.27", "4.2")]),
    t("vitd", "Vitamin D (25-OH)", "Hormones", 1200, "VITD", "Serum", "CLIA", [p("25-OH Vitamin D", "ng/mL", "30", "100", "", "", "Deficient < 20; Insufficient 20 - 29; Sufficient 30 - 100")]),
    t("b12", "Vitamin B12", "Hormones", 900, "B12", "Serum", "CLIA", [p("Vitamin B12", "pg/mL", "197", "771")]),
    t("urine", "Urine Routine & Microscopy", "Clinical Pathology", 150, "URINE", "Urine", "", [
      p("Colour", "", "", "", "", "", "Pale Yellow"),
      p("Appearance", "", "", "", "", "", "Clear"),
      p("pH", "", "4.6", "8.0"),
      p("Specific Gravity", "", "1.005", "1.030"),
      p("Protein", "", "", "", "", "", "Nil"),
      p("Glucose", "", "", "", "", "", "Nil"),
      p("Ketone Bodies", "", "", "", "", "", "Nil"),
      p("Pus Cells", "/hpf", "", "", "", "", "0 - 5"),
      p("RBCs", "/hpf", "", "", "", "", "Nil"),
      p("Epithelial Cells", "/hpf", "", "", "", "", "0 - 5")]),
    t("widal", "Widal Test", "Serology", 150, "WIDAL", "Serum", "Slide agglutination", [
      p("S. Typhi O", "", "", "", "", "", "< 1:80"),
      p("S. Typhi H", "", "", "", "", "", "< 1:160"),
      p("S. Paratyphi AH", "", "", "", "", "", "< 1:80"),
      p("S. Paratyphi BH", "", "", "", "", "", "< 1:80")]),
    t("crp", "CRP (Quantitative)", "Serology", 350, "CRP", "Serum", "Turbidimetry", [p("C-Reactive Protein", "mg/L", "0", "6")]),
    t("dengue", "Dengue NS1 Antigen", "Serology", 600, "NS1", "Serum", "Rapid card", [p("Dengue NS1 Antigen", "", "", "", "", "", "Negative")]),
    t("malaria", "Malaria Antigen (Pv/Pf)", "Serology", 300, "MP", "EDTA Blood", "Rapid card", [p("P. vivax", "", "", "", "", "", "Negative"), p("P. falciparum", "", "", "", "", "", "Negative")])
  ];
  // Auto-calculated values ({Param Name} = another value in the same test) and dropdown choices
  const set = (id, name, k, v) => { const x = window.DEFAULT_TESTS.find(t => t.id === id); const q = x && x.params.find(r => r.name === name); if (q) q[k] = v; };
  set("lft", "Bilirubin Indirect", "formula", "{Bilirubin Total} - {Bilirubin Direct}");
  set("lft", "Globulin", "formula", "{Total Protein} - {Albumin}");
  set("lft", "A/G Ratio", "formula", "{Albumin} / {Globulin}");
  set("lipid", "VLDL Cholesterol", "formula", "{Triglycerides} / 5");
  set("lipid", "LDL Cholesterol", "formula", "{Total Cholesterol} - {HDL Cholesterol} - {Triglycerides} / 5");
  set("lipid", "Total Cholesterol / HDL Ratio", "formula", "{Total Cholesterol} / {HDL Cholesterol}");
  set("kft", "BUN", "formula", "{Blood Urea} / 2.14");
  const grade = "Nil, Trace, +, ++, +++", cells = "0-1, 1-2, 2-4, 4-6, 6-8, 10-15, Plenty", titre = "1:20, 1:40, 1:80, 1:160, 1:320", pn = "Negative, Positive";
  set("bgroup", "ABO Group", "options", "A, B, AB, O");
  set("bgroup", "Rh Factor", "options", "Positive, Negative");
  set("urine", "Colour", "options", "Pale Yellow, Yellow, Dark Yellow, Straw, Reddish");
  set("urine", "Appearance", "options", "Clear, Slightly Turbid, Turbid");
  ["Protein", "Glucose", "Ketone Bodies"].forEach(n => set("urine", n, "options", grade));
  ["Pus Cells", "Epithelial Cells"].forEach(n => set("urine", n, "options", cells));
  set("urine", "RBCs", "options", "Nil, 1-2, 2-4, 4-6, Plenty");
  (window.DEFAULT_TESTS.find(t => t.id === "widal") || { params: [] }).params.forEach(q => q.options = titre);
  set("dengue", "Dengue NS1 Antigen", "options", pn);
  set("malaria", "P. vivax", "options", pn); set("malaria", "P. falciparum", "options", pn);
})();
