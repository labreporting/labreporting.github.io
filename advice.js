// Simple diet / precaution advice written from the abnormal values of a report (no internet or AI needed).
// General guidance only. The lab owner can edit the text and choose per report whether to print it.
(function () {
  const R = (id, title, test, dir, eat, avoid, note) => ({ id, title, test, dir, eat, avoid, note });
  const RULES = [
    R("anaemia", "Low haemoglobin (anaemia)", /^(haemoglobin|hemoglobin|hb)\b/i, "L",
      "Green leafy vegetables (palak, methi), beetroot, pomegranate, dates, jaggery (gud), dal, chana, sprouts, eggs / fish / chicken if you eat them. Take lemon, amla or orange with meals - vitamin C helps iron absorption.",
      "Tea or coffee with meals or just after, junk food, skipping meals.", "Iron tablets only if your doctor advises."),
    R("hbhigh", "High haemoglobin", /^(haemoglobin|hemoglobin|hb)\b/i, "H",
      "Plenty of water and fluids through the day.", "Smoking, dehydration, iron or vitamin supplements unless advised by your doctor.", ""),
    R("sugar", "High blood sugar", /(glucose|blood sugar|\bfbs\b|\bppbs\b|\brbs\b|hba1c|glycosylated|glycated)/i, "H",
      "Jowar, bajra, ragi, oats, brown rice in small portion, dal, sprouts, green vegetables, salad, curd, a few nuts. Guava, apple, papaya in moderation. Eat small meals at regular times.",
      "Sugar, sweets, jaggery, cold drinks, packaged juices, maida, white bread, fried food, extra mango / banana / grapes / chikoo, skipping meals.", "Walk 30 minutes daily. Do not stop or change diabetes medicine without asking your doctor."),
    R("lipid", "High cholesterol / fats", /(cholesterol|ldl|triglyceride|vldl)/i, "H",
      "Oats, fruits, vegetables, salad, almonds and walnuts (a handful), flaxseed, fish (if you eat fish), garlic. Cook in very little oil.",
      "Ghee, butter, deep-fried food (samosa, pakoda, puri), bakery items and biscuits, red meat, sweets, full-cream milk, smoking.", "Walk or exercise 30-45 minutes daily."),
    R("hdl", "Low HDL (good cholesterol)", /\bhdl\b/i, "L",
      "Nuts, fish (if you eat fish), olive / mustard oil in small amount, fruits and vegetables.", "Smoking, packaged and fried food, sugary drinks.", "Regular exercise raises HDL."),
    R("uric", "High uric acid", /uric/i, "H",
      "Plenty of water (3 litres a day), lemon water, vegetables, whole grains, low-fat milk and curd.",
      "Red meat, liver and other organ meat, prawns and shellfish, alcohol (especially beer), sweet cold drinks. Limit rajma, soyabean and excess dal if your doctor says so.", "Do not skip water; it helps remove uric acid."),
    R("kidney", "High kidney values (creatinine / urea)", /(creatinine|\burea\b|\bbun\b)/i, "H",
      "Fresh, simple home-cooked food. Drink water as advised by your doctor.",
      "Extra salt, pickles, papad, packaged and salty snacks, protein powders and supplements, painkillers such as diclofenac or ibuprofen without a doctor's advice.", "Meet your doctor soon. Do not take herbal or self medicines."),
    R("liver", "High liver values (SGPT / SGOT / bilirubin)", /(sgpt|sgot|\balt\b|\bast\b|bilirubin|alkaline|\balp\b|\bggt\b)/i, "H",
      "Light home food (khichdi, dal, boiled vegetables), fresh fruits, papaya, curd or buttermilk, plenty of water.",
      "Alcohol (completely), oily, fried and spicy food, junk and bakery food, tobacco, self medicines, painkillers and herbal tablets.", "See your doctor soon, especially if the eyes or urine look yellow."),
    R("tshhigh", "High TSH (under-active thyroid)", /\btsh\b/i, "H",
      "Normal amount of iodised salt, fresh fruits and vegetables, dal, milk and curd.", "Too much soy products, junk food. Avoid large amounts of raw cabbage, cauliflower and broccoli.", "If thyroid medicine is prescribed, take it on an empty stomach, 30-45 minutes before breakfast."),
    R("tshlow", "Low TSH (over-active thyroid)", /\btsh\b/i, "L",
      "Balanced food, milk, curd, fruits and vegetables.", "Tea, coffee and energy drinks in excess, smoking, seaweed and iodine supplements.", "Please consult your doctor for a thyroid check."),
    R("vitd", "Low vitamin D", /vitamin\s*d|25[\s-]*(oh|hydroxy)/i, "L",
      "Milk, curd, paneer, egg yolk, fish (if you eat fish), mushrooms. Sit in morning sunlight for 15-20 minutes daily.", "Cola and cold drinks in excess, smoking, alcohol.", "Take vitamin D tablets or sachets only as prescribed."),
    R("b12", "Low vitamin B12", /b[\s-]*12|cobalamin/i, "L",
      "Milk, curd, paneer, eggs, fish and chicken (if you eat them), fortified cereals.", "Alcohol, smoking, long use of antacid tablets without advice.", "Vegetarians often need B12 supplements. Ask your doctor."),
    R("platelet", "Low platelet count", /platelet/i, "L",
      "Plenty of fluids (water, ORS, coconut water, soup), fresh fruits and vegetables, dal, milk, eggs. Papaya and pomegranate are commonly taken.",
      "Aspirin, ibuprofen and other painkillers without a doctor's advice, alcohol, rough sports and risk of injury.", "Meet your doctor the same day if there is fever, bleeding, black stools or severe weakness."),
    R("wbc", "High white cell count / infection signs", /(total\s*(wbc|leucocyte|leukocyte)|\btlc\b|\bwbc\b|neutrophil)/i, "H",
      "Rest, plenty of fluids, fresh light home-cooked food, fruits.", "Street food, outside water, junk food, smoking and alcohol.", "See your doctor if fever or pain continues."),
    R("esr", "Raised ESR / CRP (inflammation)", /(\besr\b|\bcrp\b|c[\s-]*reactive)/i, "H",
      "Fresh fruits and vegetables, turmeric milk, plenty of water, enough sleep.", "Junk and fried food, smoking, alcohol.", "This is a general marker. Your doctor will tell the cause."),
    R("eos", "High eosinophils (allergy / worms)", /eosinophil/i, "H",
      "Fresh home food, washed fruits and vegetables, clean boiled water.", "Dust and known allergens, uncooked or street food.", "Wash hands before meals. Ask your doctor about deworming."),
    R("calcium", "Low calcium", /^calcium/i, "L",
      "Milk, curd, paneer, ragi, til (sesame), almonds, green leafy vegetables. Morning sunlight.", "Too much tea, coffee, cola and salt, smoking.", "Calcium tablets only as advised."),
    R("urinesugar", "Sugar in urine", /(sugar|glucose)/i, "A", "Same food advice as for high blood sugar (see above): whole grains, vegetables, dal, salad.", "Sweets, sugar, cold drinks, fried food.", "Please get a blood sugar test done and meet your doctor.", "urine"),
    R("urineprot", "Protein in urine", /(protein|albumin)/i, "A", "Fresh home food, plenty of water as advised.", "Extra salt, pickles, papad, painkillers without advice.", "Please meet your doctor for a kidney check.", "urine"),
    R("uti", "Pus cells in urine (possible urine infection)", /(pus|leucocyte|leukocyte|wbc)/i, "A", "Water 3-4 litres a day, coconut water, barley water, curd.", "Holding urine for long, excess tea and coffee, spicy food, alcohol.", "Keep the private area clean and dry. Meet your doctor, as medicine may be needed.", "urine"),
    R("typhoid", "Widal / typhoid positive", /(widal|typhi|salmonella|\bto\b|\bth\b)/i, "A", "Boiled and cooled water, khichdi, dal water, curd rice, banana, soft home food, plenty of fluids.", "Street food, raw salads, cut fruit from outside, spicy and oily food.", "Complete the full course of medicine given by your doctor.", "sero"),
    R("dengue", "Dengue positive", /(ns1|dengue)/i, "A", "Plenty of fluids (water, ORS, coconut water, soup), light home food, fruits.", "Aspirin and ibuprofen, outside food, mosquito bites.", "Rest and meet your doctor. Platelet count must be watched.", "sero"),
    R("malaria", "Malaria positive", /(malaria|plasmodium|\bmp\b)/i, "A", "Light home food, fluids, fruits.", "Delay in treatment, mosquito bites.", "Take the full course of medicine, use a mosquito net.", "sero")
  ];
  const GENERAL = "Drink 2-3 litres of water a day (unless your doctor has limited fluids), sleep 7-8 hours, walk 30 minutes daily, avoid tobacco and alcohol, take medicines only as prescribed, and repeat tests when your doctor says.";
  window.ADVICE_DISCLAIMER = "This is general guidance made from your report values. It is not a replacement for your doctor's advice. Please show this report to your doctor.";
  // Returns text in a simple format:  ## Heading / EAT: ... / AVOID: ... / NOTE: ...
  window.buildAdvice = function (c, flagOf, pickRows, isHead) {
    const g = (c.patient || {}).gender, hit = {}, order = [];
    (c.tests || []).forEach(t => {
      const urine = /urine|stool/i.test((t.name || "") + " " + (t.category || "")), sero = /serolog|widal|dengue|malaria|typhoid/i.test((t.name || "") + " " + (t.category || ""));
      pickRows(t.params).forEach(p => {
        if (isHead(p)) return; const f = flagOf(p, g, p.value); if (!f) return;
        RULES.forEach(r => {
          if (r.dir !== f) return; if (!r.test.test(String(p.name || "").trim())) return;
          if (r.id === "urinesugar" || r.id === "urineprot" || r.id === "uti") { if (!urine) return; }
          if (r.id === "typhoid" || r.id === "dengue" || r.id === "malaria") { if (!sero && !/widal|dengue|malaria|typhoid|ns1/i.test(t.name || "")) return; }
          if (r.id === "sugar" && urine) return;
          if (!hit[r.id]) { hit[r.id] = r; order.push(r.id); }
        });
      });
    });
    if (!order.length) return "## Your values are within the normal range\nEAT: A balanced home-cooked diet: roti or rice in moderate amount, dal, vegetables, salad, fruits, milk or curd.\nAVOID: Too much oily, sugary and packaged food, tobacco and alcohol.\nNOTE: " + GENERAL;
    const out = order.map(id => { const r = hit[id]; return "## " + r.title + "\nEAT: " + r.eat + "\nAVOID: " + r.avoid + (r.note ? "\nNOTE: " + r.note : ""); });
    out.push("## For everyone\nNOTE: " + GENERAL);
    return out.join("\n");
  };
  // text -> [{h, lines:[{k:"EAT"|"AVOID"|"NOTE"|"", t}]}]
  window.parseAdvice = function (text) {
    const blocks = []; let cur = null;
    String(text || "").split(/\r?\n/).forEach(l => {
      const s = l.trim(); if (!s) return;
      if (s.startsWith("## ")) { cur = { h: s.slice(3), lines: [] }; blocks.push(cur); return; }
      if (!cur) { cur = { h: "", lines: [] }; blocks.push(cur); }
      const m = s.match(/^(EAT|AVOID|NOTE)\s*:\s*(.*)$/i);
      cur.lines.push(m ? { k: m[1].toUpperCase(), t: m[2] } : { k: "", t: s });
    });
    return blocks;
  };
})();
