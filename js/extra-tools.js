// খোলা সেকশন বন্ধ করার সহায়ক ফাংশন (main.js-এর closeAllSections থাকলে সেটিই ব্যবহার করবে)
function closeOtherBoxes(keepId) {
    if (typeof closeAllSections === "function") {
        closeAllSections(keepId);
        return;
    }
    var ids = [
        'donate-modal', 'notes', 'dictionary-section', 'quran-section',
        'qa-section', 'about-section', 'contact-section', 'prayer-section',
        'stopwatch-section', 'sarf-section', 'qibla-section', 'quiz-section',
        'sudoku-section'
    ];
    ids.forEach(function(id) {
        if (id !== keepId) {
            var el = document.getElementById(id);
            if (el) el.style.display = 'none';
        }
    });
}

// ১. আরবী ক্রিয়া রূপান্তর বা সরফ টেবিল
// অভিধানের ক্রিয়া: নিজস্ব ইঞ্জিন (js/sarf-engine.js)। অভিধানে না থাকলে ব্যবহারকারী চাইলে Apps Script।
var SARF_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbwE8Sp-n0ouvw_IE3m9nnyd_wE0--NLZvZYOmuQ21X7wOtx8nKsJKwhqTXodQEunV0O/exec";
var currentSarfData = null;
var currentSarfNote = '';
var sarfRequestId = 0;
var sarfServerCache = {};

function toggleSarf() {
    var sarf = document.getElementById('sarf-section');
    if (!sarf) return;
    if (sarf.style.display === 'block') {
        sarf.style.display = 'none';
    } else {
        closeOtherBoxes('sarf-section');
        sarf.style.display = 'block';
        sarf.scrollIntoView({ behavior: 'smooth', block: 'start' });
        if (!currentSarfData) {
            quickSarf('كَتَبَ');
        }
    }
}

function quickSarf(verb) {
    var input = document.getElementById('sarf-root-input');
    if (input) input.value = verb;
    fetchSarfTable();
}

async function fetchSarfTable() {
    var input = document.getElementById('sarf-root-input');
    var area = document.getElementById('sarf-result-area');
    if (!input || !area) return;
    var verb = input.value.trim();
    if (!verb) return;
    var requestId = ++sarfRequestId;
    currentSarfData = null;

    if (!/^[\u0621-\u065F\u0670\u0671\u06A9\u06CC\s]+$/.test(verb)) {
        area.innerHTML = "<p style='text-align:center; color:#c0392b;'>শুধু আরবী ক্রিয়াপদ লিখুন, যেমন: قَالَ</p>";
        return;
    }

    area.innerHTML = "<p style='text-align:center; color:#8e44ad; font-size:17px;'>⏳ সিগাহ তৈরি হচ্ছে...</p>";
    var dictionary = await loadDictionary();
    if (requestId !== sarfRequestId) return;

    var found = SarfEngine.find(verb, dictionary);
    if (found.matches.length === 1) {
        showSarfEntry(found.matches[0], found.suggestions);
    } else if (found.matches.length > 1) {
        area.innerHTML = sarfChoices('একই বানানে একাধিক ক্রিয়া আছে। কোনটি চাচ্ছেন?', found.matches.concat(found.suggestions));
    } else {
        area.innerHTML = sarfChoices(found.suggestions.length ? 'হুবহু পাওয়া যায়নি। আপনি কি এর কোনোটি বুঝিয়েছেন?' : 'ক্রিয়াটি এখনো অভিধানে নেই। অতীত কালের মূল রূপ হরকতসহ লিখে দেখুন।', found.suggestions) +
            '<p style="text-align:center;"><button type="button" class="sarf-tab-btn" id="sarf-server-btn">সার্ভার থেকে দেখুন (যাচাই করা নয়)</button></p>';
        document.getElementById('sarf-server-btn').onclick = function() { fetchSarfFromServer(verb); };
    }
}

function sarfChoices(title, entries) {
    var html = '<div class="sarf-suggest"><p>' + escapeHtml(title) + '</p>';
    entries.forEach(function(e) {
        html += '<button type="button" data-verb="' + escapeHtml(e.ar) + '" onclick="openSarfVerb(this.getAttribute(\'data-verb\'))">' +
            '<span class="sarf-ar">' + escapeHtml(e.ar) + '</span> — ' + escapeHtml((e.bn || [])[0]) + '</button>';
    });
    return html + '</div>';
}

// তালিকা থেকে বেছে নেওয়া ক্রিয়া সরাসরি খোলে
async function openSarfVerb(ar) {
    var dictionary = await loadDictionary();
    var entry = SarfEngine.verbList(dictionary).filter(function(e) { return e.ar === ar; })[0];
    if (!entry) return;
    document.getElementById('sarf-root-input').value = ar;
    sarfRequestId++;
    showSarfEntry(entry, SarfEngine.find(ar, dictionary).suggestions);
}

function showSarfEntry(entry, suggestions) {
    var area = document.getElementById('sarf-result-area');
    try {
        currentSarfData = SarfEngine.table(entry);
    } catch (err) {
        console.log("Sarf engine error:", err);
        area.innerHTML = "<p style='text-align:center; color:#c0392b;'>এই ক্রিয়ার টেবিল তৈরি করা যায়নি।</p>";
        return;
    }
    currentSarfNote = suggestions.length ? sarfChoices('কাছাকাছি বানানের আরেকটি ক্রিয়া:', suggestions) : '';
    renderSarfTabs('madi-mudari');
}

async function fetchSarfFromServer(verb) {
    var area = document.getElementById('sarf-result-area');
    var requestId = ++sarfRequestId;
    area.innerHTML = "<p style='text-align:center; color:#8e44ad; font-size:17px;'>⏳ সার্ভার থেকে আনা হচ্ছে...</p>";
    try {
        var data = sarfServerCache[verb];
        if (!data) {
            var res = await fetch(SARF_SCRIPT_URL + "?action=sarf&q=" + encodeURIComponent(verb));
            data = await res.json();
        }
        if (requestId !== sarfRequestId) return;
        if (data && data.rows && data.rows.length > 0) {
            sarfServerCache[verb] = data;
            data.hasMajhul = true;
            currentSarfData = data;
            currentSarfNote = '<p class="sarf-warning">⚠️ এই টেবিল স্বয়ংক্রিয় অনুমান, যাচাই করা নয়। ভুল থাকতে পারে।</p>';
            renderSarfTabs('madi-mudari');
        } else {
            area.innerHTML = "<p style='color:red; text-align:center;'>ক্রিয়াপদটি বিশ্লেষণ করা যায়নি।</p>";
        }
    } catch (err) {
        if (requestId !== sarfRequestId) return;
        area.innerHTML = "<p style='color:red; text-align:center;'>সার্ভারের সাথে সংযোগ হতে সমস্যা হচ্ছে, ইন্টারনেট চেক করুন।</p>";
    }
}

function renderSarfTabs(activeTab) {
    var area = document.getElementById('sarf-result-area');
    var d = currentSarfData;
    if (!d || !area) return;
    var x = escapeHtml;

    var html = currentSarfNote + '<div class="sarf-meta-banner">' +
        '<strong>মূল ক্রিয়া:</strong> <span class="sarf-ar" style="font-size:22px;">' + x(d.verb) + '</span> &nbsp;|&nbsp; ' +
        '<strong>অর্থ:</strong> ' + x(d.baseMeaningBn) + ' &nbsp;|&nbsp; ' +
        '<strong>বাব:</strong> ' + x(d.baabName) +
        (d.mudari ? ' &nbsp;|&nbsp; <strong>মুযারি:</strong> <span class="sarf-ar" style="font-size:20px;">' + x(d.mudari) + '</span>' : '') +
        (d.masdar ? ' &nbsp;|&nbsp; <strong>মাসদার:</strong> <span class="sarf-ar" style="font-size:20px;">' + x(d.masdar) + '</span>' : '') +
        '</div>';

    html += '<div class="sarf-tabs">' +
        '<button class="sarf-tab-btn ' + (activeTab === 'madi-mudari' ? 'active' : '') + '" onclick="renderSarfTabs(\'madi-mudari\')">মাদি ও মুদারে (অতীত ও বর্তমান)</button>' +
        '<button class="sarf-tab-btn ' + (activeTab === 'amr' ? 'active' : '') + '" onclick="renderSarfTabs(\'amr\')">আমর (আদেশসূচক ক্রিয়া)</button>' +
        '<button class="sarf-tab-btn ' + (activeTab === 'nahi' ? 'active' : '') + '" onclick="renderSarfTabs(\'nahi\')">নাহি (নিষেধসূচক ক্রিয়া)</button>' +
        '<button class="sarf-tab-btn ' + (activeTab === 'majhul' ? 'active' : '') + '" onclick="renderSarfTabs(\'majhul\')">মাজহুল (কর্মবাচ্য)</button>' +
        '</div>';

    html += '<div class="sarf-table-wrapper"><table class="sarf-table">';

    if (activeTab === 'madi-mudari') {
        html += '<thead><tr>' +
            '<th>সিগাহ (ব্যাকরণগত রূপ)</th>' +
            '<th>মাদি (অতীত কাল)</th>' +
            '<th>মাদি অর্থ</th>' +
            '<th>মুদারে (বর্তমান/ভবিষ্যৎ)</th>' +
            '<th>মুদারে অর্থ</th>' +
        '</tr></thead><tbody>';

        d.rows.forEach(function(r) {
            html += '<tr>' +
                '<td><strong>' + x(r.sigah) + '</strong></td>' +
                '<td class="sarf-ar">' + x(r.madi) + '</td>' +
                '<td style="color:#2c3e50; font-weight:500;">' + x(r.madiBn) + '</td>' +
                '<td class="sarf-ar">' + x(r.mudari) + '</td>' +
                '<td style="color:#1e8449; font-weight:500;">' + x(r.mudariBn) + '</td>' +
            '</tr>';
        });
    } else if (activeTab === 'amr') {
        html += '<thead><tr><th>হাজির সিগাহ (আদেশ)</th><th>আমর (আদেশসূচক ক্রিয়া)</th><th>বাংলা অর্থ</th></tr></thead><tbody>';
        (d.amr || []).forEach(function(a) {
            html += '<tr><td><strong>' + x(a.sigah) + '</strong></td><td class="sarf-ar" style="color:#b7950b;">' + x(a.word) + '</td><td>' + x(a.bn) + '</td></tr>';
        });
    } else if (activeTab === 'nahi') {
        html += '<thead><tr><th>সিগাহ (ব্যাকরণগত রূপ)</th><th>নাহি (নিষেধসূচক ক্রিয়া)</th><th>বাংলা অর্থ</th></tr></thead><tbody>';
        d.rows.forEach(function(r) {
            html += '<tr><td><strong>' + x(r.sigah) + '</strong></td><td class="sarf-ar" style="color:#c0392b;">' + x(r.nahi) + '</td><td>' + x(r.nahiBn) + '</td></tr>';
        });
    } else if (activeTab === 'majhul' && !d.hasMajhul) {
        html += '<tbody><tr><td>এই ক্রিয়ার মাজহুল টেবিল এখনো যোগ করা হয়নি। উল্লেখ্য, অকর্মক ক্রিয়ায় (যেমন: বসা, যাওয়া) ব্যক্তিবাচক মাজহুল হয় না।</td></tr>';
    } else if (activeTab === 'majhul') {
        html += '<thead><tr>' +
            '<th>সিগাহ (ব্যাকরণগত রূপ)</th>' +
            '<th>মাদি মাজহুল (অতীত)</th>' +
            '<th>মাদি মাজহুল অর্থ</th>' +
            '<th>মুদারে মাজহুল (বর্তমান/ভবিষ্যৎ)</th>' +
            '<th>মুদারে মাজহুল অর্থ</th>' +
        '</tr></thead><tbody>';

        d.rows.forEach(function(r) {
            html += '<tr>' +
                '<td><strong>' + x(r.sigah) + '</strong></td>' +
                '<td class="sarf-ar" style="color:#1e8449;">' + x(r.madiMajhul) + '</td>' +
                '<td style="color:#2c3e50; font-weight:500;">' + x(r.madiMajhulBn) + '</td>' +
                '<td class="sarf-ar" style="color:#1e8449;">' + x(r.mudariMajhul) + '</td>' +
                '<td style="color:#1e8449; font-weight:500;">' + x(r.mudariMajhulBn) + '</td>' +
            '</tr>';
        });
    }

    html += '</tbody></table></div>';
    area.innerHTML = html;
}

// ২. মডার্ন মিনিমালিস্ট কিবলা কম্পাস (Qibla Compass)
var qiblaBearing = 277.5;
var qiblaVibrated = false;
var qiblaListening = false;
var qiblaGotAbsolute = false;
var qiblaSmoothHeading = null;
var qiblaSensorTimer = null;
var qiblaDialAngle = 0;

function toggleQibla() {
    var sec = document.getElementById('qibla-section');
    if (!sec) return;
    if (sec.style.display === 'block') {
        sec.style.display = 'none';
        stopCompassListener();
    } else {
        closeOtherBoxes('qibla-section');
        sec.style.display = 'block';
        sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
        initQiblaCompass();
    }
}

function toBanglaDigits(str) {
    var bn = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];
    return str.toString().replace(/\d/g, function(d) { return bn[parseInt(d, 10)]; });
}

// কোণ থেকে দিকের নাম (৮ দিক)
function bearingToBanglaDirection(bearing) {
    var names = ["উত্তর", "উত্তর-পূর্ব", "পূর্ব", "দক্ষিণ-পূর্ব", "দক্ষিণ", "দক্ষিণ-পশ্চিম", "পশ্চিম", "উত্তর-পশ্চিম"];
    return names[Math.round(bearing / 45) % 8];
}

function calculateQiblaFromCoords(lat, lon) {
    var kaabaLat = 21.422487 * Math.PI / 180;
    var kaabaLon = 39.826206 * Math.PI / 180;
    var userLat = lat * Math.PI / 180;
    var userLon = lon * Math.PI / 180;

    var dLon = kaabaLon - userLon;
    var y = Math.sin(dLon) * Math.cos(kaabaLat);
    var x = Math.cos(userLat) * Math.sin(kaabaLat) - Math.sin(userLat) * Math.cos(kaabaLat) * Math.cos(dLon);
    var bearing = Math.atan2(y, x) * 180 / Math.PI;
    qiblaBearing = (bearing + 360) % 360;

    var R = 6371;
    var dLat = kaabaLat - userLat;
    var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(userLat) * Math.cos(kaabaLat) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    var c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    var distanceKm = Math.round(R * c);

    var pointerArm = document.getElementById('qibla-pointer-arm');
    if (pointerArm) {
        pointerArm.style.transform = "rotate(" + qiblaBearing + "deg)";
    }

    var angleEl = document.getElementById('qibla-angle-text');
    var distEl = document.getElementById('qibla-distance-text');
    if (angleEl) angleEl.innerText = toBanglaDigits(qiblaBearing.toFixed(1)) + "° (" + bearingToBanglaDirection(qiblaBearing) + ")";
    if (distEl) distEl.innerText = toBanglaDigits(distanceKm.toLocaleString()) + " কি.মি.";
}

function setQiblaStatus(text) {
    var status = document.getElementById('qibla-location-status');
    if (status) status.innerText = text;
}

var QIBLA_LOCATION_KEY = 'kp-last-location';

// সর্বশেষ জানা লোকেশন (থাকলে) পড়ে
function loadCachedQiblaLocation() {
    try {
        var p = JSON.parse(localStorage.getItem(QIBLA_LOCATION_KEY));
        if (p && typeof p.lat === 'number' && typeof p.lon === 'number') return p;
    } catch (e) {}
    return null;
}

function saveCachedQiblaLocation(lat, lon) {
    try {
        localStorage.setItem(QIBLA_LOCATION_KEY, JSON.stringify({ lat: lat, lon: lon }));
    } catch (e) {}
}

function initQiblaCompass() {
    var cached = loadCachedQiblaLocation();
    if (cached) {
        calculateQiblaFromCoords(cached.lat, cached.lon);
    } else {
        calculateQiblaFromCoords(23.8103, 90.4125);
    }
    var fallbackText = cached
        ? "📍 সর্বশেষ জানা লোকেশন অনুযায়ী দিক দেখানো হচ্ছে"
        : "📍 ডিফল্ট লোকেশন (ঢাকা) অনুযায়ী দিক দেখানো হচ্ছে। সঠিক দিকের জন্য লোকেশনের অনুমতি দিন।";

    if (navigator.geolocation) {
        setQiblaStatus("📍 আপনার লোকেশন খোঁজা হচ্ছে...");
        navigator.geolocation.getCurrentPosition(function(pos) {
            calculateQiblaFromCoords(pos.coords.latitude, pos.coords.longitude);
            saveCachedQiblaLocation(pos.coords.latitude, pos.coords.longitude);
            setQiblaStatus("✓ আপনার বর্তমান জিপিএস লোকেশন অনুযায়ী কিবলার দিক নির্ধারিত হয়েছে");
        }, function() {
            setQiblaStatus(fallbackText);
        }, { timeout: 10000, maximumAge: 600000 });
    } else {
        setQiblaStatus(fallbackText);
    }

    startCompassListener();
}

// বোতামে চাপলে লোকেশন ও সেন্সর আবার চালু করে (ব্যবহারকারীর ট্যাপ, তাই iPhone-এর অনুমতিও এখান থেকে চাওয়া যায়)
function requestCompassPermission() {
    initQiblaCompass();
}

function startCompassListener() {
    if (qiblaListening) return;

    var begin = function() {
        qiblaListening = true;
        qiblaGotAbsolute = false;
        qiblaSmoothHeading = null;
        window.addEventListener("deviceorientationabsolute", handleOrientation, true);
        window.addEventListener("deviceorientation", handleOrientation, true);

        // ৩ সেকেন্ডে কোনো সেন্সরের তথ্য না এলে ব্যবহারকারীকে জানাই
        clearTimeout(qiblaSensorTimer);
        qiblaSensorTimer = setTimeout(function() {
            if (qiblaSmoothHeading === null) {
            setQiblaStatus("ℹ️ কম্পাস সেন্সর পাওয়া যায়নি বা এই ব্রাউজারে সমর্থিত নয়। ছবিতে ওপরের দিককে উত্তর ধরে কিবলার দিক দেখানো হয়েছে।");
            }
        }, 3000);
    };

    // iPhone (iOS 13+): ট্যাপের মাধ্যমে সেন্সরের অনুমতি লাগে
    if (typeof DeviceOrientationEvent !== "undefined" && typeof DeviceOrientationEvent.requestPermission === "function") {
        DeviceOrientationEvent.requestPermission().then(function(state) {
            if (state === "granted") {
                begin();
            } else {
                setQiblaStatus("⚠️ কম্পাস সেন্সরের অনুমতি দেওয়া হয়নি। নিচের বোতাম চেপে আবার চেষ্টা করুন।");
            }
        }).catch(function() {
            setQiblaStatus("⚠️ কম্পাস চালু করতে নিচের বোতামে ট্যাপ করুন।");
        });
    } else {
        begin();
    }
}

function stopCompassListener() {
    window.removeEventListener("deviceorientationabsolute", handleOrientation, true);
    window.removeEventListener("deviceorientation", handleOrientation, true);
    clearTimeout(qiblaSensorTimer);
    qiblaListening = false;
}

// ফোন খাড়া করে ধরলে উত্তরের দিক বের করার W3C সূত্র
function compassHeadingFromEuler(alpha, beta, gamma) {
    var rad = Math.PI / 180;
    var x = beta * rad;
    var y = gamma * rad;
    var z = alpha * rad;

    var cY = Math.cos(y), cZ = Math.cos(z);
    var sX = Math.sin(x), sY = Math.sin(y), sZ = Math.sin(z);

    var vx = -cZ * sY - sZ * sX * cY;
    var vy = -sZ * sY + cZ * sX * cY;

    var heading = Math.atan(vx / vy);
    if (vy < 0) {
        heading += Math.PI;
    } else if (vx < 0) {
        heading += 2 * Math.PI;
    }
    return heading * 180 / Math.PI;
}
// শুধু পরীক্ষার জন্য: সাইটের লিংকের শেষে ?qdebug=1 দিলে সেন্সরের আসল মান দেখায়
function showQiblaDebug(event, heading) {
    var box = document.getElementById('qibla-debug-box');
    if (!box) {
        box = document.createElement('pre');
        box.id = 'qibla-debug-box';
        box.style.cssText = 'font-size:12px; background:#111; color:#0f0; padding:8px; border-radius:8px; text-align:left; white-space:pre-wrap; margin-top:12px; width:100%;';
        var wrapper = document.querySelector('#qibla-section .qibla-wrapper');
        if (wrapper) wrapper.appendChild(box);
    }
    function f(v) { return (typeof v === 'number') ? v.toFixed(1) : String(v); }
    var tilted = (event.alpha !== null && event.beta !== null && event.gamma !== null)
        ? compassHeadingFromEuler(event.alpha, event.beta, event.gamma) : null;
    box.textContent =
        'event: ' + event.type + '\n' +
        'absolute: ' + event.absolute + '\n' +
        'alpha: ' + f(event.alpha) + '\n' +
        'beta: ' + f(event.beta) + '\n' +
        'gamma: ' + f(event.gamma) + '\n' +
        'webkitHeading: ' + f(event.webkitCompassHeading) + '\n' +
        'screen angle: ' + ((window.screen && screen.orientation && screen.orientation.angle) || 0) + '\n' +
        'heading (360-alpha): ' + f(heading) + '\n' +
        'heading (tilt formula): ' + f(tilted) + '\n' +
        'qibla bearing: ' + f(qiblaBearing);
}
function handleOrientation(event) {
    // সেকশন বন্ধ থাকলে সেন্সর শোনা বন্ধ করে দিই (ব্যাটারি বাঁচাতে)
    var sec = document.getElementById('qibla-section');
    if (!sec || sec.style.display !== 'block') {
        stopCompassListener();
        return;
    }

    // অ্যান্ড্রয়েডে absolute ইভেন্ট এলে সাধারণ ইভেন্ট বাদ (সেটা উত্তরের সাপেক্ষে নয়)
        if (event.type === "deviceorientationabsolute") {
        if (event.alpha !== null && event.alpha !== undefined) qiblaGotAbsolute = true;
    } else if (qiblaGotAbsolute) {
        return;
    }

    var heading = null;
    if (typeof event.webkitCompassHeading === "number") {
        heading = event.webkitCompassHeading;
    } else if (event.alpha !== null && event.alpha !== undefined) {
        // সাধারণ deviceorientation অ্যান্ড্রয়েডে উত্তরের সাপেক্ষে নয়, তাই শুধু absolute বা iOS-এ ব্যবহার
        if (event.type !== "deviceorientationabsolute" && !event.absolute) {
            return;
        }
                heading = (360 - event.alpha) % 360;
    }

    if (heading === null || isNaN(heading)) return;

    // স্ক্রিন ঘুরানো থাকলে সংশোধন
    if (window.screen && screen.orientation && typeof screen.orientation.angle === "number") {
    heading = (heading + screen.orientation.angle) % 360;
    }

    if (location.search.indexOf('qdebug') !== -1) showQiblaDebug(event, heading);

    // কাঁপুনি কমাতে মসৃণ করা (৩৬০°/০° সীমা ঠিক রেখে)
    if (qiblaSmoothHeading === null) {
        qiblaSmoothHeading = heading;
        qiblaDialAngle = heading;
    } else {
        var delta = ((heading - qiblaSmoothHeading + 540) % 360) - 180;
        qiblaSmoothHeading = (qiblaSmoothHeading + delta * 0.25 + 360) % 360;
        qiblaDialAngle += delta * 0.25; // ধারাবাহিক কোণ, ৩৬০ থেকে ০-তে লাফ দেয় না
    }
    heading = qiblaSmoothHeading;

    var dial = document.getElementById('compass-dial');
    var ring = document.getElementById('compass-ring');
    var badge = document.getElementById('qibla-match-badge');

    if (dial) {
        dial.style.transform = "rotate(" + (-qiblaDialAngle) + "deg)";
    }

    var diff = Math.abs(((heading - qiblaBearing + 540) % 360) - 180);
    if (diff <= 4) {
        if (ring) ring.classList.add('aligned');
        if (badge) {
            badge.classList.add('aligned');
            badge.innerText = "✓ আপনার ফোনের মাথা এখন কিবলার দিকে";
        }
        if (!qiblaVibrated && navigator.vibrate) {
            navigator.vibrate(100);
            qiblaVibrated = true;
        }
    } else {
        if (ring) ring.classList.remove('aligned');
        if (badge) {
            badge.classList.remove('aligned');
            badge.innerText = "🕋 কাবা আইকনের তীর সবসময় কিবলার দিক নির্দেশ করছে";
        }
        qiblaVibrated = false;
    }
}

// ৩. লাইভ এমসিকিউ কুইজ (Google Sheet নিয়ন্ত্রিত)
var QUIZ_SHEET_ID = "2PACX-1vRK-K0CoDs4UH7rOcKNmzt49v19NQqc2rbLnO3mnP3rwrjz1xnNlFTO0ia7_PJBzpfXq7GjbtwlGdbh";

var allQuizBank = [];
var activeQuizQuestions = [];
var userQuizAnswers = {};
var quizTimerInterval = null;
var quizSecondsLeft = 0;
var quizStudentName = "";
var quizSelectedCategory = "";
var quizIsSubmitted = false;
var QUIZ_SECONDS_PER_QUESTION = 15;
var lastQuizResult = null;

function buildQuizCsvUrl(gid) {
    var path = "/spreadsheets/d/e/" + QUIZ_SHEET_ID + "/pub";
    var url = new URL(path, "https://" + "docs." + "google." + "com");
    url.searchParams.set("gid", gid);
    url.searchParams.set("single", "true");
    url.searchParams.set("output", "csv");
    url.searchParams.set("t", Date.now().toString());
    return url.toString();
}

function toggleQuiz() {
    var sec = document.getElementById('quiz-section');
    if (!sec) return;
    if (sec.style.display === 'block') {
        sec.style.display = 'none';
    } else {
        closeOtherBoxes('quiz-section');
        sec.style.display = 'block';
        sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
        initLiveQuizGate();
    }
}

function parseCsvRows(csvText) {
    return parseCsv(csvText);
}

async function initLiveQuizGate() {
    var box = document.getElementById('quiz-main-container');
    if (!box) return;
    clearInterval(quizTimerInterval);
    box.innerHTML = "<p style='text-align:center; color:#e67e22; font-size:17px;'>⏳ লাইভ কুইজের অবস্থা যাচাই করা হচ্ছে...</p>";

    try {
        var ctrlRes = await fetch(buildQuizCsvUrl("470246912"));
        var ctrlText = await ctrlRes.text();
        var ctrlRows = parseCsvRows(ctrlText);

        var quizStatus = "OFF";
        var questionLimit = 10;

        ctrlRows.forEach(function(r) {
            var key = (r[0] || "").toLowerCase();
            var val = (r[1] || "").trim();
            if (key === "status") quizStatus = val.toUpperCase();
            if (key === "questioncount") questionLimit = parseInt(val, 10) || 10;
        });

        if (quizStatus !== "ON") {
            box.innerHTML = '<div class="quiz-setup-card">' +
                '<div style="font-size:42px; margin-bottom:10px;">⏳</div>' +
                '<h3 style="color:#2c3e50; margin-bottom:8px;">পরবর্তী লাইভ কুইজ এখনো শুরু হয়নি</h3>' +
                '<p style="color:#666666;">উস্তাদ/শিক্ষক ক্লাস চলাকালীন কুইজ চালু করলে এখানে পরীক্ষার প্রশ্ন চলে আসবে।</p>' +
                '<button onclick="initLiveQuizGate()" class="quiz-start-btn" style="margin-top:14px; background:#008080;">🔄 পুনরায় চেক করুন</button>' +
            '</div>';
            return;
        }

        var qRes = await fetch(buildQuizCsvUrl("0"));
        var qText = await qRes.text();
        var qRows = parseCsvRows(qText).slice(1);

        allQuizBank = [];
        var categories = [];

        qRows.forEach(function(r) {
            var cat = r[0] || "সাধারণ";
            var q = r[1] || "";
            var optA = r[2] || "";
            var optB = r[3] || "";
            var optC = r[4] || "";
            var optD = r[5] || "";
            var ans = (r[6] || "").trim().toUpperCase();
            var exp = r[7] || "";
            var isActive = (r[8] || "").trim().toUpperCase();

            if (q && optA && optB && ans && isActive === "YES") {
                allQuizBank.push({ category: cat, question: q, options: { A: optA, B: optB, C: optC, D: optD }, answer: ans, explanation: exp });
                if (categories.indexOf(cat) === -1) categories.push(cat);
            }
        });

        if (allQuizBank.length === 0) {
            box.innerHTML = "<p style='text-align:center; color:#e67e22; font-weight:bold;'>বর্তমানে কোনো প্রশ্ন সক্রিয় (YES) করা নেই।</p>";
            return;
        }

        var totalSecondsAll = questionLimit * QUIZ_SECONDS_PER_QUESTION;
        var totalMinutes = Math.floor(totalSecondsAll / 60);
        var totalRemSeconds = totalSecondsAll % 60;
        var totalTimeText = totalMinutes + ' মিনিট' + (totalRemSeconds ? ' ' + totalRemSeconds + ' সেকেন্ড' : '');
        var catOptionsHtml = '<option value="ALL">সকল বিষয় মিলিয়ে (Mix Quiz)</option>';
        categories.forEach(function(c) {
             catOptionsHtml += '<option value="' + escapeHtml(c) + '">' + escapeHtml(c) + '</option>';
        });

        box.innerHTML = '<div class="quiz-setup-card">' +
            '<span style="background:#d4efdf; color:#1e8449; padding:5px 14px; border-radius:20px; font-weight:bold; font-size:14px;">🟢 লাইভ কুইজ এখন চলছে!</span>' +
            '<h3 style="margin-top:12px; color:#2c3e50;">পরীক্ষার নিয়মাবলি</h3>' +
                        '<p style="color:#555; font-size:15px;">মোট প্রশ্ন: <strong>' + questionLimit + 'টি</strong> | মোট সময়: <strong>' + totalTimeText + '</strong> (প্রতি প্রশ্নে ' + QUIZ_SECONDS_PER_QUESTION + ' সেকেন্ড)<br>⚠️ একবার উত্তর সিলেক্ট করলে প্রশ্নটি লক হয়ে যাবে এবং পরিবর্তন করা যাবে না।</p>' +
            '<div class="quiz-input-group">' +
                '<input type="text" id="quiz-student-name" placeholder="আপনার পূর্ণ নাম লিখুন (যেমন: রাশেদ)">' +
                '<select id="quiz-category-select">' + catOptionsHtml + '</select>' +
                '<button onclick="startLiveQuiz(' + questionLimit + ')" class="quiz-start-btn">কুইজ শুরু করুন ▶</button>' +
            '</div>' +
        '</div>';

    } catch (e) {
        box.innerHTML = "<p style='text-align:center; color:red;'>কুইজ লোড করতে সমস্যা হচ্ছে, ইন্টারনেট সংযোগ চেক করুন।</p>";
    }
}

function startLiveQuiz(questionLimit) {
    var nameInput = document.getElementById('quiz-student-name').value.trim();
    if (!nameInput) {
        alert("দয়া করে কুইজ শুরু করার আগে আপনার নাম লিখুন!");
        return;
    }

    quizStudentName = nameInput;
    quizSelectedCategory = document.getElementById('quiz-category-select').value;
    userQuizAnswers = {};
    quizIsSubmitted = false;

    var filtered = quizSelectedCategory === "ALL" ? allQuizBank.slice() : allQuizBank.filter(function(item) { return item.category === quizSelectedCategory; });
    if (filtered.length === 0) filtered = allQuizBank.slice();

    filtered.sort(function() { return 0.5 - Math.random(); });
    activeQuizQuestions = filtered.slice(0, questionLimit);

    quizSecondsLeft = activeQuizQuestions.length * QUIZ_SECONDS_PER_QUESTION;
    renderActiveQuizQuestions();
    startQuizCountdown();
}

function renderActiveQuizQuestions() {
    var box = document.getElementById('quiz-main-container');
    
    var html = '<div id="quiz-floating-timer" style="position: fixed; top: 12px; left: 50%; transform: translateX(-50%); width: 92%; max-width: 720px; z-index: 9999; background: #2c3e50; color: #ffffff; padding: 12px 18px; border-radius: 10px; display: flex; justify-content: space-between; align-items: center; box-shadow: 0 6px 20px rgba(0,0,0,0.25); font-weight: bold;">' +
        '<span style="font-size: 15px;">👤 ' + escapeHtml(quizStudentName) + ' (' + escapeHtml(quizSelectedCategory === "ALL" ? "সকল বিষয়" : quizSelectedCategory) + ')</span>' +
        '<span class="quiz-timer-badge" id="quiz-timer-display" style="background: #e74c3c; color: #ffffff; padding: 5px 14px; border-radius: 20px; font-size: 16px;">⏱️ 05:00</span>' +
    '</div>' +
    '<div style="height: 55px;"></div>';

    activeQuizQuestions.forEach(function(qObj, idx) {
        html += '<div class="quiz-q-card" id="q-card-' + idx + '" style="background:#ffffff; border:1px solid #e0e0e0; border-radius:10px; padding:18px; margin-bottom:16px; text-align:left; box-shadow:0 2px 8px rgba(0,0,0,0.03);">' +
            '<div class="quiz-q-title" style="font-size:18px; font-weight:bold; color:#2c3e50; margin-bottom:12px;">' + (idx + 1) + '. ' + escapeHtmlMultiline(qObj.question) + '</div>' +
            '<div class="quiz-opt-list" style="display:flex; flex-direction:column; gap:8px;">';

        ["A", "B", "C", "D"].forEach(function(optKey) {
            if (qObj.options[optKey]) {
                html += '<button class="quiz-opt-btn" id="opt-' + idx + '-' + optKey + '" onclick="selectAndLockOption(' + idx + ', \'' + optKey + '\')">' +
                '<strong>' + optKey + '.</strong> ' + escapeHtml(qObj.options[optKey]) +
                '</button>';
            }
        });

        html += '</div></div>';
    });

    html += '<div style="text-align:center; margin: 20px 0;">' +
        '<button onclick="finishAndGradeQuiz(false)" class="quiz-start-btn" style="background:#27ae60; color:#ffffff; border:none; padding:13px 28px; border-radius:8px; font-size:18px; font-weight:bold; cursor:pointer;">✓ কুইজ জমা দিন (Submit)</button>' +
    '</div>';

    box.innerHTML = html;
    updateQuizTimerUI();
}

function selectAndLockOption(qIndex, chosenOpt) {
    if (quizIsSubmitted || userQuizAnswers.hasOwnProperty(qIndex)) return;

    userQuizAnswers[qIndex] = chosenOpt;

    ["A", "B", "C", "D"].forEach(function(key) {
        var btn = document.getElementById("opt-" + qIndex + "-" + key);
        if (btn) {
            btn.disabled = true;
            if (key === chosenOpt) {
                btn.classList.add("silent-selected");
            }
        }
    });
}

function startQuizCountdown() {
    clearInterval(quizTimerInterval);
    quizTimerInterval = setInterval(function() {
        quizSecondsLeft--;
        updateQuizTimerUI();
        if (quizSecondsLeft <= 0) {
            clearInterval(quizTimerInterval);
            finishAndGradeQuiz(true);
        }
    }, 1000);
}

function updateQuizTimerUI() {
    var el = document.getElementById('quiz-timer-display');
    if (!el) return;
    var mins = Math.floor(quizSecondsLeft / 60);
    var secs = quizSecondsLeft % 60;
    el.innerText = "⏱️ " + (mins < 10 ? "0" + mins : mins) + ":" + (secs < 10 ? "0" + secs : secs);
}

function shareLastQuizResult() {
    if (!lastQuizResult) return;
    shareQuizOnWhatsApp(
        lastQuizResult.name,
        lastQuizResult.score,
        lastQuizResult.total,
        lastQuizResult.percent,
        lastQuizResult.category
    );
}

function shareQuizOnWhatsApp(studentName, score, total, percent, category) {
    var catName = (category === "ALL") ? "সকল বিষয়" : category;
    var siteLink = ["https:/", "quranerpakhi.github.io"].join("/");
    var shareMsg = "🕌 *কুরআনের পাখি — লাইভ কুইজ ফলাফল*\n\n" +
        "👤 *শিক্ষার্থীর নাম:* " + studentName + "\n" +
        "📚 *বিষয়:* " + catName + "\n" +
        "🏆 *প্রাপ্ত স্কোর:* " + score + " / " + total + " (" + percent + "%)\n\n" +
        "আপনিও আরবী ভাষা শিখতে ও কুইজে অংশ নিতে ভিজিট করুন:\n" + siteLink;

    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(shareMsg).catch(function() {});
    }

    if (navigator.share) {
        navigator.share({
            title: "কুরআনের পাখি — লাইভ কুইজ ফলাফল",
            text: shareMsg
        }).catch(function() {
            openWhatsAppDirect(shareMsg);
        });
    } else {
        openWhatsAppDirect(shareMsg);
    }
}

function openWhatsAppDirect(text) {
    var waScheme = ["whatsapp:/", "send?text="].join("/") + encodeURIComponent(text);
    window.location.href = waScheme;
}

function openClassWhatsAppGroup() {
    var groupUrl = ["https:/", "chat.whatsapp.com", "K1eiIiJnGeqEn4paXn0FZ6"].join("/");
    window.location.href = groupUrl;
}

function finishAndGradeQuiz(isTimeUp) {
    if (quizIsSubmitted) return;
    quizIsSubmitted = true;
    clearInterval(quizTimerInterval);

    var score = 0;
    var total = activeQuizQuestions.length;

    activeQuizQuestions.forEach(function(qObj, idx) {
        if (userQuizAnswers[idx] === qObj.answer) {
            score++;
        }
    });

    var percent = Math.round((score / total) * 100);
    var greetingTitle = percent >= 80 ? "মাশাআল্লাহ, অসাধারণ ফলাফল!" : (percent >= 50 ? "আলহামদুলিল্লাহ, ভালো চেষ্টা!" : "বারাকাল্লাহু ফীক, আরও অনুশীলন করুন!");
        lastQuizResult = {
        name: quizStudentName,
        score: score,
        total: total,
        percent: percent,
        category: quizSelectedCategory
    };

    var box = document.getElementById('quiz-main-container');
    var html = "";

    if (isTimeUp) {
        html += '<div style="background:#fadbd8; color:#78281f; padding:12px; border-radius:8px; margin-bottom:15px; font-weight:bold; text-align:center;">⏰ নির্ধারিত সময় শেষ হয়ে গেছে! আপনার উত্তরগুলো স্বয়ংক্রিয়ভাবে লক ও জমা নেওয়া হয়েছে।</div>';
    }

    html += '<div class="congrats-card" style="background: linear-gradient(135deg, #008080, #16a085); color: #ffffff; border-radius: 16px; padding: 28px 20px; text-align: center; margin-bottom: 24px; box-shadow: 0 10px 25px rgba(0, 128, 128, 0.25); border: 4px solid #f1c40f;">' +
        '<div style="font-size:15px; opacity:0.95; margin-bottom:6px;">🕌 কুরআনের পাখি — লাইভ কুইজ ফলাফল</div>' +
        '<h3 style="font-size:24px; margin:8px 0; color:#ffffff;">' + greetingTitle + '</h3>' +
        '<p style="font-size:20px; margin:8px 0; color:#ffffff;"><strong>' + escapeHtml(quizStudentName) + '</strong>! আপনার স্কোর</p>' +
        '<div class="congrats-score-circle" style="background:#ffffff; color:#008080; display:inline-block; padding:12px 28px; border-radius:30px; font-size:26px; font-weight:800; margin:12px 0; box-shadow:0 4px 10px rgba(0,0,0,0.15);">' + score + ' / ' + total + ' (' + percent + '%)</div>' +
        '<div style="font-size:15px; margin-top:8px; color:#ffffff;">বিষয়: ' + escapeHtml(quizSelectedCategory === "ALL" ? "সকল বিষয়" : quizSelectedCategory) + '</div>' +
        '<div style="margin-top:16px; display:flex; gap:10px; justify-content:center; flex-wrap:wrap;">' +
            '<button onclick="shareLastQuizResult()" style="background:#25D366; color:#ffffff; border:2px solid #ffffff; padding:10px 20px; border-radius:25px; font-size:15px; font-weight:bold; cursor:pointer; box-shadow:0 4px 12px rgba(0,0,0,0.2);">📤 ফলাফল শেয়ার করুন (WhatsApp)</button>' +
            '<button onclick="openClassWhatsAppGroup()" style="background:#128C7E; color:#ffffff; border:2px solid #ffffff; padding:10px 18px; border-radius:25px; font-size:14px; font-weight:bold; cursor:pointer; box-shadow:0 4px 12px rgba(0,0,0,0.2);">👥 ক্লাস গ্রুপে যান</button>' +
        '</div>' +
    '</div>';

    html += '<h3 style="text-align:left; color:#2c3e50; margin-bottom:14px; font-size:19px;">📋 উত্তরপত্র ও ব্যাখ্যা (Review):</h3>';

    activeQuizQuestions.forEach(function(qObj, idx) {
        var userChoice = userQuizAnswers[idx] || "উত্তর দেওয়া হয়নি";
        html += '<div class="quiz-q-card" style="background:#ffffff; border:1px solid #e0e0e0; border-radius:10px; padding:18px; margin-bottom:16px; text-align:left; box-shadow:0 2px 8px rgba(0,0,0,0.04);">' +
            '<div class="quiz-q-title" style="font-size:18px; font-weight:bold; color:#2c3e50; margin-bottom:12px;">' + (idx + 1) + '. ' + escapeHtmlMultiline(qObj.question) + '</div>' +
            '<div class="quiz-opt-list" style="display:flex; flex-direction:column; gap:8px;">';

        ["A", "B", "C", "D"].forEach(function(optKey) {
            if (qObj.options[optKey]) {
                var btnClass = "quiz-opt-btn";
                var badgeText = "";
                var extraStyle = "background:#f8f9fa; border:2px solid #dee2e6; border-radius:8px; padding:11px 15px; text-align:left; font-size:16px; color:#333333; width:100%; display:block;";

                if (optKey === qObj.answer) {
                    btnClass += " review-correct";
                    badgeText = " ✅ (সঠিক উত্তর)";
                    extraStyle = "background:#d4efdf; border:2px solid #27ae60; border-radius:8px; padding:11px 15px; text-align:left; font-size:16px; color:#145a32; font-weight:bold; width:100%; display:block;";
                } else if (optKey === userChoice && userChoice !== qObj.answer) {
                    btnClass += " review-wrong";
                    badgeText = " ❌ (আপনার উত্তর)";
                    extraStyle = "background:#fadbd8; border:2px solid #e74c3c; border-radius:8px; padding:11px 15px; text-align:left; font-size:16px; color:#78281f; font-weight:bold; width:100%; display:block;";
                }

                html += '<button class="' + btnClass + '" style="' + extraStyle + '" disabled>' +
                        '<strong>' + optKey + '.</strong> ' + escapeHtml(qObj.options[optKey]) + badgeText +
                '</button>';
            }
        });

        html += '</div>';
        if (qObj.explanation) {
            html += '<div class="quiz-explanation-box" style="margin-top:10px; padding:10px 14px; background:#fef9e7; border-left:4px solid #f1c40f; border-radius:6px; font-size:14px; color:#555555;">💡  <strong>ব্যাখ্যা:</strong> ' + escapeHtmlMultiline(qObj.explanation) + '</div>';
        }
        html += '</div>';
    });

    html += '<div style="text-align:center; margin:20px 0;">' +
        '<button onclick="initLiveQuizGate()" class="quiz-start-btn" style="background:#008080; color:#ffffff; border:none; padding:12px 26px; border-radius:8px; font-size:16px; font-weight:bold; cursor:pointer;">🔄 হোমে ফিরে যান</button>' +
    '</div>';

    box.innerHTML = html;
    box.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// ৪. আরবী ও ইংরেজি সংখ্যা সুইচসহ ক্লাসিক ৯×৯ সুডোকু গেম (Auto-Save সহ)
var sdkSolution = [];
var sdkUserGrid = [];
var sdkGivenGrid = [];
var sdkNotesGrid = [];
var sdkSelected = { r: -1, c: -1 };
var sdkMistakes = 0;
var sdkHintsLeft = 2;
var sdkNotesMode = false;
var sdkUseArabic = false;
var sdkTimerInt = null;
var sdkSeconds = 0;
var sdkGameOver = false;
var sdkPaused = false;

var ARABIC_DIGITS = ["", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];
var SUDOKU_STORAGE_KEY = "quraner_pakhi_sudoku_save_v1";
var SUDOKU_BEST_KEY = "quraner_pakhi_sudoku_best_v1";

function getSudokuBest() {
    try {
        return JSON.parse(localStorage.getItem(SUDOKU_BEST_KEY)) || {};
    } catch (e) {
        return {};
    }
}

function formatSdkTime(sec) {
    var m = Math.floor(sec / 60);
    var s = sec % 60;
    return (m < 10 ? "0" + m : m) + ":" + (s < 10 ? "0" + s : s);
}

// সেরা সময়ের সারি দেখানো
function renderSudokuBest() {
    var el = document.getElementById('sudoku-best-bar');
    if (!el) return;
    var best = getSudokuBest();
    function t(level) { return best[level] ? formatSdkTime(best[level]) : "--:--"; }
    el.innerHTML = '🏆 সেরা সময়: সহজ <strong>' + t('easy') + '</strong> | মাঝারি <strong>' +
        t('medium') + '</strong> | কঠিন <strong>' + t('hard') + '</strong>';
}

// জিতলে সময় রেকর্ড করা; নতুন রেকর্ড হলে true ফেরত দেয়
function recordSudokuBest(level, seconds) {
    var best = getSudokuBest();
    var isRecord = !best[level] || seconds < best[level];
    if (isRecord) {
        best[level] = seconds;
        try {
            localStorage.setItem(SUDOKU_BEST_KEY, JSON.stringify(best));
        } catch (e) {}
    }
    return isRecord;
}
function formatSdkDigit(n) {
    if (!n || n === 0) return "";
    return sdkUseArabic ? ARABIC_DIGITS[n] : n.toString();
}

function saveSudokuState() {
    // খেলা এখনো লোড না হলে কিছু করব না, আগের সেভ করা খেলা মুছব না
    if (sdkSolution.length === 0) return;

    // শুধু শেষ হয়ে যাওয়া (জয় বা ৩ ভুল) খেলার সেভ মুছব
    if (sdkGameOver) {
        localStorage.removeItem(SUDOKU_STORAGE_KEY);
        return;
    }
    var levelEl = document.getElementById('sudoku-level');
    var state = {
        solution: sdkSolution,
        userGrid: sdkUserGrid,
        givenGrid: sdkGivenGrid,
        notesGrid: sdkNotesGrid,
        mistakes: sdkMistakes,
        hintsLeft: sdkHintsLeft,
        useArabic: sdkUseArabic,
        seconds: sdkSeconds,
        level: levelEl ? levelEl.value : 'easy'
    };
    try {
        localStorage.setItem(SUDOKU_STORAGE_KEY, JSON.stringify(state));
    } catch (e) {}
}

function loadSavedSudokuState() {
    try {
        var raw = localStorage.getItem(SUDOKU_STORAGE_KEY);
        if (!raw) return false;
        var state = JSON.parse(raw);
        if (!state || !state.solution || state.solution.length !== 9) return false;

        // আগের সেভ করা খেলায় একাধিক সমাধান থাকলে সেটি বাদ দিয়ে নতুন খেলা শুরু হবে
        var savedPuzzle = state.solution.map(function(row, r) {
            return row.map(function(v, c) { return state.givenGrid[r][c] ? v : 0; });
        });
        if (countSudokuSolutions(savedPuzzle) !== 1) return false;

        sdkSolution = state.solution;
        sdkUserGrid = state.userGrid;
        sdkGivenGrid = state.givenGrid;
        sdkNotesGrid = state.notesGrid;
        sdkMistakes = state.mistakes || 0;
        sdkHintsLeft = (state.hintsLeft !== undefined) ? state.hintsLeft : 2;
        sdkUseArabic = !!state.useArabic;
        sdkSeconds = state.seconds || 0;
        sdkSelected = { r: -1, c: -1 };
        sdkGameOver = false;
        sdkPaused = false;

        var levelEl = document.getElementById('sudoku-level');
        if (levelEl && state.level) levelEl.value = state.level;

        var numBtn = document.getElementById('sudoku-num-toggle');
        if (numBtn) numBtn.innerText = sdkUseArabic ? "সংখ্যা: আরবী (١-٩)" : "সংখ্যা: ইংরেজি (1-9)";

        var hintBtn = document.getElementById('sudoku-hint-btn');
        if (hintBtn) hintBtn.innerText = "💡 হিন্ট (" + sdkHintsLeft + ")";

        var board = document.getElementById('sudoku-board');
        if (board) {
            board.style.opacity = "1";
            board.style.pointerEvents = "auto";
        }

        document.getElementById('sudoku-message-box').innerHTML = "";
        updateSudokuMistakeUI();
        renderSudokuBoard();
        renderSudokuNumpad();
        updateSudokuTimerDisplay();
        runSudokuTimer();
        return true;
    } catch (e) {
        return false;
    }
}

function updateSudokuTimerDisplay() {
    var m = Math.floor(sdkSeconds / 60);
    var s = sdkSeconds % 60;
    var tEl = document.getElementById('sudoku-timer');
    if (tEl) {
        tEl.innerHTML = '⏱️ ' + (m < 10 ? "0" + m : m) + ':' + (s < 10 ? "0" + s : s) +
            ' <button onclick="toggleSudokuPause()" style="margin-left:6px; background:#008080; color:#ffffff; border:none; border-radius:4px; padding:2px 7px; font-size:12px; cursor:pointer;">' + (sdkPaused ? '▶️' : '⏸️') + '</button>';
    }
}

function runSudokuTimer() {
    clearInterval(sdkTimerInt);
    updateSudokuTimerDisplay();
    sdkTimerInt = setInterval(function() {
        if (!sdkGameOver && !sdkPaused) {
            sdkSeconds++;
            updateSudokuTimerDisplay();
            if (sdkSeconds % 5 === 0) {
                saveSudokuState();
            }
        }
    }, 1000);
}

function toggleSudokuPause() {
    if (sdkGameOver) return;
    sdkPaused = !sdkPaused;
    saveSudokuState();
    updateSudokuTimerDisplay();

    var board = document.getElementById('sudoku-board');
    if (!board) return;

    var oldOverlay = document.getElementById('sudoku-pause-overlay');
    if (oldOverlay) oldOverlay.remove();

    if (sdkPaused) {
        board.style.position = "relative";
        var overlay = document.createElement('div');
        overlay.id = 'sudoku-pause-overlay';
        overlay.style.cssText = 'position:absolute; top:0; left:0; width:100%; height:100%; background:#008080; color:#ffffff; display:flex; flex-direction:column; align-items:center; justify-content:center; z-index:50; font-size:18px; font-weight:bold; cursor:pointer;';
        overlay.innerHTML = '<div style="font-size:38px; margin-bottom:8px;">⏸️</div><div>খেলা বিরতিতে আছে</div><div style="font-size:13px; font-weight:normal; margin-top:6px; opacity:0.9;">আবার শুরু করতে এখানে বা ▶️ বাটনে চাপুন</div>';
        overlay.onclick = toggleSudokuPause;
        board.appendChild(overlay);
    }
}

function toggleSudoku() {
    var sec = document.getElementById('sudoku-section');
    if (!sec) return;
    if (sec.style.display === 'block') {
        sec.style.display = 'none';
        saveSudokuState();
        clearInterval(sdkTimerInt);
    } else {
        closeOtherBoxes('sudoku-section');
        sec.style.display = 'block';
        renderSudokuBest();
        sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
        if (sdkSolution.length === 0) {
            if (!loadSavedSudokuState()) {
                startNewSudoku();
            }
        } else if (!sdkGameOver) {
            sdkPaused = false;
            var oldOverlay = document.getElementById('sudoku-pause-overlay');
            if (oldOverlay) oldOverlay.remove();
            runSudokuTimer();
        }
    }
}

function toggleSudokuNumerals() {
    sdkUseArabic = !sdkUseArabic;
    var btn = document.getElementById('sudoku-num-toggle');
    if (btn) {
        btn.innerText = sdkUseArabic ? "সংখ্যা: আরবী (١-٩)" : "সংখ্যা: ইংরেজি (1-9)";
    }
    saveSudokuState();
    renderSudokuBoard();
    renderSudokuNumpad();
}

function toggleSudokuNotes() {
    sdkNotesMode = !sdkNotesMode;
    var btn = document.getElementById('sudoku-notes-btn');
    if (btn) {
        btn.classList.toggle('active-note', sdkNotesMode);
        btn.innerText = sdkNotesMode ? "✏️ পেন্সিল নোট: ON" : "✏️ পেন্সিল নোট: OFF";
    }
}

function generateValidSudokuBoard() {
    var grid = Array.from({ length: 9 }, function() { return Array(9).fill(0); });

    function isSafe(r, c, num) {
        for (var i = 0; i < 9; i++) {
            if (grid[r][i] === num || grid[i][c] === num) return false;
        }
        var sr = Math.floor(r / 3) * 3;
        var sc = Math.floor(c / 3) * 3;
        for (var rr = 0; rr < 3; rr++) {
            for (var cc = 0; cc < 3; cc++) {
                if (grid[sr + rr][sc + cc] === num) return false;
            }
        }
        return true;
    }

    function solve(r, c) {
        if (r === 9) return true;
        var nextR = (c === 8) ? r + 1 : r;
        var nextC = (c === 8) ? 0 : c + 1;
        var nums = [1, 2, 3, 4, 5, 6, 7, 8, 9].sort(function() { return 0.5 - Math.random(); });
        for (var i = 0; i < 9; i++) {
            var n = nums[i];
            if (isSafe(r, c, n)) {
                grid[r][c] = n;
                if (solve(nextR, nextC)) return true;
                grid[r][c] = 0;
            }
        }
        return false;
    }

    solve(0, 0);
    return grid;
}

// ধাঁধার কয়টি সমাধান আছে গোনে (২টি পেলেই থেমে যায়)
function countSudokuSolutions(grid) {
    var g = grid.map(function(row) { return row.slice(); });
    var rows = Array(9).fill(0), cols = Array(9).fill(0), boxes = Array(9).fill(0);

    for (var r = 0; r < 9; r++) {
        for (var c = 0; c < 9; c++) {
            if (!g[r][c]) continue;
            var bit = 1 << g[r][c];
            var b = Math.floor(r / 3) * 3 + Math.floor(c / 3);
            if ((rows[r] | cols[c] | boxes[b]) & bit) return 0;
            rows[r] |= bit;
            cols[c] |= bit;
            boxes[b] |= bit;
        }
    }

    var found = 0;

    function search() {
        // যে ফাঁকা ঘরে সম্ভাব্য সংখ্যা সবচেয়ে কম, সেটি আগে ভরি
        var bestR = -1, bestC = -1, bestMask = 0, bestCount = 10;
        for (var r = 0; r < 9; r++) {
            for (var c = 0; c < 9; c++) {
                if (g[r][c]) continue;
                var mask = 0x3FE & ~(rows[r] | cols[c] | boxes[Math.floor(r / 3) * 3 + Math.floor(c / 3)]);
                var count = 0;
                for (var m = mask; m; m &= m - 1) count++;
                if (count === 0) return;
                if (count < bestCount) {
                    bestR = r; bestC = c; bestMask = mask; bestCount = count;
                }
            }
        }

        if (bestR === -1) { found++; return; }

        var box = Math.floor(bestR / 3) * 3 + Math.floor(bestC / 3);
        for (var n = 1; n <= 9 && found < 2; n++) {
            var bit = 1 << n;
            if (!(bestMask & bit)) continue;
            g[bestR][bestC] = n;
            rows[bestR] |= bit; cols[bestC] |= bit; boxes[box] |= bit;
            search();
            g[bestR][bestC] = 0;
            rows[bestR] &= ~bit; cols[bestC] &= ~bit; boxes[box] &= ~bit;
        }
    }

    search();
    return found;
}

// এমনভাবে ঘর ফাঁকা করে, যাতে ধাঁধার সমাধান সবসময় একটিই থাকে
function makeSudokuPuzzle(solution, blanks) {
    var best = null, bestRemoved = -1;

    for (var attempt = 0; attempt < 20 && bestRemoved < blanks; attempt++) {
        var puzzle = solution.map(function(row) { return row.slice(); });
        var cells = [];
        for (var i = 0; i < 81; i++) cells.push(i);
        for (var k = 80; k > 0; k--) {
            var j = Math.floor(Math.random() * (k + 1));
            var tmp = cells[k]; cells[k] = cells[j]; cells[j] = tmp;
        }

        var removed = 0;
        for (var x = 0; x < 81 && removed < blanks; x++) {
            var r = Math.floor(cells[x] / 9), c = cells[x] % 9;
            var value = puzzle[r][c];
            puzzle[r][c] = 0;
            if (countSudokuSolutions(puzzle) === 1) removed++;
            else puzzle[r][c] = value;
        }

        if (removed > bestRemoved) {
            best = puzzle;
            bestRemoved = removed;
        }
    }

    return best;
}

function startNewSudoku() {
    localStorage.removeItem(SUDOKU_STORAGE_KEY);
    var level = document.getElementById('sudoku-level') ? document.getElementById('sudoku-level').value : 'easy';
    var blanks = (level === 'easy') ? 34 : ((level === 'medium') ? 44 : 52);

    sdkSolution = generateValidSudokuBoard();
    sdkUserGrid = makeSudokuPuzzle(sdkSolution, blanks);
    sdkGivenGrid = sdkUserGrid.map(function(row) { return row.map(function(v) { return v !== 0; }); });
    sdkNotesGrid = Array.from({ length: 9 }, function() { return Array.from({ length: 9 }, function() { return []; }); });

    sdkSelected = { r: -1, c: -1 };
    sdkMistakes = 0;
    sdkHintsLeft = 2;
    sdkGameOver = false;
    sdkPaused = false;
    sdkSeconds = 0;

    var board = document.getElementById('sudoku-board');
    if (board) {
        board.style.opacity = "1";
        board.style.pointerEvents = "auto";
    }

    document.getElementById('sudoku-message-box').innerHTML = "";
    document.getElementById('sudoku-hint-btn').innerText = "💡 হিন্ট (2)";
    updateSudokuMistakeUI();
    renderSudokuBoard();
    renderSudokuNumpad();
    saveSudokuState();
    runSudokuTimer();
}

function updateSudokuMistakeUI() {
    var el = document.getElementById('sudoku-mistakes');
    if (el) el.innerText = "❌ ভুল: " + sdkMistakes + " / 3";
}

function renderSudokuBoard() {
    var board = document.getElementById('sudoku-board');
    if (!board) return;
    var selectedVal = (sdkSelected.r !== -1) ? sdkUserGrid[sdkSelected.r][sdkSelected.c] : 0;
    var html = "";

    for (var r = 0; r < 9; r++) {
        for (var c = 0; c < 9; c++) {
            var val = sdkUserGrid[r][c];
            var isGiven = sdkGivenGrid[r][c];
            var classes = ["sudoku-cell"];

            if (c === 2 || c === 5) classes.push("border-right-bold");
            if (r === 2 || r === 5) classes.push("border-bottom-bold");
            if (isGiven) classes.push("given");
            if (sdkSelected.r === r && sdkSelected.c === c) classes.push("selected");
            else if (selectedVal !== 0 && val === selectedVal) classes.push("highlight-same");

            if (!isGiven && val !== 0 && val !== sdkSolution[r][c]) {
                classes.push("wrong-val");
            }

            var inner = "";
            if (val !== 0) {
                inner = formatSdkDigit(val);
            } else if (sdkNotesGrid[r][c].length > 0) {
                inner = '<div class="sudoku-notes-mini">';
                for (var n = 1; n <= 9; n++) {
                    inner += '<span>' + (sdkNotesGrid[r][c].indexOf(n) !== -1 ? formatSdkDigit(n) : '') + '</span>';
                }
                inner += '</div>';
            }

            html += '<div class="' + classes.join(" ") + '" onclick="selectSudokuCell(' + r + ', ' + c + ')">' + inner + '</div>';
        }
    }
    board.innerHTML = html;
}

function renderSudokuNumpad() {
    var pad = document.getElementById('sudoku-numpad');
    if (!pad) return;
    var html = "";

    for (var n = 1; n <= 9; n++) {
        var correctCount = 0;
        for (var r = 0; r < 9; r++) {
            for (var c = 0; c < 9; c++) {
                if (sdkUserGrid[r][c] === n && sdkSolution[r][c] === n) {
                    correctCount++;
                }
            }
        }

        var isCompleted = (correctCount >= 9);
        if (isCompleted) {
            html += '<button class="sudoku-num-btn" disabled style="opacity: 0.35; background: #e0e0e0; border-color: #b0b0b0; color: #777777; cursor: not-allowed;">' + formatSdkDigit(n) + '</button>';
        } else {
            html += '<button class="sudoku-num-btn" onclick="inputSudokuNumber(' + n + ')">' + formatSdkDigit(n) + '</button>';
        }
    }
    pad.innerHTML = html;
}

function selectSudokuCell(r, c) {
    if (sdkGameOver) return;
    sdkSelected = { r: r, c: c };
    renderSudokuBoard();
}

function inputSudokuNumber(num) {
    if (sdkGameOver || sdkSelected.r === -1) return;
    var r = sdkSelected.r;
    var c = sdkSelected.c;
    if (sdkGivenGrid[r][c]) return;

    if (sdkNotesMode) {
        if (sdkUserGrid[r][c] !== 0) return;
        var idx = sdkNotesGrid[r][c].indexOf(num);
        if (idx === -1) sdkNotesGrid[r][c].push(num);
        else sdkNotesGrid[r][c].splice(idx, 1);
        saveSudokuState();
        renderSudokuBoard();
        return;
    }

    sdkUserGrid[r][c] = num;
    sdkNotesGrid[r][c] = [];

    if (num !== sdkSolution[r][c]) {
        sdkMistakes++;
        updateSudokuMistakeUI();
        renderSudokuBoard();
        renderSudokuNumpad();

        if (sdkMistakes >= 3) {
            sdkGameOver = true;
            clearInterval(sdkTimerInt);
            localStorage.removeItem(SUDOKU_STORAGE_KEY);
            document.getElementById('sudoku-message-box').innerHTML =
                '<div style="background:#fadbd8; color:#78281f; padding:14px; border-radius:10px; font-weight:bold; margin-top:10px;">' +
                '❌ ৩টি ভুল হয়ে গেছে! গেম ওভার।<br><button onclick="startNewSudoku()" class="sudoku-pill-btn new-game" style="margin-top:8px;">🔄 আবার চেষ্টা করুন</button></div>';
        } else {
            saveSudokuState();
        }
        return;
    }

    saveSudokuState();
    renderSudokuBoard();
    renderSudokuNumpad();
    checkSudokuWin();
}

function eraseSudokuCell() {
    if (sdkGameOver || sdkSelected.r === -1) return;
    var r = sdkSelected.r;
    var c = sdkSelected.c;
    if (sdkGivenGrid[r][c]) return;
    sdkUserGrid[r][c] = 0;
    sdkNotesGrid[r][c] = [];
    saveSudokuState();
    renderSudokuBoard();
    renderSudokuNumpad();
}

function useSudokuHint() {
    if (sdkGameOver || sdkHintsLeft <= 0 || sdkSelected.r === -1) return;
    var r = sdkSelected.r;
    var c = sdkSelected.c;
    if (sdkGivenGrid[r][c] || sdkUserGrid[r][c] === sdkSolution[r][c]) return;

    sdkUserGrid[r][c] = sdkSolution[r][c];
    sdkNotesGrid[r][c] = [];
    sdkHintsLeft--;
    document.getElementById('sudoku-hint-btn').innerText = "💡 হিন্ট (" + sdkHintsLeft + ")";
    saveSudokuState();
    renderSudokuBoard();
    renderSudokuNumpad();
    checkSudokuWin();
}

function checkSudokuWin() {
    for (var r = 0; r < 9; r++) {
        for (var c = 0; c < 9; c++) {
            if (sdkUserGrid[r][c] !== sdkSolution[r][c]) return;
        }
    }
    sdkGameOver = true;
    clearInterval(sdkTimerInt);
    localStorage.removeItem(SUDOKU_STORAGE_KEY);
    var m = Math.floor(sdkSeconds / 60);
    var s = sdkSeconds % 60;
    var timeStr = (m < 10 ? "0" + m : m) + ":" + (s < 10 ? "0" + s : s);
    var levelEl = document.getElementById('sudoku-level');
    var level = levelEl ? levelEl.value : 'easy';
    var prevBest = getSudokuBest()[level];
    var isRecord = recordSudokuBest(level, sdkSeconds);
    renderSudokuBest();
    var recordHtml = isRecord
        ? '<p style="margin:8px 0 0 0; font-size:17px; font-weight:bold; color:#f1c40f;">🏆 নতুন রেকর্ড!</p>'
        : '<p style="margin:8px 0 0 0; font-size:14px;">সেরা সময়: <strong>' + formatSdkTime(prevBest) + '</strong></p>';
    document.getElementById('sudoku-message-box').innerHTML =
        '<div style="background: linear-gradient(135deg, #008080, #16a085); color:#ffffff; padding:18px; border-radius:12px; margin-top:12px; border:3px solid #f1c40f;">' +
        '<h3 style="margin:0 0 6px 0; color:#ffffff;">🎉 মাশাআল্লাহ! সুডোকু সমাধান সম্পন্ন!</h3>' +
        '<p style="margin:0; font-size:16px;">মোট সময় লেগেছে: <strong>' + timeStr + '</strong> | ভুল: <strong>' + sdkMistakes + '/3</strong></p>' +
        recordHtml +
        '<button onclick="startNewSudoku()" style="margin-top:12px; background:#ffffff; color:#008080; border:none; padding:8px 18px; border-radius:20px; font-weight:bold; cursor:pointer;">▶ নতুন সুডোকু খেলুন</button>' +
        '</div>';
}

document.addEventListener("visibilitychange", function() {
    if (document.visibilityState === "hidden") {
        saveSudokuState();
    }
});
window.addEventListener("pagehide", saveSudokuState);
window.addEventListener("beforeunload", saveSudokuState);

document.addEventListener("click", function(e) {
    var btn = e.target.closest(".opt-btn");
    if (!btn) return;

    var onclickAttr = btn.getAttribute("onclick") || "";
    var newSections = ["sarf-section", "qibla-section", "quiz-section", "sudoku-section"];
    var mapFunc = {
        "toggleSarf": "sarf-section",
        "toggleQibla": "qibla-section",
        "toggleQuiz": "quiz-section",
        "toggleSudoku": "sudoku-section"
    };

    var activeTarget = "";
    for (var fn in mapFunc) {
        if (onclickAttr.indexOf(fn) !== -1) {
            activeTarget = mapFunc[fn];
            break;
        }
    }

    newSections.forEach(function(secId) {
        if (secId !== activeTarget) {
            var el = document.getElementById(secId);
            if (el) el.style.display = "none";
            if (secId === "sudoku-section" && typeof sdkTimerInt !== "undefined") {
                if (typeof saveSudokuState === "function") saveSudokuState();
                clearInterval(sdkTimerInt);
            }
        }
    });
});

// ৫. ক্রোম ব্রাউজার ও PWA অ্যাপে ডিসপ্লে অন রাখা (Direct Wake Lock API)
var screenLockObj = null;

async function keepScreenAwakeNow() {
    try {
        if ('wakeLock' in navigator && !screenLockObj) {
            screenLockObj = await navigator.wakeLock.request('screen');
            screenLockObj.addEventListener('release', function() {
                screenLockObj = null;
            });
        }
    } catch (e) {}
}

document.addEventListener("pointerdown", function() {
    var swSec = document.getElementById('stopwatch-section');
    if (swSec && swSec.style.display === "block") {
        keepScreenAwakeNow();
    }
});

document.addEventListener("visibilitychange", function() {
    var swSec = document.getElementById('stopwatch-section');
    if (document.visibilityState === "visible" && swSec && swSec.style.display === "block") {
        keepScreenAwakeNow();
    }
});

// ৬. স্মার্ট কাস্টম "অ্যাপ ইনস্টল করুন" ব্যানার
var deferredInstallPrompt = null;

// ব্যানার লুকায় এবং ফুটারের নিচের বাড়তি জায়গাও সরায়
function hideInstallBanner(banner) {
    if (banner) banner.style.display = 'none';
    document.body.style.paddingBottom = '';
}

function isAppAlreadyInstalled() {
    return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
}

function createCustomInstallBanner() {
    if (isAppAlreadyInstalled() || document.getElementById('kp-install-banner')) return;

    var banner = document.createElement('div');
    banner.id = 'kp-install-banner';
    banner.style.cssText = [
        'position: fixed',
        'bottom: 16px',
        'left: 50%',
        'transform: translateX(-50%)',
        'width: 92%',
        'box-sizing: border-box',
        'max-width: 480px',
        'background: linear-gradient(135deg, #008080, #16a085)',
        'color: #ffffff',
        'padding: 12px 16px',
        'border-radius: 14px',
        'box-shadow: 0 8px 25px rgba(0, 128, 128, 0.35)',
        'border: 2px solid #f1c40f',
        'display: flex',
        'align-items: center',
        'justify-content: space-between',
        'gap: 10px',
        'z-index: 99999',
        'font-family: inherit'
    ].join(';');

    banner.innerHTML =
        '<div style="display:flex; align-items:center; gap:10px; text-align:left;">' +
            '<img src="icon-512.png" alt="Logo" style="width:42px; height:42px; border-radius:10px; background:#ffffff; padding:2px; object-fit:contain;">' +
            '<div>' +
                '<div style="font-weight:bold; font-size:15px; line-height:1.2;">কুরআনের পাখি অ্যাপ</div>' +
                '<div style="font-size:12px; opacity:0.92; margin-top:2px;">দ্রুত ও ফুল-স্ক্রিন ব্যবহারের জন্য ইনস্টল করুন</div>' +
            '</div>' +
        '</div>' +
        '<div style="display:flex; align-items:center; gap:6px; flex-shrink:0;">' +
            '<button id="kp-install-now-btn" style="background:#ffffff; color:#008080; border:none; padding:8px 14px; border-radius:20px; font-size:13px; font-weight:bold; cursor:pointer; box-shadow:0 2px 6px rgba(0,0,0,0.15);">📲 ইনস্টল</button>' +
            '<button id="kp-install-close-btn" title="বন্ধ করুন" style="background:rgba(0,0,0,0.2); color:#ffffff; border:none; width:26px; height:26px; border-radius:50%; font-size:15px; cursor:pointer; display:flex; align-items:center; justify-content:center;">×</button>' +
        '</div>';

        document.body.appendChild(banner);
    // ব্যানারের উচ্চতার সমান জায়গা নিচে রাখি, যাতে ফুটার ঢাকা না পড়ে
    document.body.style.paddingBottom = (banner.offsetHeight + 32) + 'px';

       document.getElementById('kp-install-close-btn').onclick = function() {
        hideInstallBanner(banner);
    };

    document.getElementById('kp-install-now-btn').onclick = async function() {
        if (deferredInstallPrompt) {
            deferredInstallPrompt.prompt();
            var choice = await deferredInstallPrompt.userChoice;
            if (choice.outcome === 'accepted') {
            hideInstallBanner(banner);
            }
            deferredInstallPrompt = null;
        } else {
            var isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent);
            if (isIOS) {
                alert("আইফোনে ইনস্টল করতে নিচের Share (↑) বাটনে ট্যাপ করে 'Add to Home Screen' সিলেক্ট করুন।");
            } else {
                alert("অ্যাপটি ইনস্টল করতে ব্রাউজারের ওপরের ডানপাশের থ্রি-ডট মেনু (⋮) থেকে 'Install app' বা 'Add to Home screen' অপশনে ক্লিক করুন।");
            }
        }
    };
}

window.addEventListener('beforeinstallprompt', function(e) {
    e.preventDefault();
    deferredInstallPrompt = e;
    createCustomInstallBanner();
});

window.addEventListener('load', function() {
    if (!isAppAlreadyInstalled()) {
        setTimeout(createCustomInstallBanner, 2000);
    }
});

window.addEventListener('appinstalled', function() {
    hideInstallBanner(document.getElementById('kp-install-banner'));
    deferredInstallPrompt = null;
});
// ===== সুডোকু: কিবোর্ড সাপোর্ট (পিসির জন্য) =====
document.addEventListener('keydown', function(e) {
    var sec = document.getElementById('sudoku-section');
    if (!sec || sec.style.display !== 'block') return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    // লেখার ঘর বা ড্রপডাউনে থাকলে কিছু করব না
    var tag = e.target && e.target.tagName ? e.target.tagName.toLowerCase() : '';
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || (e.target && e.target.isContentEditable)) return;

    if (typeof sdkGameOver === 'undefined' || sdkGameOver) return;

    var key = e.key;

    // বিরতি (Space)
    if (key === ' ' || key === 'Spacebar') {
        e.preventDefault();
        toggleSudokuPause();
        return;
    }

    if (sdkPaused) return;

    // বাংলা সংখ্যাকে ইংরেজিতে রূপান্তর
    var bnDigits = '০১২৩৪৫৬৭৮৯';
    var bnIndex = bnDigits.indexOf(key);
    if (key.length === 1 && bnIndex !== -1) key = String(bnIndex);

    // নম্বর বসানো
    if (/^[1-9]$/.test(key)) {
        e.preventDefault();
        var n = parseInt(key, 10);
        var done = 0;
        for (var r = 0; r < 9; r++) {
            for (var c = 0; c < 9; c++) {
                if (sdkUserGrid[r][c] === n && sdkSolution[r][c] === n) done++;
            }
        }
        if (done >= 9) return;          // ৯টা পূর্ণ হয়ে গেলে আর বসবে না
        inputSudokuNumber(n);
        return;
    }

    // মুছে ফেলা
    if (key === 'Backspace' || key === 'Delete' || key === '0') {
        e.preventDefault();
        eraseSudokuCell();
        return;
    }

    // তীর চিহ্ন দিয়ে ঘর বদলানো
    var moves = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
    if (moves[key]) {
        e.preventDefault();
        if (sdkSelected.r === -1) {
            selectSudokuCell(0, 0);
            return;
        }
        var nr = Math.max(0, Math.min(8, sdkSelected.r + moves[key][0]));
        var nc = Math.max(0, Math.min(8, sdkSelected.c + moves[key][1]));
        selectSudokuCell(nr, nc);
        return;
    }

    // N = পেন্সিল নোট, H = হিন্ট
    if (key === 'n' || key === 'N') {
        e.preventDefault();
        toggleSudokuNotes();
    } else if (key === 'h' || key === 'H') {
        e.preventDefault();
        useSudokuHint();
    }
});
