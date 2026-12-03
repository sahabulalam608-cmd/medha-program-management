/* === MPM — Assessment Survey reader (browser side) ===
 *
 * The portal reads the survey through the Apps Script backend
 * (action "getSurveyRows"). While that action is not deployed yet, the
 * very same three tabs are read straight from the sheet, so the Survey
 * page keeps working. The backend is always tried first.
 *
 * This reader only READS. It never writes to the sheet.
 */
const Survey = (() => {
  const SHEET_ID = "1f1lPFlXA8tRXtg5GfyetufaUYHYnZPn9AfCHiOwZwII";
  const TABS = ["Assessment Survey", "NCM Part-1", "NCM Part-2"];

  const PHASES = [
    { id: "p1", n: 1, title: "Phase 01 — Brand & Research", items: [
      ["brandProfile", "Brand Profile"], ["project", "Project"],
      ["aiAgent", "Required AI Agents"], ["customSkills", "Custom Skills"],
      ["productResearch", "Product Research"] ] },
    { id: "p2", n: 2, title: "Phase 02 — Content Strategy & Creation", items: [
      ["aiImage", "Image Content"], ["aiVideo", "Video Content"],
      ["aiVoice", "Voice/Audio Content"],
      ["quality", "Content Quality, Relevance & Brand Consistency"] ] },
    { id: "p3", n: 3, title: "Phase 03 — Medha AI Business Intelligence & Meta Ads", items: [
      ["metaConnect", "Meta Ads Account Connection"], ["metaAnalysis", "Meta Ads Report Analysis"] ] },
    { id: "p4", n: 4, title: "Phase 04 — Medha AI Integration & Productivity", items: [
      ["lifeCreate", "Life OS Creation"], ["jobsCreate", "Jobs Creation"],
      ["integrationsCore", "Gmail, Drive, Sheet and Calendar Connection"],
      ["integrationsSocial", "Telegram, WhatsApp, Facebook and LinkedIn Connection"] ] }
  ];

  /* the sheet holds Yes / Partially / No — or the Bangla twin */
  const STATUS = {
    "yes": "Yes", "partially": "Partially", "no": "No",
    "হ্যাঁ": "Yes", "হ্যাঁ, পেরেছি": "Yes",
    "আংশিক": "Partially", "আংশিক পেরেছি": "Partially",
    "না": "No", "না, পারিনি": "No"
  };

  const str = (v) => (v === null || v === undefined) ? "" : String(v).trim();
  const lines = (v) => str(v).split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  const num = (v) => { const n = parseFloat(str(v).replace("%", "")); return isNaN(n) ? 0 : n; };

  /* the sheet stores "dd-MM-yyyy hh:mm:ss a" */
  const time = (s) => {
    const t = str(s);
    if (!t) return 0;
    const m = t.match(/^(\d{1,2})-(\d{1,2})-(\d{4})[ ,]+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([AaPp][Mm])?/);
    if (!m) return 0;
    let h = parseInt(m[4], 10);
    const ap = String(m[7] || "").toLowerCase();
    if (ap === "pm" && h < 12) h += 12;
    if (ap === "am" && h === 12) h = 0;
    return new Date(+m[3], +m[2] - 1, +m[1], h, +m[5], +(m[6] || 0)).getTime();
  };

  const status = (v) => {
    const s = str(v);
    if (!s) return "";
    return STATUS[s.toLowerCase()] || STATUS[s] || s;
  };

  /* benefit answers are free sentences */
  const benefitState = (v) => {
    const s = str(v);
    if (!s) return "";
    const low = s.toLowerCase();
    if (low.indexOf("partially") >= 0 || s.indexOf("আংশিক") >= 0) return "Partial";
    if (low.indexOf("did not") >= 0 || low.indexOf("could not") >= 0 ||
        s.indexOf("না,") === 0 || s.indexOf("না ") === 0 ||
        s.indexOf("দিইনি") >= 0 || s.indexOf("পাইনি") >= 0) return "No";
    if (low.indexOf("yes") >= 0 || s.indexOf("হ্যাঁ") === 0) return "Yes";
    return s;
  };

  /* --- a small CSV reader: quoted fields, commas and line breaks inside --- */
  const parseCsv = (text) => {
    const rows = [];
    let row = [], cell = "", quoted = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (quoted) {
        if (ch === '"') {
          if (text[i + 1] === '"') { cell += '"'; i++; }
          else quoted = false;
        } else cell += ch;
      } else if (ch === '"') quoted = true;
      else if (ch === ",") { row.push(cell); cell = ""; }
      else if (ch === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
      else if (ch === "\r") { /* ignore */ }
      else cell += ch;
    }
    if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
    return rows;
  };

  const fetchTab = async (tab) => {
    const url = "https://docs.google.com/spreadsheets/d/" + SHEET_ID +
      "/gviz/tq?tqx=out:csv&sheet=" + encodeURIComponent(tab);
    const r = await fetch(url, { credentials: "omit" });
    if (!r.ok) throw new Error("sheet read failed (" + r.status + ")");
    const all = parseCsv(await r.text());
    if (!all.length) return { headers: [], rows: [] };
    const headers = all[0].map(str);
    const rows = all.slice(1).filter((cells) => cells.some((c) => str(c) !== ""));
    return { headers, rows };
  };

  const rowOf = (o, tab) => {
    const name = str(o["Name"]);
    const ncmId = str(o["NCM ID"]);
    const mail = str(o["Course Email"]);
    if (!name && !ncmId && !mail) return null;

    const phases = {};
    PHASES.forEach((p) => {
      const pre = "P" + p.n + " ";
      const items = p.items.map((it) => ({
        key: it[0], label: it[1], value: status(o[pre + it[1]])
      }));
      const reasons = lines(o[pre + "Reasons"]).map((line) => {
        const m = line.match(/^(.*?)\s*\(([^)]*)\)\s*[:：]\s*(.*)$/);
        if (m) return { label: m[1].trim(), status: status(m[2]), text: m[3].trim() };
        return { label: "", status: "", text: line };
      });
      const urls = lines(o[pre + "Work File URL"]);
      const fnames = lines(o[pre + "File Name"]);
      const fsizes = lines(o[pre + "File Size"]);
      const files = urls.map((u, i) => ({ url: u, name: fnames[i] || "", size: fsizes[i] || "" }));
      const links = lines(o[pre + "Drive Link"]);
      const access = lines(o[pre + "Link Access"]);
      phases[p.id] = {
        id: p.id, title: p.title,
        pct: num(o[pre + "Progress %"]),
        items: items, reasons: reasons, files: files,
        links: links.map((l, i) => ({ url: l, access: access[i] || "" })),
        note: str(o[pre + "Note"])
      };
    });

    const benefits = [];
    Object.keys(o).forEach((h) => {
      const m = h.match(/^(NCM-P\d)\s+Benefit:\s*(.+)$/i);
      if (!m) return;
      const v = str(o[h]);
      if (!v) return;
      benefits.push({ tag: m[1].toUpperCase(), label: m[2], value: v, state: benefitState(v) });
    });

    const benReasons = lines(o["Benefit Reasons"]).map((line) => {
      const i = line.indexOf(":");
      return { key: i > 0 ? line.slice(0, i).trim() : "", text: i > 0 ? line.slice(i + 1).trim() : line };
    });

    const prog = str(o["NCM Program"]);
    const part = /P1|Part-?1/i.test(prog) ? "NCM-P1" : (/P2|Part-?2/i.test(prog) ? "NCM-P2" : prog);

    return {
      tab: tab,
      submittedAt: str(o["Submitted At"]),
      serial: str(o["Serial"]),
      name: name,
      gender: str(o["Gender"]),
      courseEmail: mail,
      medhaEmail: str(o["Medha Access Email"]),
      mobile: str(o["Mobile"]),
      whatsapp: str(o["WhatsApp"]),
      roadHouse: str(o["Road / House"]),
      villageArea: str(o["Village / Area"]),
      thanaUpazila: str(o["Thana / Upazila"]),
      district: str(o["District"]),
      program: prog,
      part: part,
      ncmId: ncmId,
      facebook: str(o["Facebook Link"]),
      facebookPage: str(o["Facebook Page Link"]),
      business: str(o["Business/Brand Name"]),
      domain: str(o["Domain Link"]),
      niche: str(o["Niche/Category"]),
      product: str(o["Product/Service Name"]),
      phases: phases,
      benefits: benefits,
      benefitReasons: benReasons,
      overallPct: num(o["Overall Progress %"]),
      rating: str(o["Self Rating"]),
      challenge: str(o["Biggest Challenge"]),
      solution: str(o["How Solved"]),
      consent: str(o["Consent"]),
      emailStatus: str(o["Email Status"]),
      emailSent: str(o["Email Sent"]),
      emailCount: str(o["Email Count"]),
      emailError: str(o["Email Error"]),
      category: str(o["Category/Tag"]),
      adminNotes: str(o["Admin Notes"]),
      pdfUrl: str(o["PDF File URL"]),
      pdfName: str(o["PDF File Name"]),
      language: str(o["Language"])
    };
  };

  /* every submission (master tab + program mirrors, de-duplicated) */
  const read = async () => {
    const seen = {}, rows = [], tabs = [];
    for (const name of TABS) {
      let data;
      try { data = await fetchTab(name); }
      catch (e) { tabs.push(name + ": " + (e && e.message ? e.message : "missing")); continue; }
      let n = 0;
      data.rows.forEach((cells) => {
        const o = {};
        data.headers.forEach((h, i) => { o[h] = str(cells[i]); });
        const rec = rowOf(o, name);
        if (!rec) return;
        const key = (rec.ncmId || "") + "|" + (rec.submittedAt || "") + "|" + (rec.serial || "");
        if (seen[key]) return;
        seen[key] = 1;
        rows.push(rec);
        n++;
      });
      tabs.push(name + ": " + n);
    }
    rows.sort((a, b) => {
      const ta = time(a.submittedAt), tb = time(b.submittedAt);
      if (tb !== ta) return tb - ta;
      return String(b.submittedAt || "").localeCompare(String(a.submittedAt || ""));
    });
    return {
      success: true, rows: rows, count: rows.length, tabs: tabs,
      updatedAt: new Date().toISOString(), source: "sheet"
    };
  };

  return { read: read, TABS: TABS };
})();
