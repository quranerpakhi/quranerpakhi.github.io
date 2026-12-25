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

    loadDictionary();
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
        loadDictionary();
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

// ===== অভিধান (data/dictionary.json থেকে) =====
var typingTimer;
var activeSearchId = 0;
var translationCache = {};
var currentDictPosFilter = "all";
var DICT = null;
var dictLoading = null;

function loadDictionary() {
    if (DICT) return Promise.resolve(DICT);
    if (dictLoading) return dictLoading;

    dictLoading = fetch('data/dictionary.json')
        .then(function(r) {
            if (!r.ok) throw new Error("HTTP " + r.status);
            return r.json();
        })
        .then(function(list) {
            if (!Array.isArray(list)) throw new Error("dictionary.json ঠিক নেই");
            DICT = list;
            // আগে ফোনে রাখা শিটের শব্দ যোগ করি, তারপর শিট থেকে নতুনটা আনি
            var saved = readSavedSheet();
            if (saved) DICT = mergeSheetWords(list, saved);
            loadSheetWords(list);
            return DICT;
        })
        .catch(function(err) {
            console.log("Dictionary load error:", err);
            dictLoading = null;
            return [];
        });

    return dictLoading;
}

// ===== Google Sheet থেকে শব্দ যোগ ও সংশোধন =====
var SHEET_CACHE_KEY = "kp_dictionary_sheet_v1";

function readSavedSheet() {
    try {
        return localStorage.getItem(SHEET_CACHE_KEY);
    } catch (e) {
        return null;
    }
}

// শিটের CSV পড়ে মূল তালিকার সাথে মেলায়।
// কলাম: ধরন, আরবী, বাংলা, একক, বহুবচন, মুযারি, মাসদার, মাযীর অর্থ, স্ত্রীলিঙ্গ, English, উদাহরণ আরবী, উদাহরণ বাংলা, অবস্থা
function mergeSheetWords(baseList, csvText) {
    var types = { "বিশেষ্য": "noun", "ক্রিয়া": "verb", "বিশেষণ": "adj", "অন্যান্য": "other" };
    var units = { "টি": "টি", "একটি": "টি", "জন": "জন", "একজন": "জন", "নাই": "", "-": "" };
    var typeByName = {};
    Object.keys(types).forEach(function(name) { typeByName[name.normalize("NFC")] = types[name]; });

    var list = baseList.slice();

    parseCsv(csvText).slice(1).forEach(function(cols) {
        var c = cols.map(function(x) { return String(x || "").normalize("NFC").trim(); });
        var type = typeByName[c[0] || ""];
        var ar = c[1] || "";
        if (!type || !ar) return;

        var index = list.findIndex(function(e) {
            return e.type === type && e.ar.normalize("NFC") === ar;
        });

        if ((c[12] || "") === "বাদ".normalize("NFC")) {
            if (index !== -1) list.splice(index, 1);
            return;
        }

        var entry = {};
        if (index !== -1) {
            for (var key in list[index]) entry[key] = list[index][key];
        }
        entry.type = type;
        if (index === -1) entry.ar = ar;

        var meanings = (c[2] || "").split(/[,،\/]+/).map(function(x) { return x.trim(); }).filter(Boolean);
        if (meanings.length) entry.bn = meanings;
        if (!entry.bn) return;                       // নতুন শব্দে বাংলা অর্থ না থাকলে বাদ

        if (Object.prototype.hasOwnProperty.call(units, c[3] || "")) entry.unit = units[c[3]];
        ["plural", "mudari", "masdar", "past", "female", "en"].forEach(function(field, i) {
            if (c[4 + i]) entry[field] = c[4 + i];
        });
        if (c[10]) entry.example = { ar: c[10], bn: c[11] || "" };

        if (index === -1) list.push(entry);
        else list[index] = entry;
    });

    return list;
}

async function loadSheetWords(baseList) {
    try {
        var config = await (await fetch('data/data.json')).json();
        var url = String(config.dictionary_sheet_csv || "").trim();
        if (url.indexOf("https://docs.google.com/") !== 0) return;

        var res = await fetch(url);
        var text = await res.text();
        // অফলাইন বা ভুল লিংক হলে CSV-এর বদলে অন্য কিছু আসে
        var first = text.replace(/^\uFEFF/, "").charAt(0);
        if (!res.ok || first === "{" || first === "<") return;

        DICT = mergeSheetWords(baseList, text);
        try {
            localStorage.setItem(SHEET_CACHE_KEY, text);
        } catch (e) {}

        var input = document.getElementById('arabic-input');
        if (input && input.value.trim()) searchArabicWord();
    } catch (err) {
        console.log("Dictionary sheet load error:", err);
    }
}

// আরবী থেকে হরকত ও অদৃশ্য চিহ্ন বাদ দিয়ে মিলানোর উপযোগী করা
function normalizeArabic(text) {
    return String(text || "")
        .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640\u200B-\u200F\uFEFF]/g, "")
        .replace(/ک/g, "ك")
        .replace(/[یى]/g, "ي")
        .replace(/[إأآٱ]/g, "ا")
        .replace(/ة/g, "ه")
        .replace(/\s+/g, " ")
        .trim();
}

// প্রতিটি অক্ষরের সাথে তার হরকত আলাদা করা
function splitHarakat(text) {
    var parts = [];
    String(text || "").replace(/[\u0640\u200B-\u200F\uFEFF]/g, "").split("").forEach(function(ch) {
        if (/[\u064B-\u065F\u0670]/.test(ch)) {
            if (parts.length) parts[parts.length - 1].marks.push(ch);
        } else {
            parts.push({ letter: ch, marks: [] });
        }
    });
    return parts;
}

// ব্যবহারকারী যে হরকত দিয়েছেন তা শব্দের সাথে মেলে কি না (শেষ অক্ষরের হরকত বাদে)
function harakatMatches(typed, form) {
    var a = splitHarakat(typed);
    var b = splitHarakat(form);
    if (a.length !== b.length) return true;

    var vowel = /[\u064E\u064F\u0650\u0652]/;
    for (var i = 0; i < a.length - 1; i++) {
        var x = a[i].marks.filter(function(m) { return vowel.test(m); })[0];
        var y = b[i].marks.filter(function(m) { return vowel.test(m); })[0];
        if (x && y && x !== y) return false;
        if (a[i].marks.indexOf("\u0651") !== -1 && b[i].marks.indexOf("\u0651") === -1) return false;
    }
    return true;
}

function normalizeBangla(text) {
    return String(text || "")
        .normalize("NFC")
        .replace(/\(.*?\)/g, " ")
        .replace(/[“”"'`.,!?()\[\]{}:;।\/\\|+\u200C\u200D-]/g, " ")
        .replace(/\s+/g, " ")
        .trim();
}

// সাধারণ বানান-ভুল মিলিয়ে নেওয়া (ী/ি, ূ/ু, ণ/ন, চন্দ্রবিন্দু)
function looseBangla(text) {
    return normalizeBangla(text)
        .replace(/ী/g, "ি")
        .replace(/ূ/g, "ু")
        .replace(/ণ/g, "ন")
        .replace(/ঁ/g, "");
}

function searchByBangla(query) {
    var q = normalizeBangla(query).replace(/^(একটি|একটা|একজন)\s+/, "");
    if (!q) return { exact: [], related: [] };

    // "বইগুলো", "বইসমূহ" লিখলে "বই" খোঁজা হবে
    var queries = [q];
    var singular = q.replace(/\s*(গুলো|গুলি|সমূহ|দেরকে|দের)$/, "");
    if (singular && singular !== q) queries.push(singular);

    function find(normalize) {
        var keys = queries.map(normalize);
        return DICT.filter(function(e) {
            return e.bn.some(function(b) { return keys.indexOf(normalize(b)) !== -1; });
        });
    }

    var exact = find(normalizeBangla);
    if (!exact.length) exact = find(looseBangla);

    // কাছাকাছি শব্দ: যেমন "করা" বা "ঘুম" দিয়ে শুরু বা শেষ হওয়া বাক্যাংশ
    var key = looseBangla(q);
    var related = key.length < 2 ? [] : DICT.filter(function(e) {
        if (exact.indexOf(e) !== -1) return false;
        return e.bn.some(function(b) {
            var words = looseBangla(b).split(" ");
            return words.indexOf(key) !== -1 || looseBangla(b).indexOf(key) === 0;
        });
    }).slice(0, 12);

    return { exact: exact, related: related };
}

var FORM_LABELS = {
    ar: "",
    plural: "বহুবচন",
    female: "স্ত্রীলিঙ্গ",
    mudari: "মুযারি (বর্তমান/ভবিষ্যৎ)",
    masdar: "মাসদার"
};

function searchByArabic(query) {
    var q = normalizeArabic(query);

    function find(key) {
        var hits = [];
        DICT.forEach(function(e) {
            ["ar", "plural", "female", "mudari", "masdar"].forEach(function(field) {
                if (e[field] && normalizeArabic(e[field]) === key) {
                    hits.push({ entry: e, field: field, form: e[field] });
                }
            });
        });
        return hits;
    }

    var typed = String(query).trim();
    var hits = find(q);
    // "ال" সহ লিখলে "ال" বাদ দিয়ে খোঁজা
    if (!hits.length && q.indexOf("ال") === 0 && q.length > 3) {
        hits = find(q.slice(2));
        typed = typed.replace(/^ا[\u064B-\u065F]*ل[\u064B-\u0650\u0652]*/, "").replace(/^(.)\u0651/, "$1");
    }

    // হরকত দিলে শুধু সেই হরকতের সাথে মেলা শব্দ রাখা
    if (/[\u064E\u064F\u0650\u0651\u0652]/.test(typed)) {
        var strict = hits.filter(function(h) { return harakatMatches(typed, h.form); });
        if (strict.length) hits = strict;
    }

    // মূল রূপ আগে দেখানো
    hits.sort(function(a, b) { return (a.field === "ar" ? 0 : 1) - (b.field === "ar" ? 0 : 1); });
    // একই শব্দ একবারই দেখানো
    return hits.filter(function(h, i) {
        return hits.findIndex(function(x) { return x.entry === h.entry; }) === i;
    });
}

function bnPlural(e) {
    if (e.unit === "টি") return "অনেকগুলো " + e.bn[0];
    if (e.unit === "জন") return "একাধিক " + e.bn[0];
    return e.bn[0] + " (বহুবচন)";
}

function bnWithUnit(e) {
    var first = e.bn[0];
    if (e.unit === "টি") return "একটি " + first;
    if (e.unit === "জন") return "একজন " + first;
    return first;
}

function arabicSpan(text, size) {
    return '<span dir="rtl" style="font-family:\'Noto Naskh Arabic\',\'Amiri\',serif; font-size:' + (size || 22) +
        'px; font-weight:bold; color:#006666;">' + escapeHtml(text) + '</span>';
}

function infoRow(label, value) {
    return '<div style="font-size:16px; color:#2c3e50; margin-top:4px;">' + label + ': ' + value + '</div>';
}

function renderEntry(e, matched) {
    var typeNames = { noun: "বিশেষ্য", verb: "ক্রিয়া", adj: "বিশেষণ", other: "অন্যান্য" };
    var field = matched ? matched.field : "bn";
    var headword = e.ar;
    var meaning = [bnWithUnit(e)].concat(e.bn.slice(1)).join(", ");

    if (e.type === "verb") {
        if (field === "ar") {
            meaning = e.past || e.bn.join(", ");    // মাযী লিখলে অতীতের অর্থ
        } else if (field === "mudari" && e.mudari) {
            headword = e.mudari;
            meaning = e.bn[0] + " (বর্তমান/ভবিষ্যৎ কাল)";
        } else {
            headword = e.masdar || e.ar;            // বাংলা বা মাসদার লিখলে মাসদার
            meaning = e.bn.join(", ");
        }
    } else if (field === "plural") {
        headword = e.plural;
        meaning = bnPlural(e);
    } else if (field === "female") {
        headword = e.female;
    }

    var html = '<div style="border:1px solid #d9e8e5; border-radius:10px; padding:12px; margin-bottom:10px; background:#fff; text-align:center;">';
    html += '<div>' + arabicSpan(headword, 32) + '</div>';
    html += '<div style="color:#d35400; font-size:22px; font-weight:bold;">' + escapeHtml(meaning) + '</div>';

    if (field === "plural" || field === "female" || field === "mudari") {
        html += '<div style="font-size:14px; color:#8e44ad; margin-top:4px;">এটি ' + arabicSpan(e.ar, 18) +
            ' শব্দের ' + FORM_LABELS[field] + ' রূপ</div>';
    }

    if (e.type === "verb") {
        if (e.masdar) html += infoRow("মাসদার", arabicSpan(e.masdar));
        html += infoRow("মাযী (অতীত)", arabicSpan(e.ar) + (e.past ? " — " + escapeHtml(e.past) : ""));
        if (e.mudari) html += infoRow("মুযারি (বর্তমান/ভবিষ্যৎ)", arabicSpan(e.mudari));
        html += '<button type="button" class="dict-sarf-btn" data-verb="' + escapeHtml(e.ar) +
            '" style="margin-top:8px; padding:6px 16px; border-radius:16px; border:none; background:#8e44ad; color:#fff; cursor:pointer; font-weight:600;">🔄 সরফ টেবিল দেখুন</button>';
    }
    if (e.plural) html += infoRow("বহুবচন", arabicSpan(e.plural));
    if (e.female) html += infoRow("স্ত্রীলিঙ্গ", arabicSpan(e.female));
    if (e.en) html += '<div style="font-size:15px; color:#1e8449; margin-top:4px;">English: ' + escapeHtml(e.en) + '</div>';
    html += '<div style="font-size:14px; color:#777;">পদ প্রকরণ: ' + escapeHtml(e.label || typeNames[e.type] || "") + '</div>';
    if (e.example) {
        html += '<div style="margin-top:8px; padding-top:8px; border-top:1px dashed #e0e0e0;">' + arabicSpan(e.example.ar) +
            '<div style="color:#008080; font-size:15px;">' + escapeHtml(e.example.bn) + '</div></div>';
    }
    return html + '</div>';
}

function renderPosFilterBar(activeFilter) {
    var tabs = [
        { key: "all", label: "সব" },
        { key: "verb", label: "ক্রিয়া" },
        { key: "noun", label: "বিশেষ্য" },
        { key: "adj", label: "বিশেষণ" }
    ];
    return '<div style="margin-bottom:10px; display:flex; gap:6px; justify-content:center; flex-wrap:wrap;">' +
        tabs.map(function(t) {
            var isActive = activeFilter === t.key;
            return '<button type="button" class="dict-pos-filter-btn" data-pos="' + t.key + '" style="padding:4px 12px; border-radius:14px; border:1px solid #008080; cursor:pointer; font-size:13px; font-weight:600; background:' +
                (isActive ? '#008080' : '#f4f9f9') + '; color:' + (isActive ? '#ffffff' : '#006666') + ';">' + t.label + '</button>';
        }).join('') +
    '</div>';
}

function renderRelated(list) {
    if (!list.length) return "";
    return '<div style="margin-top:8px; font-size:14px; color:#2c3e50;">সম্পর্কিত শব্দ: ' +
        list.map(function(e) {
            return '<button type="button" class="dict-chip-btn" data-word="' + escapeHtml(e.bn[0]) +
                '" style="margin:3px; padding:4px 10px; border-radius:16px; border:1px solid #008080; background:#f0f7f7; color:#006666; cursor:pointer; font-weight:600;">' +
                escapeHtml(e.bn[0]) + '</button>';
        }).join('') + '</div>';
}

// ৪. টাইপ করার সাথে সাথে খোঁজা
function autoSearchArabic() {
    clearTimeout(typingTimer);
    activeSearchId++;
    var inputField = document.getElementById('arabic-input');
    var clearBtn = document.getElementById('clear-btn');
    var resultDiv = document.getElementById('dict-result');
    if (!inputField || !resultDiv) return;

    if (clearBtn) clearBtn.style.display = inputField.value.length > 0 ? "block" : "none";

    if (!inputField.value.trim()) {
        currentDictPosFilter = "all";
        resultDiv.innerHTML = "";
        return;
    }

    resultDiv.innerHTML = "<span style='color:#666; font-size:16px;'>অর্থ খোঁজা হচ্ছে...</span>";
    typingTimer = setTimeout(searchArabicWord, 450);
}

// ৫. ক্লিয়ার (X) বাটন
function clearArabicInput() {
    var inputField = document.getElementById('arabic-input');
    if (!inputField) return;
    inputField.value = "";
    autoSearchArabic();
    inputField.focus();
}

document.addEventListener("click", function(e) {
    var posBtn = e.target.closest(".dict-pos-filter-btn");
    if (posBtn) {
        currentDictPosFilter = posBtn.getAttribute("data-pos") || "all";
        searchArabicWord();
        return;
    }

    var chip = e.target.closest(".dict-chip-btn");
    var inputField = document.getElementById('arabic-input');
    if (chip && inputField) {
        inputField.value = chip.getAttribute("data-word");
        currentDictPosFilter = "all";
        autoSearchArabic();
        return;
    }

    var sarfBtn = e.target.closest(".dict-sarf-btn");
    if (sarfBtn) {
        var sarf = document.getElementById('sarf-section');
        if (!sarf) return;
        closeAllSections('sarf-section');
        sarf.style.display = 'block';
        sarf.scrollIntoView({ behavior: 'smooth', block: 'start' });
        quickSarf(sarfBtn.getAttribute("data-verb"));
    }
});

// অভিধানে না থাকলে অনলাইন যন্ত্রানুবাদ
async function machineTranslate(sl, tl, text) {
    var cacheKey = sl + "|" + tl + "|" + text;
    if (translationCache[cacheKey]) return translationCache[cacheKey];

    var url = "https://script.google.com/macros/s/AKfycbwE8Sp-n0ouvw_IE3m9nnyd_wE0--NLZvZYOmuQ21X7wOtx8nKsJKwhqTXodQEunV0O/exec" +
        "?sl=" + sl + "&tl=" + tl + "&q=" + encodeURIComponent(text);
    var controller = new AbortController();
    var timer = setTimeout(function() { controller.abort(); }, 8000);
    try {
        var res = await fetch(url, { signal: controller.signal });
        var data = await res.json();
        if (!data || data.offline || data.error) return "";
        var out = data.translated || data.result || data.text || (data.data && data.data.translated) || "";
        out = typeof out === "string" ? out.trim() : "";
        if (!out || out === text || /^(\?+|undefined|null|error|nan)$/i.test(out)) return "";
        translationCache[cacheKey] = out;
        return out;
    } catch (e) {
        return "";
    } finally {
        clearTimeout(timer);
    }
}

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

    await loadDictionary();
    if (requestId !== activeSearchId) return;

    var isBangla = /[\u0980-\u09FF]/.test(rawWord);
    inputField.style.direction = isBangla ? "ltr" : "rtl";
    inputField.style.textAlign = isBangla ? "left" : "right";

    var matches = [];
    var related = [];
    if (DICT) {
        if (isBangla) {
            var found = searchByBangla(rawWord);
            // "বইগুলো", "বইসমূহ" লিখলে বহুবচন দেখানো
            var askedPlural = /(গুলো|গুলি|সমূহ|দেরকে|দের)$/.test(normalizeBangla(rawWord));
            matches = found.exact.map(function(e) {
                return { entry: e, field: askedPlural && e.plural ? "plural" : "bn" };
            });
            related = found.related;
        } else {
            matches = searchByArabic(rawWord);
        }
    }

    function byFilter(e) {
        return currentDictPosFilter === "all" || e.type === currentDictPosFilter;
    }

    if (matches.length) {
        var shown = matches.filter(function(m) { return byFilter(m.entry); });
        resultDiv.innerHTML = renderPosFilterBar(currentDictPosFilter) +
            (shown.length
                ? shown.map(function(m) { return renderEntry(m.entry, m); }).join('')
                : '<div style="color:#666; font-size:15px;">এই পদ প্রকরণে কোনো ফল নেই। "সব" চাপুন।</div>') +
            renderRelated(related.filter(byFilter));
        return;
    }

    resultDiv.innerHTML = "<span style='color:#666; font-size:16px;'>অভিধানে নেই, অনলাইনে খোঁজা হচ্ছে...</span>";

    var translated = await machineTranslate(isBangla ? "bn" : "ar", isBangla ? "ar" : "bn", rawWord);
    if (requestId !== activeSearchId) return;

    if (translated) {
        resultDiv.innerHTML =
            '<div style="border:1px dashed #e67e22; border-radius:10px; padding:12px; background:#fffaf2;">' +
            '<div>' + (isBangla ? arabicSpan(translated, 30) : '<span style="color:#d35400; font-size:24px; font-weight:bold;">' + escapeHtml(translated) + '</span>') + '</div>' +
            '<div style="font-size:13px; color:#a04000; margin-top:6px;">⚠️ যন্ত্রানুবাদ, যাচাই করা নয়। ভুল হতে পারে, উস্তাদের কাছে মিলিয়ে নিন।</div>' +
            '</div>' + renderRelated(related);
    } else {
        resultDiv.innerHTML = "<div style='color:#c0392b; font-size:16px;'>শব্দটি অভিধানে পাওয়া যায়নি।</div>" + renderRelated(related);
    }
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
var timerTotalMs = 0;
var timerIntervalMs = 0;
var timerIntervalCount = 0;
var kpBeepCtx = null;
var kpWakeLock = null;

// ইন্টারভাল বিপের ঘর থেকে মান পড়া (০ = বন্ধ)
function readTimerInterval() {
    var el = document.getElementById('timer-interval-input');
    var v = parseFloat(el ? el.value : 0) || 0;
    timerIntervalMs = v * 60000;
    if (timerIntervalMs < 10000 || timerIntervalMs >= timerTotalMs) timerIntervalMs = 0;
}

// Start বাটনের ট্যাপের সময়ই অডিও চালু করা, যাতে পরে নিজে নিজে বাজতে পারে
function kpPrepareAudio() {
    try {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        if (!kpBeepCtx) kpBeepCtx = new AC();
        if (kpBeepCtx.state === 'suspended') kpBeepCtx.resume();
    } catch (e) {}
}

// প্রতি ইন্টারভালের ছোট বিপ: জোরালো "ডিং-ডং" ঘণ্টা, প্রায় ৫ সেকেন্ড (শেষের অ্যালার্ম থেকে আলাদা)
function playIntervalBeep() {
    if (navigator.vibrate) navigator.vibrate([500, 500, 500, 500, 500, 500, 500, 500, 500]);
    if (!kpBeepCtx) return;
    try {
        if (kpBeepCtx.state === 'suspended') kpBeepCtx.resume();

        var ctx = kpBeepCtx;
        // কম্প্রেসর: শব্দ জোরালো ও পরিষ্কার রাখে
        var comp = ctx.createDynamicsCompressor();
        comp.connect(ctx.destination);

        var start = ctx.currentTime + 0.05;
        var freqs = [880, 659];              // ডিং (উঁচু) → ডং (নিচু)
        var ROUNDS = 5;                      // ৫ বার × ১ সেকেন্ড = ৫ সেকেন্ড

        for (var round = 0; round < ROUNDS; round++) {
            for (var n = 0; n < freqs.length; n++) {
                var t = start + round * 1.0 + n * 0.4;
                // ঘণ্টার মতো শব্দের জন্য মূল সুর + উপসুর (partial) একসাথে
                [1, 2.76].forEach(function(mult, idx) {
                    var osc = ctx.createOscillator();
                    var gain = ctx.createGain();
                    osc.type = 'sine';
                    osc.frequency.setValueAtTime(freqs[n] * mult, t);
                    var peak = idx === 0 ? 1.0 : 0.45;
                    gain.gain.setValueAtTime(0.0001, t);
                    gain.gain.exponentialRampToValueAtTime(peak, t + 0.015);
                    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
                    osc.connect(gain);
                    gain.connect(comp);
                    osc.start(t);
                    osc.stop(t + 0.75);
                });
            }
        }
    } catch (e) {}
}

// প্রতি টিকে দেখা: নতুন ইন্টারভাল পার হলে বিপ
function checkIntervalBeep() {
    if (!timerIntervalMs) return;
    var elapsed = timerTotalMs - timerRemainingMs;
    var idx = Math.floor(elapsed / timerIntervalMs);
    if (idx > timerIntervalCount) {
        timerIntervalCount = idx;
        playIntervalBeep();
    }
}

// টাইমার চলার সময় স্ক্রিন জাগিয়ে রাখা
function kpWakeLockOn() {
    try {
        if (navigator.wakeLock && !kpWakeLock) {
            navigator.wakeLock.request('screen').then(function(lock) {
                kpWakeLock = lock;
                lock.addEventListener('release', function() { kpWakeLock = null; });
            }).catch(function() {});
        }
    } catch (e) {}
}
function kpWakeLockOff() {
    if (kpWakeLock) {
        try { kpWakeLock.release(); } catch (e) {}
        kpWakeLock = null;
    }
}
document.addEventListener('visibilitychange', function() {
    if (document.visibilityState === 'visible' && swRunning && swMode === 'timer') kpWakeLockOn();
});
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
    var intervalArea = document.getElementById('timer-interval-area');
    var lapBtn = document.getElementById('sw-lap-btn');

    if (mode === 'stopwatch') {
        if (tabSw) tabSw.classList.add('active');
        if (tabTm) tabTm.classList.remove('active');
        if (timerSetup) timerSetup.style.visibility = 'hidden';
        if (intervalArea) intervalArea.style.visibility = 'hidden';
        if (lapBtn) lapBtn.style.display = 'inline-block';
    } else {
        if (tabTm) tabTm.classList.add('active');
        if (tabSw) tabSw.classList.remove('active');
        if (timerSetup) timerSetup.style.visibility = 'visible';
        if (intervalArea) intervalArea.style.visibility = 'visible';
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
    timerTotalMs = timerRemainingMs;
    timerIntervalCount = 0;
    updateSwDisplay(timerRemainingMs);
}

function startPauseSw() {
    stopAlarmBeep();
    var startBtn = document.getElementById('sw-start-btn');

    if (!swRunning) {
        if (swMode === 'timer' && timerRemainingMs <= 0) {
            setTimerDuration();
            if (timerRemainingMs <= 0) {
                alert("দয়া করে মিনিট বা সেকেন্ড সেট করুন!");
                return;
            }
        }
        if (swMode === 'timer') {
            kpPrepareAudio();
            readTimerInterval();
            var ivEl = document.getElementById('timer-interval-input');
            if (ivEl && ivEl.value !== '' && !timerIntervalMs) {
                showToast('⚠️ ইন্টারভাল বন্ধ: ১০ সেকেন্ডের কম, অথবা মোট সময়ের সমান/বেশি। (মিনিটে লিখুন, যেমন ০.১৭ = ১০ সেকেন্ড)');
            } else if (timerIntervalMs) {
                showToast('🔔 প্রতি ' + Math.round(timerIntervalMs / 1000) + ' সেকেন্ড পরপর বিপ বাজবে');
            }
            kpWakeLockOn();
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
                    kpWakeLockOff();
                } else {
                    updateSwDisplay(timerRemainingMs);
                    checkIntervalBeep();
                }
            }
        }, 30);
    } else {
        swRunning = false;
        clearInterval(swInterval);
        kpWakeLockOff();
        if (startBtn) startBtn.innerText = "Continue";
    }
}

function resetSw() {
    stopAlarmBeep();
    swRunning = false;
    clearInterval(swInterval);
    swElapsedMs = 0;
    timerRemainingMs = 0;
    timerTotalMs = 0;
    timerIntervalCount = 0;
    kpWakeLockOff();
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

// টাইমার শেষ হলে অ্যালার্ম বিপ (প্রায় ১০ সেকেন্ড, থামানো যায়)
var alarmCtx = null;
var alarmTimer = null;

function stopAlarmBeep() {
    if (alarmTimer) { clearInterval(alarmTimer); alarmTimer = null; }
    if (alarmCtx) {
        try { alarmCtx.close(); } catch (e) {}
        alarmCtx = null;
    }
}

function playAlarmBeep() {
    stopAlarmBeep();
    try {
        var AudioCtx = window.AudioContext || window.webkitAudioContext;
        alarmCtx = new AudioCtx();
        var ctx = alarmCtx;
        var step = 0;
        var TOTAL_STEPS = 24;          // ২৪ ধাপ × ০.৪৫ সেকেন্ড ≈ ১০.৮ সেকেন্ড

        alarmTimer = setInterval(function() {
            // প্রতি ৪ ধাপের ৩টায় বিপ, ১টা বিরতি
            if (step % 4 !== 3) {
                var osc = ctx.createOscillator();
                var gain = ctx.createGain();
                osc.type = 'square';
                osc.frequency.setValueAtTime(880, ctx.currentTime);
                gain.gain.setValueAtTime(0.35, ctx.currentTime);
                osc.connect(gain);
                gain.connect(ctx.destination);
                osc.start();
                osc.stop(ctx.currentTime + 0.25);
            }
            if (navigator.vibrate && step % 4 !== 3) navigator.vibrate(200);

            step++;
            if (step >= TOTAL_STEPS) stopAlarmBeep();
        }, 450);
    } catch (e) {
        alert("⏰ সময় শেষ হয়েছে!");
    }
}
// ===== অ্যান্ড্রয়েড/ব্রাউজারের Back বাটনে খোলা সেকশন বন্ধ করা =====
var KP_SECTION_IDS = [
    'donate-modal', 'notes', 'dictionary-section', 'quran-section', 'qa-section',
    'about-section', 'contact-section', 'prayer-section', 'stopwatch-section',
    'sarf-section', 'qibla-section', 'quiz-section', 'sudoku-section'
];
var kpPrevOpenId = null;

// যেসব টুল খুললে মেনু লুকিয়ে পুরো স্ক্রিনে দেখাবে (নতুন টুল যোগ/বাদ দিতে এই তালিকা বদলান)
var KP_FOCUS_SECTIONS = ['stopwatch-section', 'qibla-section', 'sudoku-section', 'prayer-section', 'quiz-section'];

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

        // পূর্ণ-স্ক্রিন টুল: মেনু লুকিয়ে শুধু টুলটি দেখায়
    var focusOn = !!openId && KP_FOCUS_SECTIONS.indexOf(openId) !== -1;
    document.body.classList.toggle('kp-focus', focusOn);

    if (openId && openId !== kpPrevOpenId) {
        if (focusOn) {
            window.scrollTo(0, 0);
        } else {
            var el = document.getElementById(openId);
            if (el && el.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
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
