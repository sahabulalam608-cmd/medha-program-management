/* ============================================================
 * MPM - Assessment Survey reader  (paste-in patch)
 *
 * এই ফাইলটা আলাদা একটা Apps Script প্রজেক্ট নয়।
 * এটা শুধু "getSurveyRows" ফিচারটা ব্যাকএন্ডে যোগ করার কোড।
 *
 * কিভাবে বসাবেন (কোনো কিছু মুছবেন না):
 *
 *  ধাপ ১ — Apps Script খুলুন (যেই প্রজেক্টে মেম্বার ডেটা পড়া হয়)।
 *
 *  ধাপ ২ — switch(action) ব্লকের ভেতরে এই একটা লাইন বসান:
 *      case "getSurveyRows": return getSurveyRows_(data.tab || "");
 *    (মেম্বার-ব্যাকএন্ড স্ক্রিপ্টে লাইনটির ইন্ডেন্ট ৬ স্পেস হবে)
 *
 *  ধাপ ৩ — এই ফাইলের পুরো কোডটা (surveyStr_ থেকে getSurveyRows_ পর্যন্ত)
 *    স্ক্রিপ্টের শেষে নতুন করে পেস্ট করুন।
 *
 *  ধাপ ৪ — Save, তারপর Deploy -> Manage deployments -> নতুন Version -> Deploy
 *    (শুধু Save করলে হবে না।)
 *
 * নোট: এই কোড কোনো ফাইল মুছে না, কোনো ফাংশন বদলায় না —
 *       শুধু পাশে পাশে নতুন কিছু যোগ করে।
 * ============================================================ */

var SURVEY_TABS = ["Assessment Survey", "NCM Part-1", "NCM Part-2"];

var SURVEY_PHASES = [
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

/* the sheet holds Yes / Partially / No — or the Bangla twin when the
   member filled the form in Bangla */
var SURVEY_STATUS = {
  "yes": "Yes", "partially": "Partially", "no": "No",
  "হ্যাঁ": "Yes", "হ্যাঁ, পেরেছি": "Yes",
  "আংশিক": "Partially", "আংশিক পেরেছি": "Partially",
  "না": "No", "না, পারিনি": "No"
};

function surveyStr_(v) { return (v === null || v === undefined) ? "" : String(v).trim(); }

function surveyLines_(v) {
  return surveyStr_(v).split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean);
}

function surveyNum_(v) {
  var n = parseFloat(surveyStr_(v).replace("%", ""));
  return isNaN(n) ? 0 : n;
}

/* the sheet stores "dd-MM-yyyy hh:mm:ss a" — sort on the real date, not the text */
function surveyTime_(s) {
  var str = surveyStr_(s);
  if (!str) return 0;
  var m = str.match(/^(\d{1,2})-(\d{1,2})-(\d{4})[ ,]+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([AaPp][Mm])?/);
  if (!m) return 0;
  var h = parseInt(m[4], 10);
  var ap = String(m[7] || "").toLowerCase();
  if (ap === "pm" && h < 12) h += 12;
  if (ap === "am" && h === 12) h = 0;
  return new Date(parseInt(m[3], 10), parseInt(m[2], 10) - 1, parseInt(m[1], 10),
    h, parseInt(m[5], 10), parseInt(m[6] || 0, 10)).getTime();
}

function surveyStatus_(v) {
  var s = surveyStr_(v);
  if (!s) return "";
  return SURVEY_STATUS[s.toLowerCase()] || SURVEY_STATUS[s] || s;
}

/* benefit answers are free sentences ("Yes, I received it" / "হ্যাঁ, পেয়েছি" …) */
function surveyBenefitState_(v) {
  var s = surveyStr_(v);
  if (!s) return "";
  var low = s.toLowerCase();
  if (low.indexOf("partially") >= 0 || s.indexOf("আংশিক") >= 0) return "Partial";
  if (low.indexOf("did not") >= 0 || low.indexOf("could not") >= 0 ||
      s.indexOf("না,") === 0 || s.indexOf("না ") === 0 || s.indexOf("দিইনি") >= 0 ||
      s.indexOf("পাইনি") >= 0) return "No";
  if (low.indexOf("yes") >= 0 || s.indexOf("হ্যাঁ") === 0) return "Yes";
  return s;
}

function surveyRow_(o, tab) {
  var name = surveyStr_(o["Name"]);
  var ncmId = surveyStr_(o["NCM ID"]);
  var mail = surveyStr_(o["Course Email"]);
  if (!name && !ncmId && !mail) return null;

  var phases = {};
  SURVEY_PHASES.forEach(function (p) {
    var pre = "P" + p.n + " ";
    var items = p.items.map(function (it) {
      return { key: it[0], label: it[1], value: surveyStatus_(o[pre + it[1]]) };
    });
    var reasons = surveyLines_(o[pre + "Reasons"]).map(function (line) {
      var m = line.match(/^(.*?)\s*\(([^)]*)\)\s*[:：]\s*(.*)$/);
      if (m) return { label: m[1].trim(), status: surveyStatus_(m[2]), text: m[3].trim() };
      return { label: "", status: "", text: line };
    });
    var urls = surveyLines_(o[pre + "Work File URL"]);
    var fnames = surveyLines_(o[pre + "File Name"]);
    var fsizes = surveyLines_(o[pre + "File Size"]);
    var files = urls.map(function (u, i) {
      return { url: u, name: fnames[i] || "", size: fsizes[i] || "" };
    });
    var links = surveyLines_(o[pre + "Drive Link"]);
    var access = surveyLines_(o[pre + "Link Access"]);
    phases[p.id] = {
      id: p.id, title: p.title,
      pct: surveyNum_(o[pre + "Progress %"]),
      items: items, reasons: reasons, files: files,
      links: links.map(function (l, i) { return { url: l, access: access[i] || "" }; }),
      note: surveyStr_(o[pre + "Note"])
    };
  });

  var benefits = [];
  Object.keys(o).forEach(function (h) {
    var m = h.match(/^(NCM-P\d)\s+Benefit:\s*(.+)$/i);
    if (!m) return;
    var v = surveyStr_(o[h]);
    if (!v) return;
    benefits.push({ tag: m[1].toUpperCase(), label: m[2], value: v, state: surveyBenefitState_(v) });
  });

  var benReasons = surveyLines_(o["Benefit Reasons"]).map(function (line) {
    var i = line.indexOf(":");
    return { key: i > 0 ? line.slice(0, i).trim() : "", text: i > 0 ? line.slice(i + 1).trim() : line };
  });

  var prog = surveyStr_(o["NCM Program"]);
  var part = /P1|Part-?1/i.test(prog) ? "NCM-P1" : (/P2|Part-?2/i.test(prog) ? "NCM-P2" : prog);

  return {
    tab: tab,
    submittedAt: surveyStr_(o["Submitted At"]),
    serial: surveyStr_(o["Serial"]),
    name: name,
    gender: surveyStr_(o["Gender"]),
    courseEmail: mail,
    medhaEmail: surveyStr_(o["Medha Access Email"]),
    mobile: surveyStr_(o["Mobile"]),
    whatsapp: surveyStr_(o["WhatsApp"]),
    roadHouse: surveyStr_(o["Road / House"]),
    villageArea: surveyStr_(o["Village / Area"]),
    thanaUpazila: surveyStr_(o["Thana / Upazila"]),
    district: surveyStr_(o["District"]),
    program: prog,
    part: part,
    ncmId: ncmId,
    facebook: surveyStr_(o["Facebook Link"]),
    facebookPage: surveyStr_(o["Facebook Page Link"]),
    business: surveyStr_(o["Business/Brand Name"]),
    domain: surveyStr_(o["Domain Link"]),
    niche: surveyStr_(o["Niche/Category"]),
    product: surveyStr_(o["Product/Service Name"]),
    phases: phases,
    benefits: benefits,
    benefitReasons: benReasons,
    overallPct: surveyNum_(o["Overall Progress %"]),
    rating: surveyStr_(o["Self Rating"]),
    challenge: surveyStr_(o["Biggest Challenge"]),
    solution: surveyStr_(o["How Solved"]),
    consent: surveyStr_(o["Consent"]),
    emailStatus: surveyStr_(o["Email Status"]),
    emailSent: surveyStr_(o["Email Sent"]),
    emailCount: surveyStr_(o["Email Count"]),
    emailError: surveyStr_(o["Email Error"]),
    category: surveyStr_(o["Category/Tag"]),
    adminNotes: surveyStr_(o["Admin Notes"]),
    pdfUrl: surveyStr_(o["PDF File URL"]),
    pdfName: surveyStr_(o["PDF File Name"]),
    language: surveyStr_(o["Language"])
  };
}

/** Every survey submission (master tab + program mirrors, de-duplicated). */
function getSurveyRows_(tabFilter) {
  try {
    var ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
    var seen = {}, rows = [], tabs = [];
    SURVEY_TABS.forEach(function (name) {
      if (tabFilter && name !== tabFilter) return;
      var sh = ss.getSheetByName(name);
      if (!sh) { tabs.push(name + ": missing"); return; }
      var lastCol = sh.getLastColumn();
      var lastRow = sh.getLastRow();
      if (!lastCol || lastRow < 2) { tabs.push(name + ": 0"); return; }
      var hdr = sh.getRange(1, 1, 1, lastCol).getValues()[0].map(surveyStr_);
      var vals = sh.getRange(2, 1, lastRow - 1, lastCol).getValues();
      var n = 0;
      vals.forEach(function (r) {
        var o = {};
        for (var i = 0; i < hdr.length; i++) o[hdr[i]] = r[i];
        var rec = surveyRow_(o, name);
        if (!rec) return;
        var key = (rec.ncmId || "") + "|" + (rec.submittedAt || "") + "|" + (rec.serial || "");
        if (seen[key]) return;
        seen[key] = 1;
        rows.push(rec);
        n++;
      });
      tabs.push(name + ": " + n);
    });
    rows.sort(function (a, b) {
      var ta = surveyTime_(a.submittedAt), tb = surveyTime_(b.submittedAt);
      if (tb !== ta) return tb - ta;
      return String(b.submittedAt || "").localeCompare(String(a.submittedAt || ""));
    });
    return {
      success: true, rows: rows, count: rows.length, tabs: tabs,
      updatedAt: new Date().toISOString()
    };
  } catch (e) {
    return { success: false, message: e.message, rows: [], count: 0 };
  }
}
