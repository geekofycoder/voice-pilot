/*
  Voice Pilot: talk to a web page and it acts.
  A bookmarklet. Click it once to start, click it again (or the x) to close.

  The command grammar (scroll, pages, again / a little more, back, forward,
  reload, polite prefixes) is ported from Freefall's src/freefall/instant.py:
  https://github.com/walidboulanouar/freefall
  MIT License, Copyright (c) 2026 Freefall contributors. Permission is hereby
  granted, free of charge, to any person obtaining a copy of this software, to
  deal in it without restriction, subject to the copyright notice and this
  permission notice being included in all copies or substantial portions.
  THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND.

  Use block comments only: the build packs this file into a javascript: URL.
*/
(function () {
  'use strict';

  /* ---------- grammar: text in, intent out (pure, tested in node) ---------- */

  var NUM = { a: 1, an: 1, one: 1, two: 2, to: 2, too: 2, three: 3, four: 4, for: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
  var POLITE = /^(?:please\s+|hey\s+pilot[,\s]+|pilot[,\s]+|ok(?:ay)?[,\s]+|can you\s+|could you\s+)+/i;
  var PLEASE_SUFFIX = /[\s,]+please$/i;
  var SCROLL = /^scroll\s+(up|down)(?:\s+(?:by\s+)?(\w{1,5})(?:\s+(?:times|notches|steps|lines))?|\s+(a\s+(?:little\s+)?bit|a\s+little|a\s+lot|more))?$/i;
  var PAGE_SCROLL = /^(?:scroll|go|move)\s+(up|down)\s+(?:by\s+)?(?:(half)\s+(?:a\s+|of\s+a\s+)?|(a|one|two|three|four|five|\d{1,2})\s+(?:full\s+|whole\s+|entire\s+)?)(?:page|screen)s?$/i;
  var PAGE_KEY = /^page\s+(up|down)$/i;
  var ANOTHER_PAGE = /^(?:another|one\s+more|next)\s+(?:full\s+)?(?:page|screen)$/i;
  var EDGE = /^(?:(?:scroll|go|jump)\s+(?:to\s+)?)?(?:the\s+)?(top|bottom|end|start)(?:\s+of\s+(?:the\s+)?page)?$/i;
  var REPEAT = /^(?:(again|once\s+more|one\s+more\s+time|keep\s+going|keep\s+scrolling|scroll\s+more|more|another(?:\s+one)?)|((?:a\s+)?(?:little|tiny|bit|wee)(?:\s+bit)?\s+more))$/i;
  var BACK = /^(?:go\s+)?back(?:\s+a\s+page)?$/i;
  var FORWARD = /^go\s+forward$/i;
  var RELOAD = /^(?:reload|refresh)(?:\s+(?:the|this)\s+page)?$/i;
  var PICK = /^(?:click\s+|press\s+|choose\s+|pick\s+)?(?:number\s+|#\s*)(\w+)$|^(?:click|choose|pick)\s+(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|to|too)$/i;
  var CLICK = /^(?:(double)[\s-]+)?(?:click|tap|press|open|select)\s+(?:on\s+)?(?:the\s+)?(.+?)(?:\s+(?:button|link|tab))?$/i;
  var TYPE = /^(?:type|write|enter\s+text|input)\s+(.+)$/i;
  var KEY = /^(?:press|hit)\s+(?:the\s+)?(enter|return|escape|esc|tab|space)(?:\s+key)?$/i;
  var SEARCH = /^search\s+(?:for\s+)?(.+)$/i;
  var FIND = /^find\s+(?:on\s+(?:this\s+|the\s+)?page\s+)?(.+)$/i;
  var NOPE = /^(?:(?:go|switch)\s+to\s+)?(?:the\s+)?(?:next|previous|prev)\s+tab$|^(?:open\s+)?(?:a\s+)?new\s+tab$|^zoom\s+(?:in|out)$|^(?:press|hit)\s+(?:cmd|command|ctrl|control|alt|option)\b|^close\s+(?:this\s+|the\s+)?tab$/i;
  var YES = /^(?:yes|yeah|yep|confirm|do it|go ahead|ok(?:ay)?|sure)$/i;
  var NO = /^(?:no|nope|cancel|stop that|never ?mind|don'?t)$/i;
  var STOP = /^(?:stop(?:\s+listening)?|quit|exit|close(?:\s+pilot)?|bye|goodbye)$/i;
  var HELP = /^(?:help|what can (?:i|you) (?:say|do)|commands)$/i;

  function num(w) {
    if (w == null) return null;
    w = String(w).toLowerCase();
    if (/^\d+$/.test(w)) return parseInt(w, 10);
    return NUM.hasOwnProperty(w) ? NUM[w] : null;
  }

  function quoted(s) {
    var m = /^["'“‘](.*)["'”’]$/.exec(s.trim());
    return m ? m[1] : s;
  }

  function clean(raw) {
    var t = String(raw || '').trim().replace(/\s+/g, ' ');
    t = t.replace(/[.!?]+$/, '').trim();
    t = t.replace(POLITE, '').replace(PLEASE_SUFFIX, '').trim();
    return t;
  }

  function parse(raw) {
    var t = clean(raw);
    var m, n;
    if (!t) return null;
    if (YES.test(t)) return { k: 'yes' };
    if (NO.test(t)) return { k: 'no' };
    if (STOP.test(t)) return { k: 'stop' };
    if (HELP.test(t)) return { k: 'help' };
    if (NOPE.test(t)) return { k: 'nope', text: t };
    if ((m = TYPE.exec(t))) return { k: 'type', text: quoted(m[1]) };
    if ((m = SEARCH.exec(t))) return { k: 'search', text: quoted(m[1]) };
    if ((m = SCROLL.exec(t))) {
      var sign = m[1].toLowerCase() === 'down' ? 1 : -1;
      var notches = 3;
      if (m[2]) {
        n = num(m[2]);
        if (n == null) return null;
        notches = Math.min(Math.max(n, 1), 30);
      } else if (m[3]) {
        var w = m[3].toLowerCase();
        notches = w === 'a lot' ? 10 : w === 'more' ? 3 : 1;
      }
      return { k: 'scroll', notches: sign * notches };
    }
    if ((m = PAGE_SCROLL.exec(t))) {
      var s = m[1].toLowerCase() === 'down' ? 1 : -1;
      var pages = m[2] ? 0.5 : Math.min(num(m[3]) || 1, 10);
      return { k: 'page', pages: s * pages };
    }
    if ((m = PAGE_KEY.exec(t))) return { k: 'page', pages: m[1].toLowerCase() === 'down' ? 1 : -1 };
    if (ANOTHER_PAGE.test(t)) return { k: 'page', pages: 1 };
    if ((m = EDGE.exec(t))) {
      var e = m[1].toLowerCase();
      return { k: 'edge', to: e === 'top' || e === 'start' ? 'top' : 'bottom' };
    }
    if ((m = REPEAT.exec(t))) return { k: 'repeat', scale: m[2] ? 0.5 : 1 };
    if (BACK.test(t)) return { k: 'back' };
    if (FORWARD.test(t)) return { k: 'forward' };
    if (RELOAD.test(t)) return { k: 'reload' };
    if ((m = KEY.exec(t))) {
      var key = m[1].toLowerCase();
      return { k: 'key', key: key === 'return' ? 'enter' : key === 'esc' ? 'escape' : key };
    }
    if ((m = PICK.exec(t))) {
      n = num(m[1] || m[2]);
      if (n != null) return { k: 'pick', n: n };
    }
    if ((m = FIND.exec(t))) return { k: 'find', text: quoted(m[1]) };
    if ((m = CLICK.exec(t))) return { k: 'click', text: quoted(m[2]), double: !!m[1] };
    return null;
  }

  if (typeof window === 'undefined') {
    module.exports = { parse: parse };
    return;
  }

  /* ---------- toggle: a second click closes it ---------- */

  if (window.__voicePilot) {
    window.__voicePilot.destroy();
    return;
  }

  /* ---------- page actions ---------- */

  var NOTCH_PX = 120;
  var REPEAT_MS = 15000;
  var RISKY = /\b(send|delete|remove|pay|buy|checkout|check out|submit|place order|purchase|transfer|unsubscribe|sign out|log ?out|confirm)\b/i;
  var CLICKABLE = 'a[href],button,[role=button],[role=link],[role=tab],[role=menuitem],[role=option],[role=checkbox],[role=switch],input[type=submit],input[type=button],input[type=checkbox],input[type=radio],summary,label,select';
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var lastScroll = null;
  var lastEditable = null;
  var choices = [];
  var pending = null;

  function isEditable(el) {
    if (!el || el.nodeType !== 1) return false;
    if (el.isContentEditable) return true;
    if (el.tagName === 'TEXTAREA') return true;
    if (el.tagName === 'INPUT') return /^(text|search|email|url|tel|number|)$/i.test(el.getAttribute('type') || '') || el.type === 'password';
    return false;
  }

  function onFocusIn(e) {
    var el = e.composedPath ? e.composedPath()[0] : e.target;
    if (!el || el === host || root.contains(el) || e.target === host) return;
    if (isEditable(el)) lastEditable = el;
  }

  function scrollTarget() {
    var doc = document.scrollingElement || document.documentElement;
    if (doc.scrollHeight > window.innerHeight + 8) return null;
    var el = document.elementFromPoint(window.innerWidth / 2, window.innerHeight / 2);
    while (el && el !== document.body) {
      var oy = getComputedStyle(el).overflowY;
      if ((oy === 'auto' || oy === 'scroll') && el.scrollHeight > el.clientHeight + 8) return el;
      el = el.parentElement;
    }
    return null;
  }

  function scrollByPx(dy) {
    var t = scrollTarget();
    var opts = { top: dy, behavior: reduceMotion ? 'auto' : 'smooth' };
    if (t) t.scrollBy(opts); else window.scrollBy(opts);
    lastScroll = { dy: dy, at: Date.now() };
  }

  function visible(el) {
    var r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return false;
    var cs = getComputedStyle(el);
    return cs.visibility !== 'hidden' && cs.display !== 'none' && parseFloat(cs.opacity) > 0.05;
  }

  function labelOf(el) {
    var parts = [el.getAttribute('aria-label'), el.innerText, el.value, el.getAttribute('title'), el.getAttribute('alt')];
    var img = el.querySelector && el.querySelector('img[alt]');
    if (img) parts.push(img.getAttribute('alt'));
    for (var i = 0; i < parts.length; i++) {
      var p = (parts[i] || '').replace(/\s+/g, ' ').trim();
      if (p) return p;
    }
    return '';
  }

  function score(label, q) {
    var l = label.toLowerCase();
    if (!l) return 0;
    if (l === q) return 4;
    if (l.indexOf(q) === 0) return 3;
    if (new RegExp('\\b' + q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b').test(l)) return 2;
    if (l.indexOf(q) >= 0) return 1;
    return 0;
  }

  function findClickables(q) {
    q = q.toLowerCase().trim();
    var all = document.querySelectorAll(CLICKABLE);
    var hits = [];
    var seen = [];
    for (var i = 0; i < all.length; i++) {
      var el = all[i];
      if (!visible(el)) continue;
      var label = labelOf(el);
      if (label.length > 160) continue;
      var s = score(label, q);
      if (!s) continue;
      var r = el.getBoundingClientRect();
      if (r.bottom > 0 && r.top < window.innerHeight) s += 0.5;
      var dup = false;
      for (var j = 0; j < seen.length; j++) if (seen[j].contains(el) || el.contains(seen[j])) dup = true;
      if (dup) continue;
      seen.push(el);
      hits.push({ el: el, label: label, s: s });
    }
    hits.sort(function (a, b) { return b.s - a.s; });
    return hits;
  }

  function doClick(el, dbl) {
    el.scrollIntoView({ block: 'center', behavior: 'auto' });
    flash(el);
    setTimeout(function () {
      if (el.focus) el.focus({ preventScroll: true });
      el.click();
      if (dbl) el.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    }, 220);
  }

  function guardedClick(hit, dbl) {
    if (RISKY.test(hit.label)) {
      pending = function () { doClick(hit.el, dbl); return 'Clicked “' + short(hit.label) + '”'; };
      flash(hit.el);
      ask('Click “' + short(hit.label) + '”? Say yes or no.');
      return null;
    }
    doClick(hit.el, dbl);
    return 'Clicked “' + short(hit.label) + '”';
  }

  function insertText(el, text) {
    if (el.type === 'password') return 'I won’t type into password fields.';
    el.focus();
    var ok = false;
    try { ok = document.execCommand('insertText', false, text); } catch (e) { ok = false; }
    if (!ok && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) {
      var proto = el.tagName === 'INPUT' ? HTMLInputElement.prototype : HTMLTextAreaElement.prototype;
      Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, el.value + text);
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    }
    return null;
  }

  function firstTextField() {
    var all = document.querySelectorAll('input:not([type]),input[type=text],input[type=search],input[type=email],input[type=url],textarea,[contenteditable=true],[role=searchbox],[role=textbox]');
    for (var i = 0; i < all.length; i++) if (visible(all[i])) return all[i];
    return null;
  }

  function typeTarget() {
    if (lastEditable && document.contains(lastEditable) && visible(lastEditable)) return lastEditable;
    var a = document.activeElement;
    if (isEditable(a)) return a;
    return firstTextField();
  }

  function pressKey(name) {
    var el = lastEditable && document.contains(lastEditable) ? lastEditable : document.activeElement || document.body;
    var map = { enter: ['Enter', 13], escape: ['Escape', 27], tab: ['Tab', 9], space: [' ', 32] };
    var k = map[name];
    if (name === 'tab') {
      var f = Array.prototype.filter.call(document.querySelectorAll('a[href],button,input,select,textarea,[tabindex]:not([tabindex="-1"])'), visible);
      var i = f.indexOf(document.activeElement);
      var next = f[(i + 1) % f.length];
      if (next) { next.focus(); flash(next); }
      return 'Moved to the next field';
    }
    ['keydown', 'keypress', 'keyup'].forEach(function (type) {
      el.dispatchEvent(new KeyboardEvent(type, { key: k[0], code: k[0] === ' ' ? 'Space' : k[0], keyCode: k[1], which: k[1], bubbles: true, cancelable: true }));
    });
    if (name === 'enter' && el.form && el.tagName === 'INPUT') {
      if (el.form.requestSubmit) el.form.requestSubmit(); else el.form.submit();
    }
    return 'Pressed ' + name;
  }

  function searchFor(text) {
    var sel = 'input[type=search],[role=searchbox],input[name=q],input[name=query],input[name=search],input[aria-label*=earch],input[placeholder*=earch],input[title*=earch]';
    var all = document.querySelectorAll(sel);
    var box = null;
    for (var i = 0; i < all.length; i++) if (visible(all[i])) { box = all[i]; break; }
    if (!box) return 'No search box on this page. Try “find ' + text + '”.';
    box.focus();
    flash(box);
    if (box.select) box.select();
    insertText(box, text);
    lastEditable = box;
    setTimeout(function () { pressKey('enter'); }, 120);
    return 'Searched for “' + short(text) + '”';
  }

  function short(s) { return s.length > 40 ? s.slice(0, 38) + '…' : s; }

  /* ---------- run an intent ---------- */

  function run(raw) {
    var it = parse(raw);
    heard(raw);
    clearBadges();
    if (!it) return say('Not a command I know: “' + short(clean(raw)) + '”. Say “help”.', true);

    if (pending && it.k !== 'yes' && it.k !== 'no') { pending = null; }
    switch (it.k) {
      case 'yes':
        if (!pending) return say('Nothing to confirm.');
        var p = pending; pending = null; return say(p());
      case 'no':
        pending = null; return say('Cancelled.');
      case 'stop': destroy(); return;
      case 'help': toggleHelp(true); return say('Here is what you can say.');
      case 'nope': return say('A web page can’t do “' + it.text + '”. Use the keyboard for that one.', true);
      case 'scroll': scrollByPx(it.notches * NOTCH_PX); return say('Scrolled ' + (it.notches > 0 ? 'down' : 'up'));
      case 'page': scrollByPx(Math.round(it.pages * window.innerHeight * 0.85)); return say('Scrolled ' + Math.abs(it.pages) + (Math.abs(it.pages) === 1 ? ' page ' : ' pages ') + (it.pages > 0 ? 'down' : 'up'));
      case 'edge':
        var t = scrollTarget() || window;
        t.scrollTo({ top: it.to === 'top' ? 0 : 1e9, behavior: reduceMotion ? 'auto' : 'smooth' });
        lastScroll = null;
        return say('Went to the ' + it.to);
      case 'repeat':
        if (!lastScroll || Date.now() - lastScroll.at > REPEAT_MS) return say('Nothing to repeat. Scroll first.', true);
        scrollByPx(Math.round(lastScroll.dy * it.scale)); return say(it.scale < 1 ? 'A little more' : 'Again');
      case 'back': history.back(); return say('Going back. Click the bookmark again on the new page.');
      case 'forward': history.forward(); return say('Going forward. Click the bookmark again on the new page.');
      case 'reload': location.reload(); return say('Reloading. Click the bookmark again after.');
      case 'key': return say(pressKey(it.key));
      case 'type':
        var el = typeTarget();
        if (!el) return say('Click a text box first, then say “type …”.', true);
        flash(el);
        var err = insertText(el, it.text);
        lastEditable = el;
        return say(err || 'Typed “' + short(it.text) + '”', !!err);
      case 'search': return say(searchFor(it.text));
      case 'find':
        var found = window.find ? window.find(it.text, false, false, true) : false;
        return say(found ? 'Found “' + short(it.text) + '”' : 'No “' + short(it.text) + '” on this page.', !found);
      case 'pick':
        var c = choices[it.n - 1];
        if (!c) return say(choices.length ? 'Say a number from 1 to ' + choices.length + '.' : 'Nothing is numbered. Say “click …” first.', true);
        choices = [];
        var r1 = guardedClick(c, false);
        return r1 && say(r1);
      case 'click':
        var hits = findClickables(it.text);
        if (!hits.length) return say('Nothing called “' + short(it.text) + '” is on screen.', true);
        var top = hits.filter(function (h) { return h.s === hits[0].s; });
        if (top.length > 1) {
          choices = top.slice(0, 9);
          choices.forEach(function (h, i) { badge(h.el, i + 1); });
          return say(choices.length + ' matches. Say “number 1” to “number ' + choices.length + '”.');
        }
        var r2 = guardedClick(hits[0], it.double);
        return r2 && say(r2);
    }
  }

  /* ---------- UI: one shadow root, page CSS cannot reach it ---------- */

  var host = document.createElement('div');
  host.setAttribute('data-voice-pilot', '');
  host.style.cssText = 'all:initial;position:fixed;inset:0;pointer-events:none;z-index:2147483647;';
  var root = host.attachShadow({ mode: 'open' });

  var css = document.createElement('style');
  css.textContent = [
    ':host{--ease-out:cubic-bezier(0.23,1,0.32,1);--ink:#f4f4f5;--dim:#a1a1aa;--bg:rgba(20,20,23,0.94);--line:rgba(255,255,255,0.1);--accent:#5b8cff;--warn:#f5a524}',
    '.pill{font:13px/1.4 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;color:var(--ink);text-align:left;letter-spacing:normal;position:fixed;right:16px;bottom:16px;width:300px;pointer-events:auto;background:var(--bg);border:1px solid var(--line);border-radius:14px;box-shadow:0 12px 32px rgba(0,0,0,0.28);padding:10px 10px 8px;backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px)}',
    '.row{display:flex;align-items:center;gap:8px}',
    '.mic{flex:none;width:30px;height:30px;border-radius:50%;border:0;background:#2a2a2f;color:var(--ink);cursor:pointer;display:grid;place-items:center;transition:transform 160ms var(--ease-out),background-color 160ms ease}',
    '.mic:active,.x:active,.q:active,.btn:active{transform:scale(0.97)}',
    '.mic.on{background:var(--accent)}',
    '.mic svg{width:15px;height:15px}',
    '.dot{position:absolute;inset:-3px;border-radius:50%;border:2px solid var(--accent);opacity:0}',
    '.mic.on .dot{animation:pulse 1.6s ease-out infinite}',
    '@keyframes pulse{0%{opacity:0.7;transform:scale(0.9)}100%{opacity:0;transform:scale(1.35)}}',
    '@media (prefers-reduced-motion:reduce){.mic.on .dot{animation:fade 1.6s ease infinite}@keyframes fade{0%{opacity:0.6}100%{opacity:0}}}',
    '.status{flex:1;min-width:0}',
    '.heard{color:var(--dim);font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.did{font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.did.warn{color:var(--warn)}',
    '.x,.q{flex:none;width:24px;height:24px;border:0;border-radius:6px;background:transparent;color:var(--dim);cursor:pointer;font:inherit;font-size:14px;transition:transform 160ms var(--ease-out),color 120ms ease}',
    '@media (hover:hover) and (pointer:fine){.x:hover,.q:hover{color:var(--ink)}}',
    'form{margin-top:8px}',
    'input{width:100%;box-sizing:border-box;background:#1c1c20;border:1px solid var(--line);border-radius:8px;color:var(--ink);font:inherit;padding:6px 8px;outline:none}',
    'input:focus{border-color:var(--accent)}',
    '.confirm{display:none;gap:6px;margin-top:8px}',
    '.confirm.show{display:flex}',
    '.btn{flex:1;border:0;border-radius:8px;padding:6px;font:inherit;font-weight:600;cursor:pointer;transition:transform 160ms var(--ease-out)}',
    '.yes{background:var(--warn);color:#1a1a1a}.no{background:#2a2a2f;color:var(--ink)}',
    '.help{display:none;margin-top:8px;border-top:1px solid var(--line);padding-top:8px;color:var(--dim);font-size:12px}',
    '.help.show{display:block}',
    '.help b{color:var(--ink);font-weight:500}',
    '.help div{padding:1px 0}',
    '.flash{position:fixed;border:2px solid var(--accent);border-radius:6px;box-shadow:0 0 0 4px rgba(91,140,255,0.25);pointer-events:none;transition:opacity 300ms var(--ease-out)}',
    '.badge{font-family:-apple-system,BlinkMacSystemFont,sans-serif;position:fixed;min-width:20px;height:20px;padding:0 5px;box-sizing:border-box;border-radius:10px;background:var(--accent);color:#fff;font-weight:700;font-size:12px;line-height:20px;text-align:center;pointer-events:none;box-shadow:0 2px 6px rgba(0,0,0,0.3)}'
  ].join('\n');
  try {
    var sheet = new CSSStyleSheet();
    sheet.replaceSync(css.textContent);
    root.adoptedStyleSheets = [sheet];
  } catch (err) {
    root.appendChild(css);
  }

  function h(tag, cls, text) {
    var el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text != null) el.textContent = text;
    return el;
  }

  function micIcon() {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    [['rect', { x: 9, y: 3, width: 6, height: 11, rx: 3 }], ['path', { d: 'M5 11a7 7 0 0 0 14 0M12 18v3' }]].forEach(function (d) {
      var e = document.createElementNS(ns, d[0]);
      for (var k in d[1]) e.setAttribute(k, d[1][k]);
      svg.appendChild(e);
    });
    return svg;
  }

  var pill = h('div', 'pill');
  var row = h('div', 'row');
  var mic = h('button', 'mic');
  mic.style.position = 'relative';
  mic.title = 'Start or pause listening (Esc pauses)';
  mic.appendChild(micIcon());
  mic.appendChild(h('span', 'dot'));
  var status = h('div', 'status');
  var heardEl = h('div', 'heard', 'Voice Pilot');
  var didEl = h('div', 'did', 'Starting…');
  status.appendChild(heardEl);
  status.appendChild(didEl);
  var qBtn = h('button', 'q', '?');
  qBtn.title = 'What can I say?';
  var xBtn = h('button', 'x', '×');
  xBtn.title = 'Close Voice Pilot';
  row.appendChild(mic); row.appendChild(status); row.appendChild(qBtn); row.appendChild(xBtn);

  var confirmRow = h('div', 'confirm');
  var yesBtn = h('button', 'btn yes', 'Yes, click it');
  var noBtn = h('button', 'btn no', 'Cancel');
  confirmRow.appendChild(yesBtn); confirmRow.appendChild(noBtn);

  var form = h('form');
  var input = h('input');
  input.placeholder = 'Or type a command, e.g. click Pricing';
  input.setAttribute('aria-label', 'Type a command');
  form.appendChild(input);

  var help = h('div', 'help');
  [
    ['scroll down', ' / up, a bit, a lot, 5'],
    ['page down', ', half a page up, top, bottom'],
    ['again', ', a little more'],
    ['click Pricing', ' → numbers if several, then “number 2”'],
    ['type hello', ' into the box you last clicked'],
    ['press enter', ', escape, tab'],
    ['search for flights', ' · find refund'],
    ['back', ', go forward, reload'],
    ['stop', ' closes · Esc pauses the mic']
  ].forEach(function (l) {
    var d = h('div');
    d.appendChild(h('b', null, l[0]));
    d.appendChild(document.createTextNode(l[1]));
    help.appendChild(d);
  });

  pill.appendChild(row); pill.appendChild(confirmRow); pill.appendChild(form); pill.appendChild(help);
  root.appendChild(pill);

  function heard(t) { heardEl.textContent = '“' + short(String(t).trim()) + '”'; }
  function say(t, warn) {
    if (t == null) return;
    didEl.textContent = t;
    didEl.className = warn ? 'did warn' : 'did';
    confirmRow.className = 'confirm';
  }
  function ask(t) {
    didEl.textContent = t;
    didEl.className = 'did warn';
    confirmRow.className = 'confirm show';
  }
  function toggleHelp(force) { help.className = (force === true || help.className === 'help') ? 'help show' : 'help'; }

  function flash(el) {
    var r = el.getBoundingClientRect();
    var f = h('div', 'flash');
    f.style.left = (r.left - 4) + 'px'; f.style.top = (r.top - 4) + 'px';
    f.style.width = (r.width + 8) + 'px'; f.style.height = (r.height + 8) + 'px';
    root.appendChild(f);
    setTimeout(function () { f.style.opacity = '0'; }, 500);
    setTimeout(function () { f.remove(); }, 900);
  }

  var badges = [];
  function badge(el, n) {
    var r = el.getBoundingClientRect();
    var b = h('div', 'badge', String(n));
    b.style.left = Math.max(2, r.left - 8) + 'px';
    b.style.top = Math.max(2, r.top - 8) + 'px';
    root.appendChild(b);
    badges.push(b);
  }
  function clearBadges() { badges.forEach(function (b) { b.remove(); }); badges = []; }
  function onScroll() { if (badges.length) { clearBadges(); if (choices.length) say('Numbers cleared after scrolling. Say “click …” again.'); choices = []; } }

  /* ---------- speech (Chrome / Edge send audio to their speech service) ---------- */

  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  var rec = null;
  var listening = false;

  function startListening() {
    if (!SR) { say('Voice needs Chrome or Edge. Type commands below.', true); return; }
    if (!rec) {
      rec = new SR();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = /^en/i.test(navigator.language || '') ? navigator.language : 'en-US';
      rec.onresult = function (e) {
        for (var i = e.resultIndex; i < e.results.length; i++) {
          var txt = e.results[i][0].transcript;
          if (e.results[i].isFinal) run(txt); else heard(txt + ' …');
        }
      };
      rec.onaudiostart = function () {
        gotAudio = true;
        quickEnds = 0;
        say('Listening… say “help”');
      };
      rec.onerror = function (e) {
        var why = {
          'not-allowed': 'Microphone blocked on this site. Click the mic icon in the address bar, allow it, then click the mic here.',
          'service-not-allowed': 'Chrome won’t run speech recognition on this site. Type commands below.',
          'audio-capture': 'No microphone available here. Another tab or app may be holding it. Type commands below.',
          'network': 'Chrome’s speech service can’t be reached from this site or network. Type commands below.',
          'language-not-supported': 'Speech language not supported. Type commands below.'
        }[e.error];
        if (e.error === 'no-speech' || e.error === 'aborted') return;
        stopListening(why || ('Voice stopped (' + e.error + '). Type commands below.'));
        didEl.className = 'did warn';
      };
      rec.onend = function () {
        if (!listening) return;
        if (!gotAudio && Date.now() - startedAt < 1500) quickEnds++;
        if (quickEnds >= 3) {
          stopListening('Chrome stopped voice on this site right away, with no reason given. Type commands below.');
          didEl.className = 'did warn';
          return;
        }
        restart();
      };
    }
    listening = true;
    quickEnds = 0;
    mic.className = 'mic on';
    say('Starting the microphone…');
    restart();
  }

  var startedAt = 0;
  var gotAudio = false;
  var quickEnds = 0;

  function restart() {
    startedAt = Date.now();
    gotAudio = false;
    try { rec.start(); } catch (err) { /* already started */ }
  }

  function stopListening(msg) {
    listening = false;
    mic.className = 'mic';
    if (rec) { try { rec.stop(); } catch (err) { /* idle */ } }
    say(msg || 'Paused. Click the mic to listen.');
  }

  /* ---------- wiring ---------- */

  function onKey(e) {
    if (e.key === 'Escape' && (listening || pending)) {
      pending = null;
      clearBadges();
      stopListening('Paused (Esc). Click the mic to listen.');
    }
  }

  mic.addEventListener('click', function () { if (listening) stopListening(); else startListening(); });
  xBtn.addEventListener('click', function () { destroy(); });
  qBtn.addEventListener('click', function () { toggleHelp(); });
  yesBtn.addEventListener('click', function () { run('yes'); });
  noBtn.addEventListener('click', function () { run('no'); });
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var v = input.value;
    input.value = '';
    if (v.trim()) run(v);
  });
  ['keydown', 'keyup', 'keypress'].forEach(function (t) { input.addEventListener(t, function (e) { e.stopPropagation(); }); });

  document.addEventListener('focusin', onFocusIn, true);
  window.addEventListener('keydown', onKey, true);
  window.addEventListener('scroll', onScroll, true);

  function destroy() {
    listening = false;
    if (rec) { try { rec.abort(); } catch (err) { /* idle */ } }
    document.removeEventListener('focusin', onFocusIn, true);
    window.removeEventListener('keydown', onKey, true);
    window.removeEventListener('scroll', onScroll, true);
    host.remove();
    delete window.__voicePilot;
  }

  if (isEditable(document.activeElement)) lastEditable = document.activeElement;
  (document.body || document.documentElement).appendChild(host);
  window.__voicePilot = { destroy: destroy, run: run, parse: parse };
  startListening();
})();
