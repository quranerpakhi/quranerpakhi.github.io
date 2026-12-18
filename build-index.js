const fs = require("fs");
const path = require("path");

const DATA_DIR = path.join(__dirname, "..", "data");
const OUT_DIR = path.join(DATA_DIR, "build");

// আরবী হরকত ও তানভীন বাদ দিয়ে plain রূপ বানানো
function stripArabicDiacritics(text) {
  return String(text || "")
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, "")
    .replace(/[إأآا]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/\s+/g, " ")
    .trim();
}

// বাংলা সার্চ কী নর্মালাইজ করা
function normalizeBangla(text) {
  return String(text || "")
    .replace(/[“”"'`.,!?()[\]{}:;/\\|+-]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

// ক্রিয়া না বিশেষ্য তা স্ট্যান্ডার্ড করা
function detectPosType(entry) {
  const raw = String(entry.pos_type || entry.pos || "").toLowerCase();
  if (raw.includes("verb") || raw.includes("ক্রিয়া") || raw.includes("ক্রিয়া")) {
    return "verb";
  }
  if (raw.includes("noun") || raw.includes("বিশেষ্য")) {
    return "noun";
  }
  return "other";
}

function readJsonSafe(filePath) {
  if (!fs.existsSync(filePath)) return null;
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

// dictionary.json (object বা array) এবং verbs.json / nouns.json একত্র করা
function loadEntries() {
  const entries = [];

  const sources = [
    { file: "dictionary.json", defaultPos: null },
    { file: "verbs.json", defaultPos: "verb" },
    { file: "nouns.json", defaultPos: "noun" }
  ];

  for (const src of sources) {
    const data = readJsonSafe(path.join(DATA_DIR, src.file));
    if (!data) continue;

    if (Array.isArray(data)) {
      data.forEach((item, idx) => {
        entries.push({
          id: item.id || `${src.file}_${idx}`,
          arVowel: item.arVowel || item.ar_vowel || item.ar || "",
          root: item.root || "",
          posType: detectPosType({ pos_type: item.pos_type || src.defaultPos, pos: item.pos }),
          posLabel: item.pos || item.pos_label || "",
          bnPrimary: item.bnPrimary || item.bn_short || "",
          bnMeanings: Array.isArray(item.bnMeanings) ? item.bnMeanings : [],
          bnAliases: Array.isArray(item.bn_search_terms) ? item.bn_search_terms : [],
          en: item.en || "",
          uncountable: Boolean(item.uncountable),
          plural: item.plural || null,
          example: item.example || null
        });
      });
    } else if (typeof data === "object") {
      Object.keys(data).forEach((key) => {
        const item = data[key] || {};
        const arVowel = item.arVowel || item.ar_vowel || key;
        entries.push({
          id: item.id || key,
          arVowel,
          root: item.root || "",
          posType: detectPosType({ pos_type: item.pos_type || src.defaultPos, pos: item.pos }),
          posLabel: item.pos || item.pos_label || "",
          bnPrimary: item.bnPrimary || item.bn_short || "",
          bnMeanings: Array.isArray(item.bnMeanings) ? item.bnMeanings : [],
          bnAliases: Array.isArray(item.bn_search_terms) ? item.bn_search_terms : [],
          en: item.en || "",
          uncountable: Boolean(item.uncountable),
          plural: item.plural || null,
          example: item.example || null
        });
      });
    }
  }

  return entries;
}

function pushUnique(arr, value) {
  if (!arr.includes(value)) arr.push(value);
}

function build() {
  const entries = loadEntries();
  const warnings = [];

  const arToBn = {
    exact: {}, // হরকত-সহ key -> entry ids
    plain: {}  // plain key -> entry ids (একাধিক pos থাকলে সব থাকবে)
  };

  const bnToAr = {
    all: {},   // bnKey -> entry ids
    verb: {},  // bnKey -> verb entry ids
    noun: {}   // bnKey -> noun entry ids
  };

  const mergedMap = {};

  for (const entry of entries) {
    const arPlain = stripArabicDiacritics(entry.arVowel);
    if (!arPlain) {
      warnings.push(`Missing Arabic text for id=${entry.id}`);
      continue;
    }

    // সাধারণ গুণগত যাচাই
    if (entry.posType === "verb" && /^এক(টি)?\s+/.test(entry.bnPrimary.trim())) {
      warnings.push(`Verb has "একটি/এক" prefix: ${entry.arVowel} -> "${entry.bnPrimary}"`);
    }
    if (entry.uncountable && /^এক(টি)?\s+/.test(entry.bnPrimary.trim())) {
      warnings.push(`Uncountable noun has "একটি/এক" prefix: ${entry.arVowel} -> "${entry.bnPrimary}"`);
    }

    const record = {
      id: entry.id,
      arVowel: entry.arVowel,
      arPlain,
      root: entry.root,
      posType: entry.posType,
      posLabel: entry.posLabel,
      bnPrimary: entry.bnPrimary,
      bnMeanings: entry.bnMeanings,
      en: entry.en,
      uncountable: entry.uncountable,
      plural: entry.plural,
      example: entry.example
    };

    // কনফ্লিক্ট চেক (একই arVowel দুইবার থাকলে)
    if (mergedMap[entry.arVowel]) {
      warnings.push(`Duplicate exact Arabic entry: ${entry.arVowel}`);
    }
    mergedMap[entry.arVowel] = record;

    // আরবী -> বাংলা ইনডেক্স
    arToBn.exact[entry.arVowel] = arToBn.exact[entry.arVowel] || [];
    pushUnique(arToBn.exact[entry.arVowel], entry.id);

    arToBn.plain[arPlain] = arToBn.plain[arPlain] || [];
    pushUnique(arToBn.plain[arPlain], entry.id);

    // বাংলা -> আরবী রিভার্স ইনডেক্স
    const rawBnCandidates = [
      entry.bnPrimary,
      ...entry.bnMeanings,
      ...entry.bnAliases
    ]
      .join(" / ")
      .split(/[\/,|;]+/);

    for (const rawBn of rawBnCandidates) {
      const cleaned = normalizeBangla(rawBn.replace(/\(.*?\)/g, ""));
      if (!cleaned) continue;

      bnToAr.all[cleaned] = bnToAr.all[cleaned] || [];
      pushUnique(bnToAr.all[cleaned], entry.id);

      if (entry.posType === "verb") {
        bnToAr.verb[cleaned] = bnToAr.verb[cleaned] || [];
        pushUnique(bnToAr.verb[cleaned], entry.id);
      } else if (entry.posType === "noun") {
        bnToAr.noun[cleaned] = bnToAr.noun[cleaned] || [];
        pushUnique(bnToAr.noun[cleaned], entry.id);
      }
    }
  }

  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(path.join(OUT_DIR, "dictionary.merged.json"), JSON.stringify(mergedMap, null, 2), "utf8");
  fs.writeFileSync(path.join(OUT_DIR, "ar_to_bn.json"), JSON.stringify(arToBn, null, 2), "utf8");
  fs.writeFileSync(path.join(OUT_DIR, "bn_to_ar.json"), JSON.stringify(bnToAr, null, 2), "utf8");

  console.log(`Built ${Object.keys(mergedMap).length} entries.`);
  console.log(`AR plain keys: ${Object.keys(arToBn.plain).length}`);
  console.log(`BN reverse keys: ${Object.keys(bnToAr.all).length}`);

  if (warnings.length) {
    console.log("\nWarnings:");
    warnings.forEach((w) => console.log(" - " + w));
  }
}

build();
