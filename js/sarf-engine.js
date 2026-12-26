// ===== নিজস্ব সরফ ইঞ্জিন =====
// অভিধানের হরকতসহ মাযী ও মুযারি থেকে ১৪ সিগাহ তৈরি করে। কোনো সার্ভার বা অনুবাদ লাগে না।
(function (root) {
    var MARK = { '\u064E': 'a', '\u064F': 'u', '\u0650': 'i', '\u0652': 'o' };
    var HARAKA = { a: '\u064E', u: '\u064F', i: '\u0650', o: '\u0652', an: '\u064B' };
    var SHADDA = '\u0651';
    var H = 'ء'; // হিসাবের সময় সব হামযা এই চিহ্নে থাকে, শেষে সঠিক আসনে বসে

    // ---------- অক্ষর ভাঙা ও জোড়া ----------
    function U(c, v, sh) { return { c: c, v: v || '', sh: !!sh }; }

    function parse(word) {
        var out = [];
        String(word).normalize('NFD').split('').forEach(function (ch) {
            var last = out[out.length - 1];
            if (ch === SHADDA) { if (last) last.sh = true; }
            else if (MARK[ch]) { if (last) last.v = MARK[ch]; }
            else if (ch === '\u0653') { if (last) { last.c = H; last.v = 'a'; out.push(U('ا')); } }       // آ
            else if (ch === '\u0654' || ch === '\u0655') { if (last) last.c = H; }                          // أ إ ؤ ئ
            else if (/[\u064B-\u065F\u0670\u0640\u200B-\u200F\uFEFF]/.test(ch)) { /* বাদ */ }
            else if (ch.trim()) out.push(U(ch));
        });
        return out;
    }

    function copy(units) { return units.map(function (x) { return U(x.c, x.v, x.sh); }); }
    // শেষ অক্ষরের হরকত বদলে নতুন তালিকা
    function end(units, v) { var r = copy(units); r[r.length - 1].v = v; return r; }

    // হামযা কোন অক্ষরের উপর বসবে
    function seatHamza(units) {
        var r = copy(units);
        for (var i = 0; i < r.length; i++) {
            var x = r[i];
            if (x.c !== H) continue;
            var prev = r[i - 1], next = r[i + 1];
            if (!prev || (i === 2 && prev.c === 'ل' && r[0].c === 'ل' && r[1].c === 'ا')) {   // শুরুতে (লা-সহ)
                if (next && next.c === H && next.v === 'o') {
                    if (x.v === 'a') { x.c = 'آ'; x.v = ''; r.splice(i + 1, 1); }
                    else { x.c = x.v === 'i' ? 'إ' : 'أ'; next.c = x.v === 'i' ? 'ي' : 'و'; next.v = ''; }
                } else if (x.v === 'a' && next && next.c === 'ا' && !next.v) { x.c = 'آ'; x.v = ''; r.splice(i + 1, 1); }
                else x.c = x.v === 'i' ? 'إ' : 'أ';
                continue;
            }
            var pv = prev.v;
            var longBefore = !pv && /[اوي]/.test(prev.c);
            if (!next) {                                                       // শেষে
                x.c = pv === 'a' ? 'أ' : pv === 'u' ? 'ؤ' : pv === 'i' ? 'ئ' : H;
            } else if (longBefore && prev.c === 'ي') x.c = 'ئ';
            else if (longBefore && prev.c === 'ا') x.c = x.v === 'i' ? 'ئ' : H;
            else if (x.v === 'i' || pv === 'i') x.c = 'ئ';
            else if (x.v === 'u' || pv === 'u') x.c = 'ؤ';
            else if (x.v === 'a' && next.c === 'ا' && !next.v) { x.c = 'آ'; x.v = ''; r.splice(i + 1, 1); }
            else x.c = 'أ';
        }
        return r;
    }

    function write(units) {
        return seatHamza(units).map(function (x) {
            return x.c + (x.sh ? SHADDA : '') + (x.v ? HARAKA[x.v] : '');
        }).join('').normalize('NFC');
    }

    // ---------- ক্রিয়ার ধরন ----------
    function analyze(past, mudari) {
        var P = parse(past), M = parse(mudari);
        var S = M.slice(1);                       // মুযারির আলামত বাদে
        var last = P[P.length - 1], before = P[P.length - 2];
        var v = { P: P, M: M, S: S, prefixV: M[0].v, type: 'sound' };

        if (last.c === 'ى' || last.c === 'ا' || (last.c === 'ي' && before.v === 'i')) v.type = 'naqis';
        else if (before.c === 'ا' && !before.v && P[P.length - 3].v === 'a') v.type = 'ajwaf';
        else if (last.sh) v.type = 'mudaaf';

        // বাড়তি হরফের বাব
        var n = P.length;
        v.form = 1;
        if (P[0].c === 'ا' && n > 3) v.form = n === 6 && P[1].c === 'س' && P[2].c === 'ت' ? 10 : P[1].c === 'ن' && P[2].c !== 'ت' ? 7 : 8;
        else if (v.prefixV === 'u') {
            if (P[0].c === H && !P[1].sh && P[1].c !== 'ا') v.form = 4;
            else if (P[1].c === 'ا') v.form = P[0].c === H ? 4 : 3;       // آمَنَ = أَ + ءْ
            else v.form = 2;
        } else if (P[0].c === 'ت' && n > 3) v.form = P[2].c === 'ا' ? 6 : 5;
        // آمَنَ: parse করলে أ + ا হয়, তাই আলাদা করে ধরা
        if (v.prefixV === 'u' && P[0].c === H && S[0].c === H) v.form = 4;
        return v;
    }

    var FORM_NAMES = { 2: 'বাবে তাফঈল', 3: 'বাবে মুফাআলা', 4: 'বাবে ইফআল', 5: 'বাবে তাফাউউল', 6: 'বাবে তাফাউল', 7: 'বাবে ইনফিআল', 8: 'বাবে ইফতিআল', 10: 'বাবে ইস্তিফআল' };

    function baabName(v) {
        var kind = { sound: '', naqis: 'নাকিস', ajwaf: 'আজওয়াফ', mudaaf: 'মুদা\'আফ' }[v.type];
        if (v.type === 'sound' && v.form === 1) {
            if (v.P[0].c === 'و') kind = 'মিসাল';
            else if (v.P.some(function (x) { return x.c === H; })) kind = 'মাহমুয';
        }
        var name = FORM_NAMES[v.form];
        if (v.form === 1) {
            var P = v.P, S = v.S, past, pres;
            var lastS = S[S.length - 1];
            if (v.type === 'naqis') {
                past = P[P.length - 2].v;
                pres = lastS.c === 'و' ? 'u' : lastS.c === 'ي' ? 'i' : 'a';
            } else if (v.type === 'ajwaf') {
                var long = S[S.length - 2].c;
                pres = long === 'و' ? 'u' : long === 'ي' ? 'i' : 'a';
                past = long === 'ا' ? 'i' : 'a';
            } else if (v.type === 'mudaaf') {
                pres = S[0].v;
                past = pres === 'a' ? 'i' : 'a';
            } else {
                past = P[P.length - 2].v;
                pres = S[S.length - 2].v;
            }
            name = { au: 'বাবে নাসারা', ai: 'বাবে দারাবা', aa: 'বাবে ফাতাহা', ia: 'বাবে সামি\'আ', uu: 'বাবে কারুমা', ii: 'বাবে হাসিবা' }[past + pres] || 'বাব নির্ধারিত নয়';
        }
        return name + (kind ? ' (' + kind + ')' : '');
    }

    // ---------- মাযী ----------
    // stemA: স্বর দিয়ে শুরু হওয়া প্রত্যয়ের আগে, stemB: ব্যঞ্জন দিয়ে শুরু হওয়া প্রত্যয়ের আগে
    function regularPast(a, b) {
        var out = [
            end(a, 'a'),
            end(a, 'a').concat([U('ا')]),
            end(a, 'u').concat([U('و'), U('ا')]),
            end(a, 'a').concat([U('ت', 'o')]),
            end(a, 'a').concat([U('ت', 'a'), U('ا')])
        ];
        var suffixes = [
            [U('ن', 'a')], [U('ت', 'a')], [U('ت', 'u'), U('م', 'a'), U('ا')], [U('ت', 'u'), U('م', 'o')],
            [U('ت', 'i')], [U('ت', 'u'), U('م', 'a'), U('ا')], [U('ت', 'u'), U('ن', 'a', true)],
            [U('ت', 'u')], [U('ن', 'a'), U('ا')]
        ];
        suffixes.forEach(function (suf) {
            var stem = end(b, 'o'), s = copy(suf);
            var lastC = stem[stem.length - 1].c;
            if (lastC === s[0].c) { stem.pop(); s[0].sh = true; }           // مُتُّ ، كُنَّا
            out.push(stem.concat(s));
        });
        return out;
    }

    // নাকিস মাযী: base = শেষ মূল অক্ষরের আগের অংশ
    function weakPast(base, kind) {
        var tail = [[U('ن', 'a')], [U('ت', 'a')], [U('ت', 'u'), U('م', 'a'), U('ا')], [U('ت', 'u'), U('م', 'o')],
            [U('ت', 'i')], [U('ت', 'u'), U('م', 'a'), U('ا')], [U('ت', 'u'), U('ن', 'a', true)], [U('ت', 'u')], [U('ن', 'a'), U('ا')]];
        function j(v, rest) { return end(base, v).concat(rest); }
        var out;
        if (kind === 'i') {
            out = [j('i', [U('ي', 'a')]), j('i', [U('ي', 'a'), U('ا')]), j('u', [U('و'), U('ا')]),
                j('i', [U('ي', 'a'), U('ت', 'o')]), j('i', [U('ي', 'a'), U('ت', 'a'), U('ا')])];
            tail.forEach(function (s) { out.push(j('i', [U('ي')].concat(copy(s)))); });
        } else {
            var w = kind === 'w' ? 'و' : 'ي';
            out = [j('a', [U(kind === 'w' ? 'ا' : 'ى')]), j('a', [U(w, 'a'), U('ا')]), j('a', [U('و', 'o'), U('ا')]),
                j('a', [U('ت', 'o')]), j('a', [U('ت', 'a'), U('ا')])];
            tail.forEach(function (s) { out.push(j('a', [U(w, 'o')].concat(copy(s)))); });
        }
        return out;
    }

    function unfoldPast(v, P) {
        var b = copy(P), x = b.pop();
        var radical = b[b.length - 1];
        var vowel = 'a';
        if (b.length >= 2 && v.form !== 1 && radical.v) { vowel = radical.v; radical.v = 'o'; }  // أَحْبَبْ
        else if (v.form === 1 && v.S[0].v === 'a') vowel = 'i';                                   // مَسِسْ
        b.push(U(x.c, vowel), U(x.c, 'o'));
        return b;
    }

    function pastForms(v) {
        var P = v.P;
        if (v.type === 'naqis') {
            var last = P[P.length - 1];
            return weakPast(P.slice(0, -1), last.c === 'ا' ? 'w' : last.c === 'ي' ? 'i' : 'y');
        }
        if (v.type === 'ajwaf') {
            var b = copy(P);
            b.splice(b.length - 2, 1);
            if (v.form === 1) b[b.length - 2].v = v.S[v.S.length - 2].c === 'و' ? 'u' : 'i';
            return regularPast(P, b);
        }
        if (v.type === 'mudaaf') return regularPast(P, unfoldPast(v, P));
        return regularPast(P, P);
    }

    function passivePast(v) {
        var P = copy(v.P);
        if (v.type === 'ajwaf') {
            var i = P.length - 2;
            if (v.form === 1) { P[i - 1].v = 'i'; }
            else { P[0].v = 'u'; P[i - 1].v = 'i'; }
            P[i] = U('ي');
            var b = copy(P); b.splice(i, 1);
            if (v.form === 1) b[i - 1].v = v.S[v.S.length - 2].c === 'و' ? 'u' : 'i';
            return regularPast(P, b);
        }
        var radicalAt = P.length - 2;                       // শেষের আগের অক্ষরে যের
        if (v.type === 'mudaaf') {
            var full = passivePast({ type: 'sound', form: v.form, P: unfoldPast(v, v.P), S: v.S });
            var a = copy(v.P);
            a.forEach(function (x, k) { if (k < a.length - 2 && x.v && x.v !== 'o') x.v = 'u'; });
            var pen = a[a.length - 2];
            if (pen.v !== 'o') pen.v = v.form === 1 ? 'u' : 'i';
            var shortForms = regularPast(a, a);
            return shortForms.slice(0, 5).concat(full.slice(5));
        }
        for (var k = 0; k < radicalAt; k++) {
            if (P[k].v && P[k].v !== 'o') P[k].v = 'u';
            if (P[k].c === 'ا' && k > 0 && !P[k].v) P[k] = U('و');        // سُوفِرَ
        }
        P[radicalAt].v = 'i';
        if (v.type === 'naqis') {
            return weakPast(P.slice(0, -1), 'i');
        }
        return regularPast(P, P);
    }

    // ---------- মুযারি ----------
    var PREFIX = ['ي', 'ي', 'ي', 'ت', 'ت', 'ي', 'ت', 'ت', 'ت', 'ت', 'ت', 'ت', H, 'ن'];
    // z = প্রত্যয়হীন, d = দ্বিবচন, m = পুং বহুবচন, f = তুমি (স্ত্রী), n = স্ত্রী বহুবচন
    var SHAPE = ['z', 'd', 'm', 'z', 'd', 'n', 'z', 'd', 'm', 'f', 'd', 'n', 'z', 'z'];

    // প্রতিটি আকৃতির {marfu, majzum} অংশ ফেরত দেয় (আলামত ছাড়া)
    function presentShapes(v, S) {
        var last = S[S.length - 1];
        if (v.type === 'naqis') {
            var base = S.slice(0, -1);
            var j = function (vw, rest) { return end(base, vw).concat(rest); };
            if (last.c === 'و') return {
                z: [j('u', [U('و')]), j('u', [])],
                d: [j('u', [U('و', 'a'), U('ا'), U('ن', 'i')]), j('u', [U('و', 'a'), U('ا')])],
                m: [j('u', [U('و'), U('ن', 'a')]), j('u', [U('و'), U('ا')])],
                f: [j('i', [U('ي'), U('ن', 'a')]), j('i', [U('ي')])],
                n: [j('u', [U('و'), U('ن', 'a')]), j('u', [U('و'), U('ن', 'a')])]
            };
            if (last.c === 'ي') return {
                z: [j('i', [U('ي')]), j('i', [])],
                d: [j('i', [U('ي', 'a'), U('ا'), U('ن', 'i')]), j('i', [U('ي', 'a'), U('ا')])],
                m: [j('u', [U('و'), U('ن', 'a')]), j('u', [U('و'), U('ا')])],
                f: [j('i', [U('ي'), U('ن', 'a')]), j('i', [U('ي')])],
                n: [j('i', [U('ي'), U('ن', 'a')]), j('i', [U('ي'), U('ن', 'a')])]
            };
            return {
                z: [j('a', [U('ى')]), j('a', [])],
                d: [j('a', [U('ي', 'a'), U('ا'), U('ن', 'i')]), j('a', [U('ي', 'a'), U('ا')])],
                m: [j('a', [U('و', 'o'), U('ن', 'a')]), j('a', [U('و', 'o'), U('ا')])],
                f: [j('a', [U('ي', 'o'), U('ن', 'a')]), j('a', [U('ي', 'o')])],
                n: [j('a', [U('ي', 'o'), U('ن', 'a')]), j('a', [U('ي', 'o'), U('ن', 'a')])]
            };
        }

        var shortStem = S, jz = end(S, 'o');
        if (v.type === 'ajwaf') {
            shortStem = copy(S); shortStem.splice(shortStem.length - 2, 1);
            jz = end(shortStem, 'o');
        } else if (v.type === 'mudaaf') {
            shortStem = copy(S);
            var x = shortStem.pop(), r = shortStem[shortStem.length - 1];
            var vw = r.v === 'o' ? 'a' : r.v;
            r.v = 'o';
            shortStem.push(U(x.c, vw), U(x.c));
            jz = end(S, 'a');                                              // يَضِلَّ
        }
        var fp = end(shortStem, 'o').concat([U('ن', 'a')]);
        if (shortStem[shortStem.length - 1].c === 'ن') { fp = end(shortStem, 'o'); fp.pop(); fp.push(U('ن', 'a', true)); }
        var dual = end(S, 'a').concat([U('ا'), U('ن', 'i')]);
        var plural = end(S, 'u').concat([U('و'), U('ن', 'a')]);
        var fem = end(S, 'i').concat([U('ي'), U('ن', 'a')]);
        return {
            z: [end(S, 'u'), jz],
            d: [dual, dual.slice(0, -1)],
            m: [plural, plural.slice(0, -1).concat([U('ا')])],
            f: [fem, fem.slice(0, -1)],
            n: [fp, fp]
        };
    }

    function presentForms(v, S, prefixVowel) {
        var shapes = presentShapes(v, S);
        var marfu = [], majzum = [];
        for (var i = 0; i < 14; i++) {
            var p = U(PREFIX[i], prefixVowel);
            marfu.push([p].concat(copy(shapes[SHAPE[i]][0])));
            majzum.push([p].concat(copy(shapes[SHAPE[i]][1])));
        }
        return { marfu: marfu, majzum: majzum, shapes: shapes };
    }

    function passiveStem(v) {
        var S = copy(v.S), n = S.length;
        if (v.type === 'ajwaf') { S[n - 3].v = 'a'; S[n - 2] = U('ا'); }
        else if (v.type === 'naqis') {
            for (var a = 0; a < n - 1; a++) if (S[a].v && S[a].v !== 'o') S[a].v = 'a';
            S[n - 2].v = 'a'; S[n - 1] = U('ى');
        } else if (v.type === 'mudaaf') {
            if (S[n - 2].v !== 'o') S[n - 2].v = 'a';
        } else {
            for (var k = 0; k < n - 1; k++) if (S[k].v && S[k].v !== 'o') S[k].v = 'a';
            S[n - 2].v = 'a';
        }
        if (v.form === 1 && v.P[0].c === 'و' && S[0].c !== 'و') S.unshift(U('و'));      // يُوضَعُ
        return S;
    }

    // ---------- আমর ----------
    var IRREGULAR_AMR = { 'أَكَلَ': 'كُلُ', 'أَخَذَ': 'خُذُ', 'أَمَرَ': 'مُرُ' };

    function imperative(v, majzum) {
        var key = write(v.P);
        var out = [];
        for (var i = 6; i < 12; i++) {
            var stem = copy(majzum[i].slice(1));
            if (IRREGULAR_AMR[key]) stem.shift();                    // ফা-কালিমার হামযা পড়ে যায়
            if (v.form === 4) stem.unshift(U(H, 'a'));
            else if (stem[0].v === 'o') {
                var mid = v.S[v.S.length - 2], vw = 'i';
                if (v.form === 1 && (mid.v === 'u' || v.S[v.S.length - 1].c === 'و')) vw = 'u';
                stem.unshift(U('ا', vw));
            }
            out.push(stem);
        }
        return out;
    }

    function conjugate(past, mudari) {
        var v = analyze(past, mudari);
        var madi = pastForms(v);
        var pres = presentForms(v, v.S, v.prefixV);
        var majhulPres = presentForms(v, passiveStem(v), 'u');
        return {
            baab: baabName(v),
            madi: madi.map(write),
            mudari: pres.marfu.map(write),
            nahi: pres.majzum.map(function (w) { return write([U('ل', 'a'), U('ا')]) + ' ' + write(w); }),
            amr: imperative(v, pres.majzum).map(write),
            madiMajhul: passivePast(v).map(write),
            mudariMajhul: majhulPres.marfu.map(write)
        };
    }

    // ---------- বাংলা অর্থ ----------
    // [সে (অতীত), তুমি, আমি, সে (বর্তমান), তুমি, আমি, আদেশ, নিষেধ, তিনি (অতীত), তিনি (বর্তমান)]
    var BN = {};
    ('করল করলে করলাম করে করো করি করো কোরো_না করলেন করেন;' +
     'লিখল লিখলে লিখলাম লেখে লেখো লিখি লেখো লিখো_না লিখলেন লেখেন;' +
     'পড়ল পড়লে পড়লাম পড়ে পড়ো পড়ি পড়ো পোড়ো_না পড়লেন পড়েন;' +
     'খেল খেলে খেলাম খায় খাও খাই খাও খেয়ো_না খেলেন খান;' +
     'মারল মারলে মারলাম মারে মারো মারি মারো মেরো_না মারলেন মারেন;' +
     'হাঁটল হাঁটলে হাঁটলাম হাঁটে হাঁটো হাঁটি হাঁটো হেঁটো_না হাঁটলেন হাঁটেন;' +
     'দৌড়াল দৌড়ালে দৌড়ালাম দৌড়ায় দৌড়াও দৌড়াই দৌড়াও দৌড়িয়ো_না দৌড়ালেন দৌড়ান;' +
     'গেল গেলে গেলাম যায় যাও যাই যাও যেয়ো_না গেলেন যান;' +
     'আসল আসলে আসলাম আসে আসো আসি আসো এসো_না আসলেন আসেন;' +
     'ফিরল ফিরলে ফিরলাম ফেরে ফেরো ফিরি ফেরো ফিরো_না ফিরলেন ফেরেন;' +
     'হল হলে হলাম হয় হও হই হও হয়ো_না হলেন হন;' +
     'বসল বসলে বসলাম বসে বসো বসি বসো বোসো_না বসলেন বসেন;' +
     'দাঁড়াল দাঁড়ালে দাঁড়ালাম দাঁড়ায় দাঁড়াও দাঁড়াই দাঁড়াও দাঁড়িয়ো_না দাঁড়ালেন দাঁড়ান;' +
     'ঘুমাল ঘুমালে ঘুমালাম ঘুমায় ঘুমাও ঘুমাই ঘুমাও ঘুমিয়ো_না ঘুমালেন ঘুমান;' +
     'জাগল জাগলে জাগলাম জাগে জাগো জাগি জাগো জেগো_না জাগলেন জাগেন;' +
     'খুলল খুললে খুললাম খোলে খোলো খুলি খোলো খুলো_না খুললেন খোলেন;' +
     'শুনল শুনলে শুনলাম শোনে শোনো শুনি শোনো শুনো_না শুনলেন শোনেন;' +
     'দেখল দেখলে দেখলাম দেখে দেখো দেখি দেখো দেখো_না দেখলেন দেখেন;' +
     'তাকাল তাকালে তাকালাম তাকায় তাকাও তাকাই তাকাও তাকিয়ো_না তাকালেন তাকান;' +
     'বলল বললে বললাম বলে বলো বলি বলো বোলো_না বললেন বলেন;' +
     'দিল দিলে দিলাম দেয় দাও দিই দাও দিয়ো_না দিলেন দেন;' +
     'জানল জানলে জানলাম জানে জানো জানি জানো জেনো_না জানলেন জানেন;' +
     'শেখাল শেখালে শেখালাম শেখায় শেখাও শেখাই শেখাও শিখিয়ো_না শেখালেন শেখান;' +
     'শিখল শিখলে শিখলাম শেখে শেখো শিখি শেখো শিখো_না শিখলেন শেখেন;' +
     'বুঝল বুঝলে বুঝলাম বোঝে বোঝো বুঝি বোঝো বুঝো_না বুঝলেন বোঝেন;' +
     'বানাল বানালে বানালাম বানায় বানাও বানাই বানাও বানিয়ো_না বানালেন বানান;' +
     'নিল নিলে নিলাম নেয় নাও নিই নাও নিয়ো_না নিলেন নেন;' +
     'রাখল রাখলে রাখলাম রাখে রাখো রাখি রাখো রেখো_না রাখলেন রাখেন;' +
     'উঠাল উঠালে উঠালাম উঠায় উঠাও উঠাই উঠাও উঠিয়ো_না উঠালেন উঠান;' +
     'পেল পেলে পেলাম পায় পাও পাই পাও পেয়ো_না পেলেন পান;' +
     'খুঁজল খুঁজলে খুঁজলাম খোঁজে খোঁজো খুঁজি খোঁজো খুঁজো_না খুঁজলেন খোঁজেন;' +
     'কিনল কিনলে কিনলাম কেনে কেনো কিনি কেনো কিনো_না কিনলেন কেনেন;' +
     'ধুল ধুলে ধুলাম ধোয় ধোও ধুই ধোও ধুয়ো_না ধুলেন ধোন;' +
     'পরল পরলে পরলাম পরে পরো পরি পরো পোরো_না পরলেন পরেন;' +
     'খেলল খেললে খেললাম খেলে খেলো খেলি খেলো খেলো_না খেললেন খেলেন;' +
     'হাসল হাসলে হাসলাম হাসে হাসো হাসি হাসো হেসো_না হাসলেন হাসেন;' +
     'কাঁদল কাঁদলে কাঁদলাম কাঁদে কাঁদো কাঁদি কাঁদো কেঁদো_না কাঁদলেন কাঁদেন;' +
     'ভালোবাসল ভালোবাসলে ভালোবাসলাম ভালোবাসে ভালোবাসো ভালোবাসি ভালোবাসো ভালোবেসো_না ভালোবাসলেন ভালোবাসেন;' +
     'ধরল ধরলে ধরলাম ধরে ধরো ধরি ধরো ধোরো_না ধরলেন ধরেন;' +
     'আনল আনলে আনলাম আনে আনো আনি আনো এনো_না আনলেন আনেন;' +
     'চাইল চাইলে চাইলাম চায় চাও চাই চাও চেয়ো_না চাইলেন চান;' +
     'পৌঁছল পৌঁছলে পৌঁছলাম পৌঁছে পৌঁছো পৌঁছি পৌঁছো পৌঁছো_না পৌঁছলেন পৌঁছেন;' +
     'নামল নামলে নামলাম নামে নামো নামি নামো নেমো_না নামলেন নামেন;' +
     'উঠল উঠলে উঠলাম ওঠে ওঠো উঠি ওঠো উঠো_না উঠলেন ওঠেন;' +
     'কাটল কাটলে কাটলাম কাটে কাটো কাটি কাটো কেটো_না কাটলেন কাটেন;' +
     'উড়ল উড়লে উড়লাম ওড়ে ওড়ো উড়ি ওড়ো উড়ো_না উড়লেন ওড়েন;' +
     'বাঁচল বাঁচলে বাঁচলাম বাঁচে বাঁচো বাঁচি বাঁচো বেঁচো_না বাঁচলেন বাঁচেন;' +
     'ভাঙল ভাঙলে ভাঙলাম ভাঙে ভাঙো ভাঙি ভাঙো ভেঙো_না ভাঙলেন ভাঙেন;' +
     'পাঠাল পাঠালে পাঠালাম পাঠায় পাঠাও পাঠাই পাঠাও পাঠিয়ো_না পাঠালেন পাঠান;' +
     'ডাকল ডাকলে ডাকলাম ডাকে ডাকো ডাকি ডাকো ডেকো_না ডাকলেন ডাকেন;' +
     'দেখাল দেখালে দেখালাম দেখায় দেখাও দেখাই দেখাও দেখিয়ো_না দেখালেন দেখান;' +
     'ছুড়ল ছুড়লে ছুড়লাম ছোড়ে ছোড়ো ছুড়ি ছোড়ো ছুড়ো_না ছুড়লেন ছোড়েন;' +
     'কমল কমলে কমলাম কমে কমো কমি কমো কমো_না কমলেন কমেন;' +
     'ফেলল ফেললে ফেললাম ফেলে ফেলো ফেলি ফেলো ফেলো_না ফেললেন ফেলেন;' +
     'ছিল ছিলে ছিলাম থাকে থাকো থাকি থাকো থেকো_না ছিলেন থাকেন')
        .normalize('NFC').split(';').forEach(function (row) {
            var f = row.split(' ').map(function (w) { return w.replace(/_/g, ' '); });
            BN[f[0]] = f;
        });

    var WHO = ['সে (পুং)', 'তারা দুজন (পুং)', 'তারা (পুং)', 'সে (স্ত্রী)', 'তারা দুজন (স্ত্রী)', 'তারা (স্ত্রী)',
        'তুমি (পুং)', 'তোমরা দুজন (পুং)', 'তোমরা (পুং)', 'তুমি (স্ত্রী)', 'তোমরা দুজন (স্ত্রী)', 'তোমরা (স্ত্রী)', 'আমি', 'আমরা'];
    var WHOM = ['তাকে (পুং)', 'তাদের দুজনকে (পুং)', 'তাদেরকে (পুং)', 'তাকে (স্ত্রী)', 'তাদের দুজনকে (স্ত্রী)', 'তাদেরকে (স্ত্রী)',
        'তোমাকে (পুং)', 'তোমাদের দুজনকে (পুং)', 'তোমাদেরকে (পুং)', 'তোমাকে (স্ত্রী)', 'তোমাদের দুজনকে (স্ত্রী)', 'তোমাদেরকে (স্ত্রী)', 'আমাকে', 'আমাদেরকে'];
    var SIGAH = ['ওয়াহিদ মুযাক্কার গায়িব', 'তাসনিয়া মুযাক্কার গায়িব', 'জমা মুযাক্কার গায়িব',
        'ওয়াহিদ মুআন্নাস গায়িব', 'তাসনিয়া মুআন্নাস গায়িব', 'জমা মুআন্নাস গায়িব',
        'ওয়াহিদ মুযাক্কার হাযির', 'তাসনিয়া মুযাক্কার হাযির', 'জমা মুযাক্কার হাযির',
        'ওয়াহিদ মুআন্নাস হাযির', 'তাসনিয়া মুআন্নাস হাযির', 'জমা মুআন্নাস হাযির',
        'ওয়াহিদ মুতাকাল্লিম', 'জমা মুতাকাল্লিম'];

    function person(i) { return i >= 12 ? 1 : i >= 6 ? 2 : 3; }

    function meanings(past, passiveNoun) {
        var words = String(past || '').normalize('NFC').trim().split(/\s+/);
        var honor = words[0] === 'তিনি'.normalize('NFC');
        if (words[0] === 'সে' || honor) words.shift();
        var verb = words.pop() || '';
        var f = BN[verb] || (honor ? Object.keys(BN).map(function (k) { return BN[k]; }).filter(function (r) { return r[8] === verb; })[0] : null);
        var pre = words.length ? words.join(' ') + ' ' : '';
        var out = { madi: [], mudari: [], amr: [], nahi: [], madiMajhul: [], mudariMajhul: [] };

        for (var i = 0; i < 14; i++) {
            var p = person(i), h = honor && i === 0;
            var who = h ? 'তিনি' : WHO[i];
            if (f) {
                out.madi.push(who + ' ' + pre + f[h ? 8 : p === 3 ? 0 : p === 2 ? 1 : 2]);
                out.mudari.push(who + ' ' + pre + f[h ? 9 : p === 3 ? 3 : p === 2 ? 4 : 5]);
                out.nahi.push(p === 2 ? who + ' ' + pre + f[7] : who + ' যেন ' + pre + 'না ' + f[h ? 9 : p === 3 ? 3 : 5]);
                if (p === 2) out.amr.push(who + ' ' + pre + f[6]);
            } else {                       // অজানা ক্রিয়ায় ভুল বাক্য বানানো হয় না
                out.madi.push('—'); out.mudari.push('—'); out.nahi.push('—');
                if (p === 2) out.amr.push('—');
            }
            out.madiMajhul.push(passiveNoun ? WHOM[i] + ' ' + passiveNoun + ' হলো' : '—');
            out.mudariMajhul.push(passiveNoun ? WHOM[i] + ' ' + passiveNoun + ' হয়' : '—');
        }
        return out;
    }

    // ---------- অভিধান থেকে খোঁজা ----------
    // অভিধানে নেই এমন কয়েকটি ক্রিয়া
    var EXTRA = [
        { ar: 'قَلَّ', mudari: 'يَقِلُّ', masdar: 'قِلَّةٌ', past: 'সে কমল', bn: ['কম হওয়া'] },
        { ar: 'وَعَدَ', mudari: 'يَعِدُ', masdar: 'وَعْدٌ', past: 'সে ওয়াদা করল', bn: ['ওয়াদা করা'] },
        { ar: 'رَمَى', mudari: 'يَرْمِي', masdar: 'رَمْيٌ', past: 'সে ছুড়ল', bn: ['ছোড়া'] },
        { ar: 'أَكْرَمَ', mudari: 'يُكْرِمُ', masdar: 'إِكْرَامٌ', past: 'সে সম্মান করল', bn: ['সম্মান করা'] }
    ];

    // কর্মবাচ্য: শুধু যেসব ক্রিয়ার কর্ম মানুষ হতে পারে, সঠিক বাংলাসহ
    var PASSIVE = {
        'ضَرَبَ': 'মারা', 'سَأَلَ': 'জিজ্ঞাসা করা', 'عَلَّمَ': 'শিক্ষা দেওয়া', 'نَصَرَ': 'সাহায্য করা', 'سَاعَدَ': 'সহযোগিতা করা',
        'خَلَقَ': 'সৃষ্টি করা', 'رَزَقَ': 'রিযিক দেওয়া', 'هَدَى': 'পথ দেখানো', 'رَحِمَ': 'দয়া করা', 'ظَلَمَ': 'জুলুম করা',
        'قَتَلَ': 'হত্যা করা', 'أَرْسَلَ': 'পাঠানো', 'دَعَا': 'ডাকা', 'أَمَرَ': 'আদেশ করা', 'أَحَبَّ': 'ভালোবাসা',
        'رَأَى': 'দেখা', 'ذَكَرَ': 'স্মরণ করা', 'أَكْرَمَ': 'সম্মান করা', 'تَرَكَ': 'ছেড়ে দেওয়া'
    };

    function nfc(s) { return String(s || '').normalize('NFC'); }
    var passiveByKey = {};
    Object.keys(PASSIVE).forEach(function (k) { passiveByKey[nfc(k)] = PASSIVE[k]; });

    // হরকত থাকলেই কেবল টেবিল বানানো যায়
    function usable(e) {
        return e && e.type !== 'noun' && e.ar && e.mudari && /[\u064E-\u0650]/.test(e.ar) && /[\u064E-\u0650]/.test(e.mudari);
    }

    function verbList(dictionary) {
        var list = (dictionary || []).filter(function (e) { return e.type === 'verb' && usable(e); });
        var have = list.map(function (e) { return nfc(e.ar); });
        EXTRA.forEach(function (e) { if (have.indexOf(nfc(e.ar)) === -1) list.push(e); });
        return list;
    }

    function bare(s) {
        return String(s || '').normalize('NFC').replace(/[\u064B-\u065F\u0670\u0640\u200B-\u200F\uFEFF]/g, '')
            .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ی/g, 'ي').replace(/ک/g, 'ك').trim();
    }
    function skeleton(s) { var b = bare(s); return b.charAt(0) + b.slice(1).replace(/[اويء]/g, ''); }

    function hasHarakat(s) { return /[\u064E-\u0652]/.test(s); }

    // টাইপ করা হরকত ও তাশদীদ শব্দের সাথে সাংঘর্ষিক কি না (শেষ অক্ষর বাদে)
    function compatible(typed, form) {
        var a = parse(typed), b = parse(form);
        if (a.length !== b.length) return false;
        return a.every(function (x, i) {
            if (i < a.length - 1 && x.v && b[i].v && x.v !== b[i].v) return false;
            return !(x.sh && !b[i].sh);
        });
    }

    // matches: হুবহু বানান; suggestions: কাছাকাছি ক্রিয়া
    function find(typed, dictionary) {
        var list = verbList(dictionary), q = bare(typed);
        var matches = list.filter(function (e) {
            return (bare(e.ar) === q && (!hasHarakat(typed) || compatible(typed, e.ar))) ||
                (bare(e.mudari) === q && (!hasHarakat(typed) || compatible(typed, e.mudari)));
        });
        var suggestions = list.filter(function (e) {
            return matches.indexOf(e) === -1 && q.length > 1 && skeleton(e.ar) === skeleton(typed);
        }).slice(0, 5);
        return { matches: matches, suggestions: suggestions };
    }

    function table(entry) {
        var c = conjugate(entry.ar, entry.mudari);
        var passive = passiveByKey[nfc(entry.ar)] || '';
        var bn = meanings(entry.past, passive);
        return {
            verb: entry.ar,
            baseMeaningBn: (entry.bn || []).join(', '),
            baabName: c.baab,
            mudari: entry.mudari,
            masdar: entry.masdar || '',
            hasMajhul: !!passive,
            rows: SIGAH.map(function (s, i) {
                return {
                    sigah: s,
                    madi: c.madi[i], madiBn: bn.madi[i],
                    mudari: c.mudari[i], mudariBn: bn.mudari[i],
                    nahi: c.nahi[i], nahiBn: bn.nahi[i],
                    madiMajhul: c.madiMajhul[i], madiMajhulBn: bn.madiMajhul[i],
                    mudariMajhul: c.mudariMajhul[i], mudariMajhulBn: bn.mudariMajhul[i]
                };
            }),
            amr: c.amr.map(function (w, i) { return { sigah: SIGAH[i + 6], word: w, bn: bn.amr[i] }; })
        };
    }

    var api = { conjugate: conjugate, find: find, table: table, verbList: verbList };
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    else root.SarfEngine = api;
})(this);
