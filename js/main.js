// HTML-এর বিশেষ চিহ্ন নিরাপদ করে (নিরাপত্তার জন্য)
function escapeHtml(value) {
    return String(value == null ? "" : value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

// escape করে এবং নতুন লাইনকে <br> বানায়
function escapeHtmlMultiline(value) {
    return escapeHtml(value).replace(/\r?\n/g, "<br>");
}

// সঠিক CSV পার্সার: ঘরের ভেতরে কমা, নতুন লাইন ও "" সব সামলায়
function parseCsv(text) {
    var rows = [];
    var row = [];
    var cell = "";
    var inQuotes = false;
    text = String(text || "").replace(/^\uFEFF/, "");

    function endRow() {
        row.push(cell.trim());
        cell = "";
        var hasData = row.some(function(c) { return c !== ""; });
        if (hasData) rows.push(row);
        row = [];
    }

    for (var i = 0; i < text.length; i++) {
        var ch = text.charAt(i);
        if (inQuotes) {
            if (ch === '"') {
                if (text.charAt(i + 1) === '"') { cell += '"'; i++; }
                else { inQuotes = false; }
            } else {
                cell += ch;
            }
        } else if (ch === '"') {
            inQuotes = true;
        } else if (ch === ',') {
            row.push(cell.trim());
            cell = "";
        } else if (ch === '\n' || ch === '\r') {
            if (ch === '\r' && text.charAt(i + 1) === '\n') i++;
            endRow();
        } else {
            cell += ch;
        }
    }
    if (cell !== "" || row.length) endRow();
    return rows;
}
// হালকা বার্তা (toast) দেখানোর ফাংশন
function showToast(message) {
    var old = document.getElementById('kp-toast');
    if (old) old.remove();

    var toast = document.createElement('div');
    toast.id = 'kp-toast';
    toast.setAttribute('role', 'status');
    toast.textContent = message;
    toast.style.cssText = [
        'position: fixed',
        'bottom: 90px',
        'left: 50%',
        'transform: translateX(-50%)',
        'max-width: 90%',
        'background: #2c3e50',
        'color: #ffffff',
        'padding: 12px 20px',
        'border-radius: 10px',
        'font-size: 15px',
        'text-align: center',
        'box-shadow: 0 6px 20px rgba(0,0,0,0.25)',
        'z-index: 100000'
    ].join(';');

    document.body.appendChild(toast);
    setTimeout(function() { toast.remove(); }, 3500);
}

// লিংক থাকলে বাটন চালু করে, না থাকলে ক্লিকে বার্তা দেখায়
function setupLiveLink(buttonId, url, emptyMessage) {
    var btn = document.getElementById(buttonId);
    if (!btn) return;

    var cleanUrl = (url || "").trim();
    var isValid = /^https?:\/\//i.test(cleanUrl);

    if (isValid) {
        btn.href = cleanUrl;
        btn.target = "_blank";
        btn.rel = "noopener";
        btn.classList.remove("link-unavailable");
        btn.onclick = null;
    } else {
        btn.href = "#";
        btn.removeAttribute("target");
        btn.classList.add("link-unavailable");
        btn.onclick = function(e) {
            e.preventDefault();
            showToast(emptyMessage);
        };
    }
}
// ১. ওয়েবসাইট লোড হওয়ার সাথে সাথে ডেটা ও লোকাল ডিকশনারি ইনডেক্স আনবে
document.addEventListener("DOMContentLoaded", function() {
        fetch('data/data.json')
        .then(function(response) { return response.json(); })
        .then(function(data) {
            window.allData = data;
            var live = data.live_classes || {};
            setupLiveLink('whatsapp-btn', live.whatsapp_link, "এখনো কোনো হোয়াটসঅ্যাপ গ্রুপের লিংক দেওয়া হয়নি।");
            setupLiveLink('meet-btn', live.google_meet_link, "এখনো কোনো লাইভ ক্লাস নির্ধারিত নেই।");
        })
        .catch(function(err) {
            console.log("JSON load error:", err);
            var failMsg = "লিংক লোড করা যায়নি, ইন্টারনেট সংযোগ চেক করুন।";
            setupLiveLink('whatsapp-btn', "", failMsg);
            setupLiveLink('meet-btn', "", failMsg);
        });

    fetch('data/dictionary.json')
        .then(function(response) { return response.ok ? response.json() : {}; })
        .then(function(dictData) {
            if (!dictData || typeof dictData !== 'object') return;
            for (var key in dictData) {
                if (Object.prototype.hasOwnProperty.call(dictData, key) && !Object.prototype.hasOwnProperty.call(customDictionary, key)) {
                    customDictionary[key] = dictData[key];
                }
            }
        })
        .catch(function(err) { console.log("Dictionary JSON load error:", err); });

    loadBuiltDictionaryIndexes();
});

// খোলা থাকা সব সেকশন একসাথে বন্ধ করার সহায়ক ফাংশন
function closeAllSections(exceptId) {
    var allSectionIds = [
        'donate-modal',
        'notes',
        'dictionary-section',
        'quran-section',
        'qa-section',
        'about-section',
        'contact-section',
        'prayer-section',
        'stopwatch-section',
        'sarf-section',
        'qibla-section',
        'quiz-section',
        'sudoku-section'
    ];

    // সুডোকু বন্ধ হলে খেলা সেভ করে টাইমার থামাই
    var sudoku = document.getElementById('sudoku-section');
    if (exceptId !== 'sudoku-section' && sudoku && sudoku.style.display === 'block' && typeof saveSudokuState === 'function') {
        saveSudokuState();
        clearInterval(sdkTimerInt);
    }

    allSectionIds.forEach(function(id) {
        if (id !== exceptId) {
            var el = document.getElementById(id);
            if (el) el.style.display = 'none';
        }
    });
}

// ২. রেগুলার বা এক্সট্রা নোট বাটনে ক্লিক করলে নোট দেখানোর ও বন্ধ করার ফাংশন
var currentNoteType = "";

function filterNotes(type) {
    var notesSection = document.getElementById('notes');
    var container = document.getElementById('notes-container');
    var title = document.getElementById('section-title');
    if (!notesSection || !container || !window.allData) return;

    if (notesSection.style.display === 'block' && currentNoteType === type) {
        notesSection.style.display = 'none';
        currentNoteType = "";
        return;
    }

    currentNoteType = type;
    closeAllSections('notes');
    notesSection.style.display = 'block';
    container.innerHTML = "";

    var notes = [];
    if (type === 'regular') {
        if (title) title.innerText = "রেগুলার ক্লাস নোটসমূহ";
        notes = window.allData.regular_notes || [];
    } else {
        if (title) title.innerText = "অতিরিক্ত (Extra) ক্লাস নোটসমূহ";
        notes = window.allData.extra_notes || [];
    }

    notes.forEach(function(note) {
        var card = document.createElement('div');
        card.className = 'note-card';
        card.innerHTML = '<h3>' + note.title + '</h3>' +
                         '<a href="' + note.link + '" target="_blank" class="view-btn">নোট দেখুন (PDF)</a>';
        container.appendChild(card);
    });

    notesSection.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

// ৩. ডিকশনারি বক্স খোলা এবং বন্ধ করার ফাংশন
function toggleDictionary() {
    var dictSection = document.getElementById('dictionary-section');
    if (!dictSection) return;
    if (dictSection.style.display === 'block') {
        dictSection.style.display = 'none';
    } else {
        closeAllSections('dictionary-section');
        dictSection.style.display = 'block';
        loadBuiltDictionaryIndexes();
        var input = document.getElementById('arabic-input');
        if (input) input.focus();
    }
}

// কুরআন বক্স খোলা এবং বন্ধ করার ফাংশন
function toggleQuran() {
    var quranSection = document.getElementById('quran-section');
    if (!quranSection) return;
    if (quranSection.style.display === 'block') {
        quranSection.style.display = 'none';
    } else {
        closeAllSections('quran-section');
        quranSection.style.display = 'block';
    }
}

var typingTimer;
var activeSearchId = 0;
var translationCache = {};
var currentDictPosFilter = "all";

var BUILT_DICT = {
    loaded: false,
    loadingPromise: null,
    merged: {},
    arToBn: { exact: {}, plain: {} },
    bnToAr: { all: {}, verb: {}, noun: {} }
};

function loadBuiltDictionaryIndexes() {
    if (BUILT_DICT.loaded) return Promise.resolve(BUILT_DICT);
    if (BUILT_DICT.loadingPromise) return BUILT_DICT.loadingPromise;

    BUILT_DICT.loadingPromise = Promise.all([
        fetch('data/build/dictionary.merged.json').then(function(r) { return r.ok ? r.json() : {}; }),
        fetch('data/build/ar_to_bn.json').then(function(r) { return r.ok ? r.json() : { exact: {}, plain: {} }; }),
        fetch('data/build/bn_to_ar.json').then(function(r) { return r.ok ? r.json() : { all: {}, verb: {}, noun: {} }; })
    ]).then(function(res) {
        BUILT_DICT.merged = (res[0] && typeof res[0] === 'object') ? res[0] : {};
        BUILT_DICT.arToBn = (res[1] && typeof res[1] === 'object') ? res[1] : { exact: {}, plain: {} };
        BUILT_DICT.bnToAr = (res[2] && typeof res[2] === 'object') ? res[2] : { all: {}, verb: {}, noun: {} };
        BUILT_DICT.loaded = true;
        return BUILT_DICT;
    }).catch(function(err) {
        console.log("Built dictionary index load error:", err);
        return BUILT_DICT;
    }).finally(function() {
        BUILT_DICT.loadingPromise = null;
    });

    return BUILT_DICT.loadingPromise;
}

// ৪. টাইপ করার সাথে সাথে অটো কাজ করা এবং ক্লিয়ার বাটন দেখানোর ফাংশন
function autoSearchArabic() {
    clearTimeout(typingTimer);
    var inputField = document.getElementById('arabic-input');
    var clearBtn = document.getElementById('clear-btn');
    var resultDiv = document.getElementById('dict-result');
    if (!inputField || !resultDiv) return;

    var word = inputField.value.trim();

    if (clearBtn) {
        clearBtn.style.display = inputField.value.length > 0 ? "block" : "none";
    }

    if (!word) {
        activeSearchId++;
        currentDictPosFilter = "all";
        resultDiv.innerHTML = "";
        return;
    }

    resultDiv.innerHTML = "<span style='color:#666; font-size:16px;'>অর্থ খোঁজা হচ্ছে...</span>";

    typingTimer = setTimeout(function() {
        searchArabicWord();
    }, 350);
}

// ৫. ক্লিয়ার (X) বাটনে ক্লিক করলে বক্স ও ফলাফল মুছে ফেলার ফাংশন
function clearArabicInput() {
    clearTimeout(typingTimer);
    activeSearchId++;
    currentDictPosFilter = "all";

    var inputField = document.getElementById('arabic-input');
    var clearBtn = document.getElementById('clear-btn');
    var resultDiv = document.getElementById('dict-result');

    if (inputField) inputField.value = "";
    if (resultDiv) resultDiv.innerHTML = "";
    if (clearBtn) clearBtn.style.display = "none";
    if (inputField) inputField.focus();
}

// আরবী হরকত/তাশকীল ও অদৃশ্য চিহ্ন বাদ দিয়ে নরমালাইজ করার হেল্পার
function normalizeArabic(text) {
    return (text || "")
        .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u200B-\u200F\uFEFF]/g, "")
        .replace(/[كک]/g, "ك")
        .replace(/[يیى]/g, "ي")
        .replace(/[إأآاٱ]/g, "ا")
        .replace(/ة/g, "ه")
        .replace(/\s+/g, " ")
        .trim();
}

function normalizeBanglaSearchKey(text) {
    return String(text || "")
        .replace(/\(.*?\)/g, "")
        .replace(/[“”"'`.,!?()[\]{}:;/\\|+-]/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .toLowerCase();
}

function detectBanglaPosIntent(query) {
    var q = String(query || "").trim();
    if (/(করতে|লিখতে|পড়তে|পড়তে|যেতে|আসতে|খেতে|লিখেছে|লিখল|করল|করুন|লিখুন|পড়ুন|পড়ুন|দেখুন|শুনুন|াও|ো)$/.test(q)) {
        return "verb";
    }
    if (/(বই|কিতাব|পানি|দুধ|ঘর|মানুষ|জ্ঞান|কাজ|আমল|বস্তু|লাঠি|সমূহ)$/.test(q)) {
        return "noun";
    }
    return "all";
}

function getEntryPosType(entry) {
    if (!entry) return "other";
    if (entry.posType) return entry.posType;
    var raw = String(entry.pos || entry.posLabel || "").toLowerCase();
    if (raw.indexOf("verb") !== -1 || raw.indexOf("ক্রিয়া") !== -1 || raw.indexOf("ক্রিয়া") !== -1) {
        return "verb";
    }
    if (raw.indexOf("noun") !== -1 || raw.indexOf("বিশেষ্য") !== -1) {
        return "noun";
    }
    return "other";
}

function getBuiltArabicMatches(rawWord) {
    if (!BUILT_DICT.loaded) return [];
    var trimmed = String(rawWord || "").trim();
    var plain = normalizeArabic(trimmed);
    var ids = (BUILT_DICT.arToBn.exact && BUILT_DICT.arToBn.exact[trimmed]) ||
              (BUILT_DICT.arToBn.plain && BUILT_DICT.arToBn.plain[plain]) || [];

    return ids.map(function(id) { return BUILT_DICT.merged[id]; }).filter(Boolean);
}

function getBuiltBanglaMatches(rawWord) {
    if (!BUILT_DICT.loaded) return [];
    var key = normalizeBanglaSearchKey(rawWord);
    if (!key) return [];

    var intent = detectBanglaPosIntent(rawWord);
    var ids = [];

    if (intent === "verb" && BUILT_DICT.bnToAr.verb && BUILT_DICT.bnToAr.verb[key]) {
        ids = BUILT_DICT.bnToAr.verb[key];
    } else if (intent === "noun" && BUILT_DICT.bnToAr.noun && BUILT_DICT.bnToAr.noun[key]) {
        ids = BUILT_DICT.bnToAr.noun[key];
    } else if (BUILT_DICT.bnToAr.all && BUILT_DICT.bnToAr.all[key]) {
        ids = BUILT_DICT.bnToAr.all[key];
    }

    // exact key না মিললে partial match
    if (!ids.length && BUILT_DICT.bnToAr.all) {
        var partialIds = [];
        Object.keys(BUILT_DICT.bnToAr.all).forEach(function(k) {
            if (k.indexOf(key) !== -1) {
                (BUILT_DICT.bnToAr.all[k] || []).forEach(function(id) {
                    if (partialIds.indexOf(id) === -1) partialIds.push(id);
                });
            }
        });
        ids = partialIds;
    }

    return ids.map(function(id) { return BUILT_DICT.merged[id]; }).filter(Boolean);
}

// একাধিক অর্থকে আলাদা তালিকায় ভাগ করার হেল্পার
function splitMeanings(text) {
    if (!text) return [];
    return text
        .split(/[\/,|;]+/)
        .map(function(s) { return s.trim(); })
        .filter(Boolean);
}

// বাজে/অসম্পূর্ণ API অনুবাদ ফিল্টার করার হেল্পার
function isBadTranslation(enText, bnText, rawWord) {
    var e = (enText || "").trim();
    var b = (bnText || "").trim();
    var eLow = e.toLowerCase();
    var raw = (rawWord || "").trim();

    if (!e && !b) return true;

    var badEn = ["kita", "kitabun", "undefined", "null", "error", "nan"];
    var badBn = ["কিতা", "কিতাবুন", "undefined", "null", "error", "অফলাইন"];

    if (badEn.indexOf(eLow) !== -1 || badBn.indexOf(b) !== -1) return true;
    if (/^\?+$/.test(e) || /^\?+$/.test(b)) return true;

    if (raw && e === raw && (!b || b === raw)) return true;

    return false;
}

// ৬. নিজস্ব বিশেষ শব্দের তালিকা (বচন ও একাধিক অর্থসহ)
var customDictionary = {
    "كتاب": {
        arVowel: "كِتَابٌ",
        root: "ك - ت - ب",
        bnPrimary: "একটি বই",
        bnMeanings: ["একটি বই", "গ্রন্থ / কিতাব", "লিখিত বিধান বা দলিল"],
        en: "a book / scripture",
        pos: "বিশেষ্য (একবচন / মুযাক্কার)",
        dual: { ar: "كِتَابَانِ / كِتَابَيْنِ", bn: "দুটি বই" },
        plural: { ar: "كُتُبٌ", bn: "অনেকগুলো বই / কিতাবসমূহ" },
        example: { ar: "هَذَا كِتَابٌ مُفِيدٌ", bn: "এটি একটি উপকারী বই।" }
    },
    "كتابان": {
        arVowel: "كِتَابَانِ",
        root: "ك - ت - ب",
        bnPrimary: "দুটি বই",
        bnMeanings: ["দুটি বই (রফা অবস্থা)", "দুটি গ্রন্থ"],
        en: "two books",
        pos: "বিশেষ্য (দ্বিবচন / মুযাক্কার)",
        singular: { ar: "كِتَابٌ", bn: "একটি বই" },
        plural: { ar: "كُتُبٌ", bn: "অনেকগুলো বই" }
    },
    "كتب": {
        arVowel: "كُتُبٌ",
        root: "ك - ت - ب",
        bnPrimary: "অনেকগুলো বই",
        bnMeanings: ["অনেকগুলো বই", "কিতাবসমূহ / গ্রন্থাবলি"],
        en: "books",
        pos: "বিশেষ্য (বহুবচন)",
        singular: { ar: "كِتَابٌ", bn: "একটি বই" },
        dual: { ar: "كِتَابَانِ / كِتَابَيْنِ", bn: "দুটি বই" }
    },
    "تَلْقَفُ": {
        bnPrimary: "গিলে ফেলা / লুফে নেওয়া",
        bnMeanings: ["গিলে ফেলা", "লুফে নেওয়া"],
        en: "swallows / devours",
        pos: "ক্রিয়া (Verb)"
    },
    "عَصَاكَ": {
        bnPrimary: "তোমার একটি লাঠি",
        bnMeanings: ["তোমার লাঠি", "তোমার হাতের ছড়ি"],
        en: "your staff / stick",
        pos: "বিশেষ্য (Noun)"
    },
    "يَأْفِكُونَ": {
        bnPrimary: "তারা মিথ্যা রচনা করে",
        bnMeanings: ["তারা মিথ্যা রচনা করে", "ভেল্কিবাজি করে"],
        en: "they falsify / invent",
        pos: "ক্রিয়া (Verb)"
    },
    "مَا يَأْفِكُونَ": {
        bnPrimary: "তারা যা মিথ্যা রচনা করছে",
        bnMeanings: ["তারা যা মিথ্যা রচনা করছে"],
        en: "what they falsify",
        pos: "বাক্যাংশ (Phrase)"
    },
    "كَتَبَ": {
        arVowel: "كَتَبَ",
        root: "ك - ت - ب",
        bnPrimary: "সে লিখেছে / তিনি লিখেছেন",
        bnMeanings: ["সে লিখেছে / তিনি লিখেছেন (মাযী)", "লিপিবদ্ধ করেছেন"],
        en: "he wrote",
        pos: "ক্রিয়া (মাযী / একবচন / মুযাক্কার)",
        example: { ar: "كَتَبَ اللَّهُ", bn: "আল্লাহ নির্ধারণ/লিপিবদ্ধ করেছেন।" }
    },
    "يَكْتُبُ": {
        arVowel: "يَكْتُبُ",
        root: "ك - ت - ب",
        bnPrimary: "সে লেখে / লিখছে",
        bnMeanings: ["সে লেখে", "লিখছে (মুযারি)"],
        en: "he writes / is writing",
        pos: "ক্রিয়া (মুযারি / একবচন / মুযাক্কার)"
    }
};

function findCustomEntry(rawWord) {
    var trimmed = (rawWord || "").trim();
    if (!trimmed) return null;

    if (Object.prototype.hasOwnProperty.call(customDictionary, trimmed)) {
        return customDictionary[trimmed];
    }

    for (var k in customDictionary) {
        if (Object.prototype.hasOwnProperty.call(customDictionary, k) && customDictionary[k].arVowel === trimmed) {
            return customDictionary[k];
        }
    }

    var normTarget = normalizeArabic(trimmed);
    for (var key in customDictionary) {
        if (Object.prototype.hasOwnProperty.call(customDictionary, key) && normalizeArabic(key) === normTarget) {
            return customDictionary[key];
        }
    }
    return null;
}

function findBanglaCustomMatches(query) {
    var q = normalizeBanglaSearchKey(query);
    var matches = [];
    for (var key in customDictionary) {
        if (!Object.prototype.hasOwnProperty.call(customDictionary, key)) continue;
        var entry = customDictionary[key];
        var hay = normalizeBanglaSearchKey([entry.bnPrimary || ""].concat(entry.bnMeanings || []).join(" "));
        if (q && hay.indexOf(q) !== -1) {
            matches.push({ key: key, entry: entry });
        }
    }
    return matches;
}

function escapeHtmlAttr(str) {
    return String(str || "")
        .replace(/&/g, "&amp;")
        .replace(/"/g, "&quot;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
}

function renderPosFilterBar(activeFilter) {
    var tabs = [
        { key: "all", label: "সব" },
        { key: "verb", label: "ক্রিয়া" },
        { key: "noun", label: "বিশেষ্য" }
    ];
    return '<div style="margin-bottom:10px; display:flex; gap:6px; justify-content:center; flex-wrap:wrap;">' +
        tabs.map(function(t) {
            var isActive = activeFilter === t.key;
            return '<button type="button" class="dict-pos-filter-btn" data-pos="' + t.key + '" style="padding:4px 12px; border-radius:14px; border:1px solid #008080; cursor:pointer; font-size:13px; font-weight:600; background:' +
                (isActive ? '#008080' : '#f4f9f9') + '; color:' + (isActive ? '#ffffff' : '#006666') + ';">' + t.label + '</button>';
        }).join('') +
    '</div>';
}

function renderCustomDictCard(entry) {
    var meanings = (entry.bnMeanings && entry.bnMeanings.length) ? entry.bnMeanings : [entry.bnPrimary];
    var meaningsHtml = meanings.length > 1
        ? '<ul style="margin:6px 0 10px; padding-right:18px; text-align:right; list-style:decimal inside; font-size:16px; color:#2c3e50;">' +
          meanings.map(function(m) { return '<li>' + m + '</li>'; }).join('') + '</ul>'
        : '';

    var forms = [];
    if (entry.singular) forms.push('একবচন: <strong>' + entry.singular.ar + '</strong> (' + entry.singular.bn + ')');
    if (entry.dual) forms.push('দ্বিবচন: <strong>' + entry.dual.ar + '</strong> (' + entry.dual.bn + ')');
    if (entry.plural) forms.push('বহুবচন: <strong>' + entry.plural.ar + '</strong> (' + entry.plural.bn + ')');

    var posText = entry.pos || entry.posLabel || '';
    var html = '<div style="display:block; margin-bottom:6px;">প্রধান অর্থ: <span style="color:#d35400; font-size:26px; font-weight:bold;">' + entry.bnPrimary + '</span></div>';
    if (entry.arVowel || entry.root) {
        html += '<div style="font-size:14px; color:#666; margin-bottom:8px;">' +
            (entry.arVowel ? 'হরকতসহ: <strong style="font-size:18px; color:#2c3e50;">' + entry.arVowel + '</strong>' : '') +
            (entry.root ? ' &nbsp;|&nbsp; মূল (Root): <strong>' + entry.root + '</strong>' : '') +
        '</div>';
    }
    html += meaningsHtml;
    if (forms.length) {
        html += '<div style="background:#f8fcfb; border:1px solid #d5ece7; border-radius:8px; padding:10px 12px; margin:10px 0; font-size:14px; color:#1a252f; text-align:right;">' +
            forms.join(' &nbsp;•&nbsp; ') + '</div>';
    }
    if (entry.en) {
        html += '<div style="display:block; font-size:17px; color:#1e8449; margin-bottom:4px;">ইংরেজি অর্থ: <strong>' + entry.en + '</strong></div>';
    }
    if (posText) {
        html += '<div style="display:block; font-size:15px; color:#555555;">পদ প্রকরণ: <strong>' + posText + '</strong></div>';
    }
    if (entry.example) {
        html += '<div style="margin-top:10px; padding-top:8px; border-top:1px dashed #e0e0e0; font-size:15px; color:#2c3e50; text-align:right;">' +
            '<div dir="rtl" style="font-size:22px; font-weight:bold; font-family:\'Noto Naskh Arabic\', \'Amiri\', \'Traditional Arabic\', Tahoma, sans-serif;">' + entry.example.ar + '</div>' +
            '<div style="color:#008080; text-align:center;">' + entry.example.bn + '</div></div>';
    }
    return html;
}

// ইভেন্ট ডেলিগেশন দিয়ে সংশ্লিষ্ট শব্দের বাটন ও POS ফিল্টার হ্যান্ডল করা
document.addEventListener("click", function(e) {
    var posBtn = e.target.closest(".dict-pos-filter-btn");
    if (posBtn) {
        currentDictPosFilter = posBtn.getAttribute("data-pos") || "all";
        searchArabicWord();
        return;
    }

    var btn = e.target.closest(".dict-chip-btn");
    if (!btn) return;
    var word = btn.getAttribute("data-word");
    var inputField = document.getElementById('arabic-input');
    if (word && inputField) {
        inputField.value = word;
        currentDictPosFilter = "all";
        autoSearchArabic();
    }
});

// ৭. আরবী ও বাংলা থেকে নির্ভুল অর্থ বের করার মূল ফাংশন
async function searchArabicWord() {
    var requestId = ++activeSearchId;
    var inputField = document.getElementById('arabic-input');
    var resultDiv = document.getElementById('dict-result');
    if (!inputField || !resultDiv) return;

    var rawWord = inputField.value.trim();
    if (!rawWord) {
        resultDiv.innerHTML = "";
        return;
    }

    await loadBuiltDictionaryIndexes();
    if (requestId !== activeSearchId) return;

    var scriptUrl = "https://script.google.com/macros/s/AKfycbwE8Sp-n0ouvw_IE3m9nnyd_wE0--NLZvZYOmuQ21X7wOtx8nKsJKwhqTXodQEunV0O/exec";
    var isBangla = /[\u0980-\u09FF]/.test(rawWord);

    inputField.style.direction = isBangla ? "ltr" : "rtl";
    inputField.style.textAlign = isBangla ? "left" : "right";

    async function fetchWithTimeout(url, timeoutMs) {
        var controller = typeof AbortController !== "undefined" ? new AbortController() : null;
        var timer = null;
        if (controller) {
            timer = setTimeout(function() { controller.abort(); }, timeoutMs || 8000);
        }
        try {
            var res = await fetch(url, controller ? { signal: controller.signal } : {});
            if (!res.ok) return null;
            return await res.json();
        } catch (e) {
            return null;
        } finally {
            if (timer) clearTimeout(timer);
        }
    }

    async function getGoogleTranslation(sl, tl, text) {
        var cacheKey = sl + "|" + tl + "|" + text;
        if (Object.prototype.hasOwnProperty.call(translationCache, cacheKey)) {
            return translationCache[cacheKey];
        }

        var url = scriptUrl + "?sl=" + encodeURIComponent(sl) +
            "&tl=" + encodeURIComponent(tl) +
            "&q=" + encodeURIComponent(text);

        var data = await fetchWithTimeout(url, 8000);
        if (!data || data.offline || data.error) return "";

        var out = data.translated || data.result || data.text || (data.data && data.data.translated) || "";
        out = (typeof out === "string") ? out.trim() : "";

        if (out) {
            translationCache[cacheKey] = out;
        }
        return out;
    }

    // ১. বাংলা থেকে আরবী ও ইংরেজি অর্থ (লোকাল রিভার্স ইনডেক্সকে অগ্রাধিকার)
    if (isBangla) {
        var builtBnMatches = getBuiltBanglaMatches(rawWord);
        var filteredBnMatches = builtBnMatches.filter(function(item) {
            if (currentDictPosFilter === "all") return true;
            return getEntryPosType(item) === currentDictPosFilter;
        });

        var bnCustomMatches = findBanglaCustomMatches(rawWord);

        if (filteredBnMatches.length) {
            var localHtml = renderPosFilterBar(currentDictPosFilter);
            localHtml += filteredBnMatches.map(function(entry) {
                return '<div style="border:1px solid #d9e8e5; border-radius:10px; padding:12px; margin-bottom:10px; background:#fff;">' +
                    '<div dir="rtl" style="font-size:26px; font-weight:bold; color:#006666; text-align:right; margin-bottom:4px;">' + (entry.arVowel || entry.arPlain) + '</div>' +
                    renderCustomDictCard(entry) +
                '</div>';
            }).join('');
            resultDiv.innerHTML = localHtml;
            return;
        }

        resultDiv.innerHTML = "<span style='color:#666; font-size:16px;'>আরবী অর্থ খোঁজা হচ্ছে...</span>";

        var pairBn = await Promise.all([
            getGoogleTranslation("bn", "ar", rawWord),
            getGoogleTranslation("bn", "en", rawWord)
        ]);
        if (requestId !== activeSearchId) return;

        var arText = pairBn[0];
        var enText = pairBn[1];

        if (arText || bnCustomMatches.length || builtBnMatches.length) {
            var html = renderPosFilterBar(currentDictPosFilter);
            if (arText) {
                html += '<div style="display: block; margin-bottom: 8px;">আরবী অর্থ (API): <span style="color:#d35400; font-size:28px; font-weight:bold;">' + arText + '</span></div>';
            }
            if (enText) {
                html += '<div style="display: block; font-size:17px; color:#1e8449; margin-bottom:8px;">ইংরেজি অর্থ: <strong>' + enText + '</strong></div>';
            }
            if (bnCustomMatches.length) {
                html += '<div style="margin-top:10px; font-size:14px; color:#2c3e50;">সংশ্লিষ্ট শব্দ (বচনসহ): ' +
                    bnCustomMatches.map(function(m) {
                        return '<button type="button" class="dict-chip-btn" data-word="' + escapeHtmlAttr(m.key) + '" style="margin:3px; padding:4px 10px; border-radius:16px; border:1px solid #008080; background:#f0f7f7; color:#006666; cursor:pointer; font-weight:600;">' +
                            m.key + ' — ' + m.entry.bnPrimary + '</button>';
                    }).join('') + '</div>';
            }
            resultDiv.innerHTML = html;
        } else {
            resultDiv.innerHTML = renderPosFilterBar(currentDictPosFilter) +
                "<span style='color:red; font-size:16px;'>অর্থ খুঁজে পাওয়া যায়নি, আবার চেষ্টা করুন।</span>";
        }
        return;
    }

    // ২. আরবী থেকে বাংলা ও ইংরেজি অর্থ (লোকাল ইনডেক্স -> কাস্টম ডিকশনারি -> API)
    var builtArMatches = getBuiltArabicMatches(rawWord).filter(function(item) {
        if (currentDictPosFilter === "all") return true;
        return getEntryPosType(item) === currentDictPosFilter;
    });

    if (builtArMatches.length) {
        var arLocalHtml = renderPosFilterBar(currentDictPosFilter);
        arLocalHtml += builtArMatches.map(function(entry) {
            return '<div style="border:1px solid #d9e8e5; border-radius:10px; padding:12px; margin-bottom:10px; background:#fff;">' +
                renderCustomDictCard(entry) +
            '</div>';
        }).join('');
        resultDiv.innerHTML = arLocalHtml;
        return;
    }

    var customEntry = findCustomEntry(rawWord);
    if (customEntry && (currentDictPosFilter === "all" || getEntryPosType(customEntry) === currentDictPosFilter)) {
        resultDiv.innerHTML = renderPosFilterBar(currentDictPosFilter) + renderCustomDictCard(customEntry);
        return;
    }

    resultDiv.innerHTML = "<span style='color:#666; font-size:16px;'>সঠিক অর্থ খোঁজা হচ্ছে...</span>";

    var pairAr = await Promise.all([
        getGoogleTranslation("ar", "en", rawWord),
        getGoogleTranslation("ar", "bn", rawWord)
    ]);
    if (requestId !== activeSearchId) return;

    var directEn = pairAr[0];
    var directBn = pairAr[1];

    if (!directBn && directEn && !isBadTranslation(directEn, "", rawWord)) {
        directBn = await getGoogleTranslation("en", "bn", directEn);
        if (requestId !== activeSearchId) return;
    }

    var hasTanweenOrAl = /[\u064B\u064C\u064D]/.test(rawWord) || rawWord.indexOf("\u0627\u0644") === 0;
    var endsWithSukun = rawWord.slice(-1) === "\u0652";
    var firstChar = rawWord.charAt(0);
    var isAmrAlif = /^[\u0627\u0623\u0625\u0671]/.test(rawWord);

    var posTag = "";
    var enFromAr = directEn;
    var bnFromAr = directBn;

    var looksLikeVerb = rawWord.indexOf(" ") === -1 && !hasTanweenOrAl && (
        (endsWithSukun && (isAmrAlif || firstChar === "\u062A")) ||
        firstChar === "\u0623" ||
        firstChar === "\u0646"
    );

    if (looksLikeVerb) {
        var pronounPrefix = firstChar === "\u0646" ? "we" : (firstChar === "\u0623" ? "i" : "you");
        var arPronoun = firstChar === "\u0646" ? "نحن " : (firstChar === "\u0623" ? "أنا " : "أنت ");
        var verbEn = await getGoogleTranslation("ar", "en", arPronoun + rawWord);
        if (requestId !== activeSearchId) return;

        var regexPronoun = new RegExp("^" + pronounPrefix + "\\s+", "i");
        if (verbEn && regexPronoun.test(verbEn)) {
            posTag = endsWithSukun && (isAmrAlif || firstChar === "\u062A") ? "আদেশসূচক ক্রিয়া (Amr)" : "ক্রিয়া (Verb)";
            enFromAr = verbEn.replace(regexPronoun, "").trim();
            var bnSentence = await getGoogleTranslation("en", "bn", verbEn);
            if (requestId !== activeSearchId) return;
            bnFromAr = bnSentence.replace(/^(সে|তিনি|আমি|আমরা|তুমি|আপনি|তারা)\s+/g, "").trim();
        }
    } else if (hasTanweenOrAl) {
        posTag = "বিশেষ্য (Noun)";
    }

    if (isBadTranslation(enFromAr, bnFromAr, rawWord)) {
        resultDiv.innerHTML = renderPosFilterBar(currentDictPosFilter) +
            '<div style="color:#d35400; font-size:17px; font-weight:bold; margin-bottom:6px;">এই শব্দের নির্ভুল অর্থ API থেকে পাওয়া যায়নি</div>' +
            '<div style="font-size:14px; color:#555;">হরকতসহ বা পূর্ণ শব্দ লিখে চেষ্টা করুন, অথবা লোকাল ডিকশনারিতে যুক্ত করুন।</div>';
        return;
    }

    var parts = splitMeanings(bnFromAr);
    var primaryBn = (parts[0] || bnFromAr || enFromAr).trim();
    var lowerEn = (enFromAr || "").toLowerCase().trim();
    var isInfinitiveEn = /^to\s+[a-z]+/.test(lowerEn);
    var isPluralEn = /\b(books|men|women|children|students|teachers|houses|trees|days|words)\b/i.test(lowerEn) ||
        (enFromAr.indexOf(" ") === -1 && lowerEn.length > 2 && lowerEn.slice(-1) === "s" && lowerEn.slice(-2) !== "ss");
    var isUncountableEn = /^(milk|water|honey|oil|rice|flour|sugar|salt|blood|air|fire|rain|snow|gold|silver|sand|bread|meat|tea|coffee)$/i.test(lowerEn);
    var isVerbLikeBn = /(তে|করতে|হতে|যেতে|আসতে|লিখতে|পড়তে|পড়তে|করুন|লিখুন|পড়ুন|পড়ুন|দেখুন|শুনুন|াও|ো)$/.test(primaryBn);

    if (!posTag) {
        if (isInfinitiveEn || isVerbLikeBn) {
            posTag = "ক্রিয়া (Verb)";
        } else {
            posTag = "বিশেষ্য (Noun)";
        }
    }

    var detectedPosType = getEntryPosType({ pos: posTag });
    if (currentDictPosFilter !== "all" && detectedPosType !== currentDictPosFilter) {
        resultDiv.innerHTML = renderPosFilterBar(currentDictPosFilter) +
            '<div style="color:#666; font-size:15px;">এই পদ প্রকরণ (' + currentDictPosFilter + ') অনুযায়ী কোনো ফল পাওয়া যায়নি।</div>';
        return;
    }

    if (detectedPosType === "noun" && !isPluralEn && !isUncountableEn && primaryBn && !/^(একটি |এক )/.test(primaryBn)) {
        primaryBn = "একটি " + primaryBn;
    } else if (detectedPosType === "verb") {
        primaryBn = primaryBn.replace(/^এক(টি)?\s+/, "");
    }

    var arHtml = renderPosFilterBar(currentDictPosFilter);
    arHtml += '<div style="display: block; margin-bottom: 8px;">প্রধান অর্থ: <span style="color:#d35400; font-size:26px; font-weight:bold;">' + primaryBn + '</span></div>';
    if (parts.length > 1) {
        arHtml += '<ul style="margin:6px 0 10px; padding-right:18px; text-align:right; list-style:decimal inside; font-size:16px; color:#2c3e50;">' +
            parts.map(function(p) { return '<li>' + p + '</li>'; }).join('') + '</ul>';
    }
    if (enFromAr) {
        arHtml += '<div style="display: block; font-size:17px; color:#1e8449; margin-bottom: 5px;">ইংরেজি অর্থ: <strong>' + enFromAr + '</strong></div>';
    }
    if (posTag) {
        arHtml += '<div style="display: block; font-size:15px; color:#555555;">পদ প্রকরণ: <strong>' + posTag + '</strong></div>';
    }
    arHtml += '<div style="margin-top:8px; font-size:13px; color:#666;">API থেকে প্রাপ্ত প্রাথমিক অর্থ (যাচাইকৃত নয় — বচন ও রুট লোকাল তালিকায় যুক্ত করলে নির্ভুল দেখাবে)।</div>';
    resultDiv.innerHTML = arHtml;
}

// Contact সেকশন খোলা এবং বন্ধ করার ফাংশন
function toggleContact() {
    var contactSection = document.getElementById('contact-section');
    if (!contactSection) return;
    if (contactSection.style.display === 'block') {
        contactSection.style.display = 'none';
    } else {
        closeAllSections('contact-section');
        contactSection.style.display = 'block';
        contactSection.scrollIntoView({ behavior: 'smooth' });
    }
}

// ইমেইলে ক্লিক করলে ঠিকানা কপি করার ফাংশন
function copyEmail(event) {
    var email = "quranerpakhi@protonmail.com";
    if (!navigator.clipboard) return;
    navigator.clipboard.writeText(email).then(function() {
        var btn = document.getElementById('email-copy-btn');
        if (!btn) return;
        var originalText = btn.innerText;
        btn.innerText = "✓ ইমেইল কপি হয়েছে!";
        btn.style.backgroundColor = "#27ae60";
        btn.style.color = "#ffffff";
        setTimeout(function() {
            btn.innerText = originalText;
            btn.style.backgroundColor = "";
            btn.style.color = "";
        }, 2500);
    }).catch(function() {});
}

// প্রশ্ন ও উত্তর সেকশন খোলা এবং গুগল শিট থেকে উত্তরসহ প্রশ্ন লোড করা
function toggleQA() {
    var qaSection = document.getElementById('qa-section');
    if (!qaSection) return;
    if (qaSection.style.display === 'block') {
        qaSection.style.display = 'none';
    } else {
        closeAllSections('qa-section');
        qaSection.style.display = 'block';
        loadQAFromSheet();
    }
}

async function loadQAFromSheet() {
    var container = document.getElementById('qa-list-container');
    if (!container) return;

    var sheetPath = "/spreadsheets/d/e/2PACX-1vQ39VRDr-0qn2eLHOBvr2iG1jLcsE--KIgXyWiQCptoB-6_n7uls1oYPrZkyVfbwVlrUzOb1u23tl2n/pub";
    var sheetUrl = new URL(sheetPath, "https://" + "docs." + "google." + "com");
    sheetUrl.searchParams.set("gid", "652661096");
    sheetUrl.searchParams.set("single", "true");
    sheetUrl.searchParams.set("output", "csv");

    try {
        var response = await fetch(sheetUrl.toString());
        if (!response.ok) throw new Error("HTTP " + response.status);
        var csvText = await response.text();

        var rows = parseCsv(csvText).slice(1);
        var htmlContent = "";
        var count = 0;

        rows.reverse().forEach(function(cols) {
            var studentName = cols[1] || "শিক্ষার্থী";
            var question = cols[2] || "";
            var answer = cols[3] || "";

            if (question && answer) {
                count++;
                htmlContent += '<div class="qa-card">' +
                    '<div class="qa-question">প্রশ্ন: ' + escapeHtmlMultiline(question) + '</div>' +
                    '<div class="qa-meta">প্রশ্নকারী: ' + escapeHtml(studentName) + '</div>' +
                    '<div class="qa-answer"><strong>উত্তর:</strong> ' + escapeHtmlMultiline(answer) + '</div>' +
                '</div>';
            }
        });

        if (count > 0) {
            container.innerHTML = htmlContent;
        } else {
            container.innerHTML = "<p style='text-align:center; color:#666;'>এখনো কোনো প্রশ্নোত্তর প্রকাশিত হয়নি। প্রথম প্রশ্নটি আপনি করুন!</p>";
        }
    } catch (error) {
        container.innerHTML = "<p style='text-align:center; color:red;'>প্রশ্নোত্তর লোড করতে সমস্যা হচ্ছে।</p>";
    }
}

// About Us সেকশন খোলা এবং বন্ধ করার ফাংশন
function toggleAbout() {
    var aboutSection = document.getElementById('about-section');
    if (!aboutSection) return;
    if (aboutSection.style.display === 'block') {
        aboutSection.style.display = 'none';
    } else {
        closeAllSections('about-section');
        aboutSection.style.display = 'block';
        aboutSection.scrollIntoView({ behavior: 'smooth' });
    }
}

// Donate বাটনে ক্লিক করলে খুলবে, আবার ক্লিক করলে বন্ধ হবে
function openDonateModal() {
    var modal = document.getElementById('donate-modal');
    if (!modal) return;
    if (modal.style.display === 'block') {
        modal.style.display = 'none';
    } else {
        closeAllSections('donate-modal');
        modal.style.display = 'block';
        modal.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
}

function closeDonateModal() {
    var modal = document.getElementById('donate-modal');
    if (modal) modal.style.display = 'none';
}

// Payment Method ট্যাব পরিবর্তন করার ফাংশন
function switchPaymentTab(method) {
    var bkashTab = document.getElementById('tab-bkash');
    var bankTab = document.getElementById('tab-bank');
    var bkashCheck = document.getElementById('check-bkash');
    var bankCheck = document.getElementById('check-bank');
    var bkashContent = document.getElementById('content-bkash');
    var bankContent = document.getElementById('content-bank');
    if (!bkashTab || !bankTab || !bkashCheck || !bankCheck || !bkashContent || !bankContent) return;

    if (method === 'bkash') {
        bkashTab.classList.add('active');
        bankTab.classList.remove('active');
        bkashCheck.style.display = 'flex';
        bankCheck.style.display = 'none';
        bkashContent.style.display = 'block';
        bankContent.style.display = 'none';
    } else {
        bankTab.classList.add('active');
        bkashTab.classList.remove('active');
        bankCheck.style.display = 'flex';
        bkashCheck.style.display = 'none';
        bankContent.style.display = 'block';
        bkashContent.style.display = 'none';
    }
}

// নম্বর বা অ্যাকাউন্ট কপি করার ফাংশন
function copyText(elementId, btnElement) {
    var el = document.getElementById(elementId);
    if (!el || !navigator.clipboard) return;
    var textToCopy = el.innerText.trim();
    navigator.clipboard.writeText(textToCopy).then(function() {
        if (!btnElement) return;
        var originalText = btnElement.innerText;
        btnElement.innerText = "✓ কপি হয়েছে";
        btnElement.style.backgroundColor = "#27ae60";
        btnElement.style.color = "#ffffff";
        setTimeout(function() {
            btnElement.innerText = originalText;
            btnElement.style.backgroundColor = "";
            btnElement.style.color = "";
        }, 2000);
    }).catch(function() {});
}

// নামাজের সময়সূচি সেকশন খোলা ও বন্ধ করার ফাংশন
function togglePrayerTimes() {
    var prayerSection = document.getElementById('prayer-section');
    if (!prayerSection) return;
    if (prayerSection.style.display === 'block') {
        prayerSection.style.display = 'none';
    } else {
        closeAllSections('prayer-section');
        prayerSection.style.display = 'block';
        var citySelect = document.getElementById('city-select');
        var selectedCity = citySelect ? citySelect.value : 'Dhaka';
        loadPrayerTimes(selectedCity);
        prayerSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
}

// ২৪ ঘণ্টার সময়কে ১২ ঘণ্টার (AM/PM) ফরম্যাটে রূপান্তর
function formatTime12Hour(time24) {
    if (!time24) return "";
    var cleanTime = time24.split(" ").shift();
    var parts = cleanTime.split(":");
    var hours = parseInt(parts.shift(), 10);
    var minutes = parts.shift();
    var ampm = hours >= 12 ? "PM" : "AM";
    hours = hours % 12 || 12;
    return hours + ":" + minutes + " " + ampm;
}
function getBanglaCalendarDate(dateObj) {
    var d = dateObj || new Date();
    // Asia/Dhaka অনুযায়ী দিন, মাস, বছর নেওয়া
    var parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Dhaka",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    }).formatToParts(d);

    var y = 2026, m = 12, day = 18;
    parts.forEach(function(p) {
        if (p.type === "year") y = parseInt(p.value, 10);
        if (p.type === "month") m = parseInt(p.value, 10);
        if (p.type === "day") day = parseInt(p.value, 10);
    });

    // সংশোধিত বঙ্গাব্দ (বাংলাদেশ) হিসাব
    var bnMonths = [
        "বৈশাখ", "জ্যৈষ্ঠ", "আষাঢ়", "শ্রাবণ", "ভাদ্র", "আশ্বিন",
        "কার্তিক", "অগ্রহায়ণ", "পৌষ", "মাঘ", "ফাল্গুন", "চৈত্র"
    ];
    // ২০১৯ সালের সংশোধন: প্রথম ৬ মাস ৩১ দিন, ফাল্গুন ২৯ দিন, বাকিগুলো ৩০ দিন
    var monthDays = [31, 31, 31, 31, 31, 31, 30, 30, 30, 30, 29, 30];

    var startYear = (m > 4 || (m === 4 && day >= 14)) ? y : y - 1;

    // ফাল্গুন পড়ে পরের ইংরেজি বছরে, তাই সেই বছরটি লিপ ইয়ার কিনা দেখা হয়
    var falgunYear = startYear + 1;
    var isLeap = (falgunYear % 4 === 0 && falgunYear % 100 !== 0) || (falgunYear % 400 === 0);
    if (isLeap) monthDays[10] = 30; // লিপ ইয়ারে ফাল্গুন ৩০ দিন
    var startDate = new Date(Date.UTC(startYear, 3, 14)); // ১৪ এপ্রিল
    var currentDate = new Date(Date.UTC(y, m - 1, day));
    var diffDays = Math.floor((currentDate - startDate) / 86400000);

    var bnMonthIdx = 0;
    while (bnMonthIdx < 11 && diffDays >= monthDays[bnMonthIdx]) {
        diffDays -= monthDays[bnMonthIdx];
        bnMonthIdx++;
    }

    var bnDay = diffDays + 1;
    var bnYear = startYear - 593;

    var toBnDigits = function(num) {
        return String(num).replace(/\d/g, function(ch) { return "০১২৩৪৫৬৭৮৯"[ch]; });
    };

    return toBnDigits(bnDay) + " " + bnMonths[bnMonthIdx] + " " + toBnDigits(bnYear) + " বঙ্গাব্দ";
}
// Aladhan API থেকে লাইভ নামাজ, সূর্যোদয়, সেহরি ও ইফতারের সময় আনা
async function loadPrayerTimes(city) {
    var container = document.getElementById('prayer-cards-container');
    var specialBar = document.getElementById('sehri-iftar-bar');
    var dateDisplay = document.getElementById('prayer-date-display');

    if (!container) return;
    container.innerHTML = "<p style='text-align:center; color:#16a085; grid-column: 1 / -1;'>সময়সূচি আপডেট হচ্ছে...</p>";

    try {
        var apiUrl = new URL("/v1/timingsByCity", "https://" + "api." + "aladhan." + "com");
        apiUrl.searchParams.set("city", city);
        apiUrl.searchParams.set("country", "Bangladesh");
        apiUrl.searchParams.set("method", "1");
        var response = await fetch(apiUrl.toString());

        var result = await response.json();

        if (result && result.data) {
            var timings = result.data.timings;
            var dateInfo = result.data.date;

            if (dateDisplay) {
            var bnDateText = getBanglaCalendarDate(new Date());
            dateDisplay.innerText =
        "📅 " + dateInfo.readable +
        " | 🇧🇩 " + bnDateText +
        " | 🌙 " + dateInfo.hijri.day + " " + dateInfo.hijri.month.en + ", " + dateInfo.hijri.year + " হিজরি";
}

            if (specialBar) {
                specialBar.innerHTML =
                    '<div class="special-time-card"><span>🌙 সেহরির শেষ সময়</span><strong>' + formatTime12Hour(timings.Imsak) + '</strong></div>' +
                    '<div class="special-time-card"><span>🌅 সূর্যোদয় (Sunrise)</span><strong>' + formatTime12Hour(timings.Sunrise) + '</strong></div>' +
                    '<div class="special-time-card"><span>🌇 ইফতারের সময়</span><strong>' + formatTime12Hour(timings.Maghrib) + '</strong></div>';
            }

            var prayers = [
                { name: "ফজর (Fajr)", time: timings.Fajr, icon: "🌌" },
                { name: "যোহর (Dhuhr)", time: timings.Dhuhr, icon: "☀️" },
                { name: "আসর (Asr)", time: timings.Asr, icon: "🌤️" },
                { name: "মাগরিব (Maghrib)", time: timings.Maghrib, icon: "🌇" },
                { name: "ইশা (Isha)", time: timings.Isha, icon: "🌃" }
            ];

            var cardsHtml = "";
            prayers.forEach(function(p) {
                cardsHtml += '<div class="prayer-card">' +
                    '<div class="prayer-icon">' + p.icon + '</div>' +
                    '<div class="prayer-name">' + p.name + '</div>' +
                    '<div class="prayer-time">' + formatTime12Hour(p.time) + '</div>' +
                '</div>';
            });

            container.innerHTML = cardsHtml;
        }
    } catch (error) {
        container.innerHTML = "<p style='text-align:center; color:red; grid-column: 1 / -1;'>এরর: " + error.message + "</p>";
    }
}

// স্টপওয়াচ ও টাইমার ভেরিয়েবলসমূহ
var swMode = 'stopwatch';
var swRunning = false;
var swInterval = null;
var swElapsedMs = 0;
var timerRemainingMs = 0;
var swLastTick = 0;
var lapCounter = 0;

function toggleStopwatch() {
    var swSection = document.getElementById('stopwatch-section');
    if (!swSection) return;

    if (swSection.style.display === 'block') {
        swSection.style.display = 'none';
    } else {
        if (typeof closeAllSections === 'function') {
            closeAllSections('stopwatch-section');
        }
        swSection.style.display = 'block';
        swSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
}

function switchSwMode(mode) {
    resetSw();
    swMode = mode;

    var tabSw = document.getElementById('sw-tab-stopwatch');
    var tabTm = document.getElementById('sw-tab-timer');
    var timerSetup = document.getElementById('timer-setup-area');
    var lapBtn = document.getElementById('sw-lap-btn');

    if (mode === 'stopwatch') {
        if (tabSw) tabSw.classList.add('active');
        if (tabTm) tabTm.classList.remove('active');
        if (timerSetup) timerSetup.style.display = 'none';
        if (lapBtn) lapBtn.style.display = 'inline-block';
    } else {
        if (tabTm) tabTm.classList.add('active');
        if (tabSw) tabSw.classList.remove('active');
        if (timerSetup) timerSetup.style.display = 'flex';
        if (lapBtn) lapBtn.style.display = 'none';
    }
}

function updateSwDisplay(totalMs) {
    if (totalMs < 0) totalMs = 0;
    var totalSeconds = Math.floor(totalMs / 1000);
    var minutes = Math.floor(totalSeconds / 60);
    var seconds = totalSeconds % 60;
    var centiseconds = Math.floor((totalMs % 1000) / 10);

    var minEl = document.getElementById('sw-min');
    var secEl = document.getElementById('sw-sec');
    var msEl = document.getElementById('sw-ms');

    if (minEl) minEl.innerText = minutes < 10 ? "0" + minutes : minutes;
    if (secEl) secEl.innerText = seconds < 10 ? "0" + seconds : seconds;
    if (msEl) msEl.innerText = "." + (centiseconds < 10 ? "0" + centiseconds : centiseconds);
}

function setTimerDuration() {
    var minInput = document.getElementById('timer-min-input');
    var secInput = document.getElementById('timer-sec-input');
    var minVal = parseInt(minInput ? minInput.value : 0, 10) || 0;
    var secVal = parseInt(secInput ? secInput.value : 0, 10) || 0;
    timerRemainingMs = (minVal * 60 + secVal) * 1000;
    updateSwDisplay(timerRemainingMs);
}

function startPauseSw() {
    var startBtn = document.getElementById('sw-start-btn');

    if (!swRunning) {
        if (swMode === 'timer' && timerRemainingMs <= 0) {
            setTimerDuration();
            if (timerRemainingMs <= 0) {
                alert("দয়া করে মিনিট বা সেকেন্ড সেট করুন!");
                return;
            }
        }
        swRunning = true;
        if (startBtn) startBtn.innerText = "Pause";
        swLastTick = Date.now();

        swInterval = setInterval(function() {
            var now = Date.now();
            var delta = now - swLastTick;
            swLastTick = now;

            if (swMode === 'stopwatch') {
                swElapsedMs += delta;
                updateSwDisplay(swElapsedMs);
            } else {
                timerRemainingMs -= delta;
                if (timerRemainingMs <= 0) {
                    timerRemainingMs = 0;
                    updateSwDisplay(0);
                    clearInterval(swInterval);
                    swRunning = false;
                    if (startBtn) startBtn.innerText = "Start";
                    playAlarmBeep();
                } else {
                    updateSwDisplay(timerRemainingMs);
                }
            }
        }, 30);
    } else {
        swRunning = false;
        clearInterval(swInterval);
        if (startBtn) startBtn.innerText = "Continue";
    }
}

function resetSw() {
    swRunning = false;
    clearInterval(swInterval);
    swElapsedMs = 0;
    timerRemainingMs = 0;
    lapCounter = 0;
    updateSwDisplay(0);
    var startBtn = document.getElementById('sw-start-btn');
    var lapsList = document.getElementById('sw-laps-list');
    if (startBtn) startBtn.innerText = "Start";
    if (lapsList) lapsList.innerHTML = "";
}

function recordLap() {
    if (swMode !== 'stopwatch' || swElapsedMs === 0) return;
    lapCounter++;
    var min = document.getElementById('sw-min').innerText;
    var sec = document.getElementById('sw-sec').innerText;
    var ms = document.getElementById('sw-ms').innerText;

    var lapList = document.getElementById('sw-laps-list');
    if (!lapList) return;
    var row = document.createElement('div');
    row.className = 'sw-lap-row';
    row.innerHTML = '<span>Lap ' + lapCounter + '</span><strong>' + min + ':' + sec + ms + '</strong>';
    lapList.insertBefore(row, lapList.firstChild);
}

// টাইমার শেষ হলে অ্যালার্ম বিপ সাউন্ড বাজানোর ফাংশন
function playAlarmBeep() {
    try {
        var AudioCtx = window.AudioContext || window.webkitAudioContext;
        var ctx = new AudioCtx();
        var count = 0;
        var beepTimer = setInterval(function() {
            var osc = ctx.createOscillator();
            var gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(880, ctx.currentTime);
            gain.gain.setValueAtTime(0.3, ctx.currentTime);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start();
            osc.stop(ctx.currentTime + 0.25);

            count++;
            if (count >= 5) clearInterval(beepTimer);
        }, 400);
    } catch (e) {
        alert("⏰ সময় শেষ হয়েছে!");
    }
}
// ===== অ্যান্ড্রয়েড/ব্রাউজারের Back বাটনে খোলা সেকশন বন্ধ করা =====
var KP_SECTION_IDS = [
    'donate-modal', 'notes', 'dictionary-section', 'quran-section', 'qa-section',
    'about-section', 'contact-section', 'prayer-section', 'stopwatch-section',
    'sarf-section', 'qibla-section', 'quiz-section', 'sudoku-section'
];
var kpPrevOpenId = null;

function kpGetOpenSectionId() {
    for (var i = 0; i < KP_SECTION_IDS.length; i++) {
        var el = document.getElementById(KP_SECTION_IDS[i]);
        if (el && el.style.display === 'block') return KP_SECTION_IDS[i];
    }
    return null;
}

function kpQuizInProgress() {
    return typeof quizIsSubmitted !== 'undefined' && !quizIsSubmitted &&
        typeof activeQuizQuestions !== 'undefined' && activeQuizQuestions.length > 0 &&
        typeof quizSecondsLeft !== 'undefined' && quizSecondsLeft > 0;
}

// সেকশন খোলা/বন্ধ হলে ব্রাউজারের history-র সাথে মিলিয়ে নেয়
function kpSyncSectionHistory() {
    var openId = kpGetOpenSectionId();
    var inSection = !!(history.state && history.state.kpSection);

    if (openId && !inSection) {
        history.pushState({ kpSection: true }, "");
    } else if (!openId && inSection) {
        history.back();
    }

    if (openId && openId !== kpPrevOpenId) {
        var el = document.getElementById(openId);
        if (el && el.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    kpPrevOpenId = openId;
}

document.addEventListener("DOMContentLoaded", function() {
    // পেজ রিলোডের পর পুরনো history চিহ্ন থাকলে মুছে ফেলি
    if (history.state && history.state.kpSection && !kpGetOpenSectionId()) {
        history.replaceState(null, "");
    }

    // মেনু ও হোম বাটনের #লিংক URL বদলাবে না, এতে history এলোমেলো হয় না
    document.addEventListener("click", function(e) {
        var a = e.target.closest ? e.target.closest('a[href^="#"]') : null;
        if (a && (a.classList.contains('opt-btn') || a.classList.contains('nav-link'))) {
            e.preventDefault();
        }
    });

    if (typeof MutationObserver !== "undefined") {
        var observer = new MutationObserver(kpSyncSectionHistory);
        KP_SECTION_IDS.forEach(function(id) {
            var el = document.getElementById(id);
            if (el) observer.observe(el, { attributes: true, attributeFilter: ['style'] });
        });
    }
});

// Back চাপলে খোলা সেকশন বন্ধ হবে
window.addEventListener("popstate", function() {
    var openId = kpGetOpenSectionId();
    if (!openId) return;

    if (openId === 'quiz-section' && kpQuizInProgress()) {
        var leave = confirm("কুইজ চলছে। এখন বের হলে আপনার উত্তর হারিয়ে যাবে। বের হতে চান?");
        if (!leave) {
            history.pushState({ kpSection: true }, "");
            return;
        }
        if (typeof quizTimerInterval !== 'undefined') clearInterval(quizTimerInterval);
        quizIsSubmitted = true;
    }

    if (openId === 'sudoku-section' && typeof saveSudokuState === 'function') {
        saveSudokuState();
    }

    closeAllSections();
    window.scrollTo({ top: 0, behavior: 'smooth' });
});
