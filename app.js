(() => {
  "use strict";

  // The association's name in Braille: the line of the opening screen and the cover.
  const NAME = ["⠚⠍⠷⠊⠡", "⠨⠃⠯⠁⠗", "⠇⠞⠌⠓⠊⠇", "⠺⠭⠙⠍⠡", "⠮⠺⠊", "⠁⠇⠨⠷⠁⠟⠡"];
  const SENTENCE = "جمعية إبصار لتأهيل وخدمة ذوي الإعاقة";
  const PAGES = window.REPORT_PAGES || {};
  const TOTAL = Math.max(...Object.keys(PAGES).map(Number));
  const OPENING_MS = 1700; // the cover, as in the presentation
  const CROSSING_MS = 900, RING_MS = 130;

  /* The report's outline: each chapter's opening motion and its dots. A dot is a title and the page it starts at,
     found by that page's own title so it follows the report as pages are added or merged. It holds every page up to the next dot. */
  const OUTLINE = [
    ["circle", [["الغلاف والفهرس", /./]]],
    ["curtain", [["كلمة خادم الحرمين الشريفين", /خادم الحرمين/], ["كلمة ولي العهد", /ولي العهد/]]],
    ["halftone", [["شركاؤنا", /الوحدات الإشرافية|شركاء/], ["قصة أثر", /قصة أثر/], ["إبصار في سطور", /إبصار في سطور/]]],
    ["columns", [["الأداء الاجتماعي", /الأداء الاجتماعي/], ["مقارنة عدد المستفيدين", /مقارنة عدد/],
      ["أرقام ومؤشرات خدمات المستفيدين", /أرقام ومؤشرات/], ["مبادرات نوعية تعزّز جودة حياة المستفيدين", /مبادرات نوعية/]]],
    ["ripples", [["حصاد عام من العطاء وإنجازات تصنع الأثر 2026م", /حصاد عام/], ["برامج ومشاريع تجسّد العطاء 2026م", /برامج ومشاريع/],
      ["أوسمة تقدير 2026م", /أوسمة/]]],
    ["slant", [["المحافظ الاستراتيجية", /المحافظ الاستراتيجية/], ["محفظة الخدمات والبرامج", /^مسار|الخدمات والبرامج/],
      ["محفظة التميز والتمكين المؤسسي", /التميز والتمكين/], ["محفظة التوسع والاتصال المؤسسي", /التوسع والاتصال/],
      ["محفظة تنمية الموارد", /تنمية الموارد/]]]
  ];
  const TONES = ["teal", "gold", "blue"];
  const DIGITS = "⠚⠁⠃⠉⠙⠑⠋⠛⠓⠊", NUMBER_SIGN = "⠼";
  const raisedIn = (ch) => [1, 2, 3, 4, 5, 6].filter((d) => (ch.codePointAt(0) - 0x2800) & (1 << (d - 1)));

  let last = 0;
  const chapters = OUTLINE.map(([effect, dots], number) => ({ number, effect, titles: dots.flatMap(([name, starts]) => {
    for (let p = last + 1; p <= TOTAL; p++) if (starts.test(PAGES[p]?.title || "")) { last = p; return [{ name, from: p }]; }
    return [];
  }) })).filter((c) => c.titles.length);
  const titles = chapters.flatMap((c) => c.titles.map((x) => Object.assign(x, { chapter: c })));
  titles.forEach((x, i) => { x.to = i + 1 < titles.length ? titles[i + 1].from - 1 : TOTAL; });
  const titleAt = (p) => titles.findLast((x) => x.from <= p) || titles[0];
  const titleOf = (p) => PAGES[p]?.title || `صفحة ${p}`;

  const root = document.documentElement;
  const stage = document.getElementById("stage");
  const isStill = () => root.classList.contains("still");

  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };
  const link = (cls, text, p) => {
    const a = el("a", cls, text);
    a.href = `#/${p}`;
    return a;
  };
  const picture = (src, alt) => {
    const img = el("img");
    img.src = src;
    img.alt = alt || "";
    return img;
  };
  const spot = (d) => `${((d - 1) % 3) + 1} / ${d > 3 ? 2 : 1}`;

  /* ---------- The line on top: chapter numbers in Braille, a dot under them for every title ---------- */
  let touchedAt = -Infinity;

  const brailleCell = (ch) => {
    const cell = el("div", "cell");
    raisedIn(ch).forEach((d) => { const i = el("i"); i.style.gridArea = spot(d); cell.append(i); });
    return cell;
  };

  // The association's name. Its first dot is the one that opens the report.
  function buildName() {
    const box = el("div", "line name"), row = el("div", "row");
    box.setAttribute("role", "img");
    box.setAttribute("aria-label", `سطر برايل: ${SENTENCE}`);
    row.dir = "ltr"; // Braille reads left to right, in Arabic too
    NAME.forEach((cells) => {
      const word = el("div", "word");
      word.append(...[...cells].map(brailleCell));
      row.append(word);
    });
    row.querySelectorAll("i").forEach((i, n) => i.style.setProperty("--i", n + 1));
    row.querySelector("i").classList.add("origin");
    box.append(row);
    return box;
  }

  function buildLine(current) {
    const nav = el("nav", "line chapters");
    nav.setAttribute("aria-label", "فصول التقرير");
    const row = el("div", "row"), tip = el("div", "tip");
    row.dir = "ltr"; // the chapters run left to right, as Braille is written
    tip.setAttribute("aria-hidden", "true"); // the lit dot and the page's own heading say the same
    const here = titleAt(current), links = [];
    chapters.forEach((ch) => {
      const group = el("div", ch === here.chapter ? "chapter on" : "chapter"), head = el("div", "num"), dots = el("div", "dots");
      group.setAttribute("role", "group");
      group.setAttribute("aria-label", ch.number ? `الفصل ${ch.number}` : "البداية");
      head.setAttribute("aria-hidden", "true");
      if (ch.number) {
        const n = el("div", "digits6");
        n.append(...[NUMBER_SIGN, ...[...String(ch.number)].map((d) => DIGITS[d])].map(brailleCell));
        head.append(n);
      }
      ch.titles.forEach((x) => {
        const a = link("dot", null, x.from);
        a.dataset.page = x.from;
        a.setAttribute("aria-label", `${x.name}، صفحة ${x.from}`);
        a.tabIndex = x === here ? 0 : -1;
        if (x === here) { a.setAttribute("aria-current", x.from === current ? "page" : "true"); a.classList.add("origin"); }
        else if (x.from < here.from) a.classList.add("seen");
        a.append(el("i"));
        dots.append(a);
        links.push(a);
      });
      group.append(head, dots);
      row.append(group);
    });
    const lit = links[titles.indexOf(here)];

    // The card under the line: this page by itself, or the title being pointed at.
    let hot = null;
    const fill = (a) => {
      const x = titles[links.indexOf(a)], own = a === lit;
      tip.replaceChildren(el("b", null, own ? current : x.from), el("span", null, own ? titleOf(current) : x.name));
      if (own && x.to > x.from) tip.append(el("small", null, `${current - x.from + 1} من ${x.to - x.from + 1}`));
    };
    const place = () => {
      const n = nav.getBoundingClientRect(), r = (hot || lit).getBoundingClientRect(), half = tip.offsetWidth / 2 + 12;
      tip.style.left = `${Math.min(n.width - half, Math.max(half, r.left - n.left + r.width / 2))}px`;
    };
    const point = (a) => {
      if (a === hot) return;
      hot?.classList.remove("hot");
      hot = a;
      a?.classList.add("hot");
      row.classList.toggle("aim", !!a);
      fill(a || lit);
      place();
    };
    fill(lit);
    const watch = new ResizeObserver(place); // first layout, a new window size, and the font arriving
    watch.observe(nav);
    watch.observe(tip);

    // Anywhere on a chapter picks its nearest dot, so nobody has to hit a small circle.
    const nearest = (e) => {
      const inside = [...row.children].find((g) => {
        const b = g.getBoundingClientRect();
        return e.clientX >= b.left - 6 && e.clientX <= b.right + 6 && e.clientY >= b.top - 4 && e.clientY <= b.bottom + 4;
      });
      if (!inside) return null;
      const gap = (a) => { const b = a.getBoundingClientRect(); return Math.abs(e.clientX - b.left - b.width / 2); };
      return [...inside.querySelectorAll(".dot")].reduce((x, y) => (gap(y) < gap(x) ? y : x));
    };
    row.addEventListener("pointermove", (e) => point(nearest(e)));
    row.addEventListener("pointerleave", () => point(null));
    row.addEventListener("pointercancel", () => point(null));
    const press = (e) => {
      if (e.pointerType === "mouse") return;
      row.setPointerCapture(e.pointerId); // slide along the line, lift to open
      point(nearest(e));
    };
    row.addEventListener("pointerdown", press);
    // A press that interrupts a crossing is handed over by the listener below.
    row.takeOver = (e) => {
      const a = nearest(e);
      if (!a) return;
      if (e.pointerType !== "mouse") return press(e);
      touchedAt = e.timeStamp;
      location.hash = a.hash;
    };
    row.addEventListener("pointerup", (e) => {
      if (e.pointerType === "mouse") return;
      const a = nearest(e);
      point(null);
      touchedAt = e.timeStamp;
      if (a) location.hash = a.hash;
    });
    row.addEventListener("click", (e) => {
      if (e.detail === 0) return; // keyboard or screen reader: the link itself
      e.preventDefault();
      e.stopPropagation();
      if (e.timeStamp - touchedAt < 700) return; // already opened on lift
      const a = nearest(e);
      if (a) location.hash = a.hash;
    });
    row.addEventListener("focusin", (e) => e.target.matches(":focus-visible") && point(e.target));
    row.addEventListener("focusout", () => point(null));
    row.addEventListener("keydown", (e) => {
      const i = links.indexOf(document.activeElement);
      const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: links.length - 1 }[e.key];
      if (i < 0 || to === undefined) return;
      e.preventDefault();
      e.stopPropagation();
      const next = links[Math.min(links.length - 1, Math.max(0, to))];
      links.forEach((n) => { n.tabIndex = n === next ? 0 : -1; });
      next.focus();
    });

    nav.append(row, tip);
    return nav;
  }

  /* ---------- Pages ---------- */
  const toneOf = (p) => TONES[titleAt(p).chapter.number % 3];

  // Pages without a picture carry their chapter's number, enlarged.
  function buildArt(p) {
    const art = el("div", `art ${toneOf(p)}`);
    art.dir = "ltr";
    art.setAttribute("aria-hidden", "true");
    const cell = el("div", "giant"), raised = raisedIn(DIGITS[titleAt(p).chapter.number]);
    for (let d = 1; d <= 6; d++) {
      const n = raised.indexOf(d), s = el("i", n === 0 ? "up here" : n > 0 ? "up" : "");
      s.style.gridArea = spot(d);
      s.style.setProperty("--n", Math.max(0, n));
      cell.append(s);
    }
    art.append(cell);
    return art;
  }

  // The strokes of the word إبصار in the logo, enlarged; its circle becomes the window on the photo.
  function buildMark(image) {
    const art = el("div", "mark-wrap"), mark = el("div", "mark");
    const eye = el("div", "eye");
    eye.append(picture(image.src, image.alt));
    mark.append(el("i", "field"), el("i", "bar reh"), el("i", "bar alef"), el("i", "bar tooth"), eye);
    art.append(mark);
    return art;
  }

  function buildCoverText() {
    const text = el("div", "text");
    const logo = el("div", "logo rise");
    logo.setAttribute("role", "img");
    logo.setAttribute("aria-label", "شعار جمعية إبصار الخيرية");
    const h1 = el("h1", "cover-title");
    h1.tabIndex = -1;
    h1.setAttribute("aria-label", "التقرير السنوي 2026م");
    const year = el("span", "year");
    [..."2026"].forEach((c, i) => {
      const s = el("span", "digit", c);
      s.style.setProperty("--n", i);
      year.append(s);
    });
    // Digits are separate boxes, so keep them in number order inside the right-to-left line.
    const digits = el("span", "digits");
    digits.dir = "ltr";
    digits.append(...year.childNodes);
    const suffix = el("span", "digit suffix", "م");
    suffix.style.setProperty("--n", 4);
    year.append(digits, suffix);
    h1.append(el("span", "wipe", "التقرير السنوي"), year);
    // The Braille line, in letters.
    const org = el("p", "org wipe");
    org.append(el("b", null, "جمعية إبصار"), el("span", null, "لتأهيل وخدمة ذوي الإعاقة"));
    text.append(logo, h1, el("i", "rule"), org);
    return text;
  }

  /* ---------- Content blocks, after the look of Ebsar's own printed reports ---------- */
  const NS = "http://www.w3.org/2000/svg";
  const svg = (tag, attrs) => {
    const n = document.createElementNS(NS, tag);
    Object.entries(attrs).forEach(([k, v]) => n.setAttribute(k, v));
    return n;
  };
  // Signs such as + and % must stay on the correct side of the number inside Arabic text.
  const figure = (value) => { const b = el("bdi", null, value); b.dir = "ltr"; return b; };

  function buildStats(stats, dense) {
    const dl = el("dl", dense ? "tabs dense" : "tabs");
    dl.classList.add(`n${stats.length}`);
    stats.forEach(([value, label, unit, page]) => {
      const card = el("div", "tab"), dd = el("dd");
      dd.append(figure(value));
      if (unit) dd.append(" ", el("small", null, unit));
      const dt = el("dt");
      dt.append(page ? link("", label, page) : label);
      card.append(dt, dd);
      dl.append(card);
    });
    return dl;
  }

  function buildList(items, start = 1) {
    const ol = el("ol", "list");
    ol.start = start;
    items.forEach((text, i) => {
      const li = el("li"), n = el("i", null, start + i);
      n.setAttribute("aria-hidden", "true");
      li.append(n, el("span", null, text));
      ol.append(li);
    });
    return ol;
  }

  function buildRail({ on, items }) {
    const nav = el("ol", "rail");
    nav.setAttribute("aria-label", "مسارات المحفظة");
    items.forEach(([name, page], i) => {
      const li = el("li"), a = link(i === on ? "on" : "", name, page);
      if (i === on) a.setAttribute("aria-current", "step");
      li.append(a);
      nav.append(li);
    });
    return nav;
  }

  const starRow = (n) => {
    const s = el("p", "stars");
    s.setAttribute("role", "img");
    s.setAttribute("aria-label", `${n} من 5 نجوم`);
    for (let i = 1; i <= 5; i++) s.append(el("span", i <= n ? "full" : "", "★"));
    return s;
  };

  function buildPeople(people) {
    const ul = el("ul", `people n${people.length}`);
    people.forEach(([src, name, role]) => {
      const li = el("li");
      li.append(picture(src, ""), el("b", null, name));
      if (role) li.append(el("span", null, role));
      ul.append(li);
    });
    return ul;
  }

  function buildLogos(logos, big) {
    const ul = el("ul", big ? "logos big" : "logos");
    logos.forEach(([src, name]) => {
      const li = el("li");
      li.append(picture(src, name));
      ul.append(li);
    });
    return ul;
  }

  function buildReviews(reviews) {
    const ul = el("ul", "reviews");
    reviews.forEach(([name, stars, text]) => {
      const li = el("li");
      li.append(starRow(stars), el("p", null, text), el("b", null, name));
      ul.append(li);
    });
    return ul;
  }

  function buildPoints(points) {
    const dl = el("dl", "points");
    points.forEach(([name, text]) => {
      const d = el("div");
      d.append(el("dt", null, name), el("dd", null, text));
      dl.append(d);
    });
    return dl;
  }

  function buildIndex(items) {
    const ol = el("ul", "index");
    items.forEach(([name, page]) => {
      const li = el("li"), a = link("", null, page);
      a.append(el("span", null, name), el("b", null, page));
      li.append(a);
      ol.append(li);
    });
    return ol;
  }

  function buildValues(values) {
    const ul = el("ul", "values");
    values.forEach((v, i) => ul.append(el("li", TONES[i % 3], v)));
    return ul;
  }

  // A ring of one or more parts. Every part is also written out beside or inside it.
  function buildRing(parts, total, middle, caption) {
    const wrap = el("div", "ring");
    const box = svg("svg", { viewBox: "0 0 200 200", "aria-hidden": "true" });
    const r = 80, round = 2 * Math.PI * r, gap = parts.length > 1 ? 5 : 0;
    box.append(svg("circle", { cx: 100, cy: 100, r, class: "track" }));
    let from = 0;
    parts.forEach((v, i) => {
      const len = (v / total) * round;
      const c = svg("circle", { cx: 100, cy: 100, r, class: `arc ${TONES[i % 3]}`, "stroke-dasharray": `${len - gap} ${round}`, "stroke-dashoffset": -from, transform: "rotate(-90 100 100)" });
      c.style.setProperty("--len", len);
      c.style.setProperty("--from", -from);
      from += len;
      box.append(c);
    });
    const mid = el("p", "mid");
    mid.append(figure(middle), el("span", null, caption));
    wrap.append(box, mid);
    return wrap;
  }

  function buildLegend(parts) {
    const sum = parts.reduce((n, x) => n + x[1], 0);
    const dl = el("dl", "legend");
    parts.forEach(([name, value], i) => {
      const d = el("div", TONES[i % 3]), dd = el("dd");
      dd.append(figure(String(value)), " ", el("small", null, `${((value / sum) * 100).toFixed(1)}%`));
      d.append(el("dt", null, name), dd);
      dl.append(d);
    });
    return dl;
  }

  function buildBars(items, upright, caption) {
    const max = Math.max(...items.map((x) => x[1]));
    const box = el("figure", "bars-box"), dl = el("dl", upright ? "columns" : "bars");
    if (caption) box.append(el("figcaption", null, caption));
    items.forEach(([name, value], i) => {
      const d = el("div", upright ? (i === items.length - 1 ? "teal" : "blue") : "teal"), dd = el("dd"), bar = el("i");
      bar.style.setProperty("--v", value / max);
      bar.style.setProperty("--n", i);
      dd.append(bar, figure(String(value)));
      d.append(el("dt", null, name), dd);
      dl.append(d);
    });
    box.append(dl);
    return box;
  }

  // Raised dots that carry the page's figures.
  function buildDots(dots, tone) {
    const box = el("dl", `figures ${tone} n${dots.length}`);
    dots.forEach(([value, label]) => {
      const d = el("div"), dd = el("dd");
      dd.append(figure(value));
      d.append(el("dt", null, label), dd);
      box.append(d);
    });
    return box;
  }

  function buildVisual(p, data) {
    const field = (cls, ...nodes) => { const f = el("div", `scene ${cls}`); f.append(...nodes); return f; };
    if (data.photo) {
      const fig = el("figure", "photo");
      fig.append(picture(...data.photo));
      return fig;
    }
    if (data.portrait) return field("portrait", picture(...data.portrait));
    if (data.face) return field("face", picture(...data.face));
    if (data.photos) return field(`stack n${data.photos.length}`, ...data.photos.map((x) => picture(...x)));
    if (data.object) return field("award", picture(...data.object));
    if (data.dots) return field("", buildDots(data.dots, toneOf(p)));
    if (data.donut) return field("", buildRing(data.donut.parts.map((x) => x[1]), data.donut.parts.reduce((n, x) => n + x[1], 0), data.donut.total, data.donut.label));
    if (data.ring) return field("", buildRing([data.ring[2]], 100, data.ring[0], data.ring[1]));
    if (data.columns) return field("", buildBars(data.columns, true));
    if (data.bars) return field("", buildBars(data.bars, false, data.caption));
    return buildArt(p);
  }

  function buildText(p) {
    const data = PAGES[p] || {};
    const text = el("div", "text"), head = el("header", "head");
    const h1 = el("h1", "wipe", titleOf(p));
    h1.tabIndex = -1;
    head.append(h1);
    if (data.sub) head.append(el("p", "sub", data.sub));
    text.append(head);
    let i = 0;
    const add = (n) => { n.classList.add("rise"); n.style.setProperty("--n", i++); text.append(n); };
    if (!PAGES[p]) add(el("p", "lead", "هذه الصفحة بانتظار المحتوى."));
    if (data.rail) add(buildRail(data.rail));
    if (data.lead) add(el("p", "lead", data.lead));
    if (data.stars) add(starRow(data.stars));
    if (data.quote) add(el("blockquote", null, data.quote));
    if (data.body) {
      const box = el("div", "prose");
      box.append(...data.body.map((t) => el("p", null, t)));
      add(box);
    }
    if (data.points) add(buildPoints(data.points));
    if (data.list) { const l = buildList(data.list, data.start); if (data.short) l.classList.add("short"); add(l); }
    if (data.stats) add(buildStats(data.stats, data.dense));
    (data.groups || []).forEach(([name, stats]) => {
      const g = el("section", "group");
      g.append(el("h2", null, name), buildStats(stats));
      add(g);
    });
    if (data.donut) add(buildLegend(data.donut.parts));
    if (data.note) add(el("p", "note", data.note));
    if (data.people) add(buildPeople(data.people));
    if (data.logos) add(buildLogos(data.logos, data.big));
    if (data.reviews) add(buildReviews(data.reviews));
    if (data.values) add(buildValues(data.values));
    if (data.index) add(buildIndex(data.index));
    return text;
  }

  /* ---------- Slides designed in v2 (site/v2/pages.js) ---------- */
  const V2 = window.V2 || { slides: new Set() };
  let slideSheet = null;

  // The slide sits in its own shadow tree, so its styles and this site's never touch.
  function buildSlide(p) {
    const data = PAGES[p], host = el("div", "slide"), root = host.attachShadow({ mode: "open" });
    if (!slideSheet) { slideSheet = new CSSStyleSheet(); slideSheet.replaceSync(V2.css + SLIDE_FIT); }
    root.adoptedStyleSheets = [slideSheet];
    const body = el("div", data.cover ? "layer white cover-l" : "layer white"), slide = V2.build(p);
    const count = el("div", "counter"), hint = el("div", "hint");
    count.innerHTML = `<b>${V2.pad(p)}</b><span>${data.bare ? "" : V2.esc(data.sub || data.title)}</span>`;
    count.setAttribute("aria-hidden", "true"); // the lit dot already names the page
    hint.innerHTML = "<i></i><span>انقر للمتابعة</span>";
    hint.setAttribute("aria-hidden", "true");
    body.append(slide, count, hint);
    if (!data.cover) { const mark = el("div", "mark"); mark.append(picture("v2/logo.svg", "")); body.append(mark); }
    root.append(body);
    // As in v2, text set in columns gets slightly smaller until the slide fits its screen.
    const columns = root.querySelector(".lt-body, .ms-wall");
    if (columns) {
      const fit = () => {
        columns.removeAttribute("style");
        const phone = host.clientWidth <= 760; // there the slide scrolls
        const wide = () => columns.scrollWidth > columns.clientWidth + 1;
        const spills = () => wide() || (!phone && slide.scrollHeight > slide.clientHeight + 2);
        let size = parseFloat(getComputedStyle(columns.querySelector("p")).fontSize);
        while (spills() && size > 12.5) columns.style.setProperty("--lt-fs", `${(size -= 0.25)}px`);
        if (wide()) columns.style.cssText = "height: auto; max-height: none; column-fill: balance"; // short screen: scroll instead
      };
      new ResizeObserver(fit).observe(host);
      root.querySelectorAll("img").forEach((i) => i.complete || i.addEventListener("load", fit, { once: true }));
      // Fonts arrive after the first measure and change the width of the text.
      const refit = () => { if (host.isConnected) fit(); else document.fonts.removeEventListener("loadingdone", refit); };
      document.fonts.addEventListener("loadingdone", refit);
    }
    else { // any other slide that is taller than its screen is drawn slightly smaller
      // A part centred in too little room grows upwards, over the title, which scrollHeight does not tell.
      const covers = () => {
        const head = !slide.matches(".bare, .thanks2") && [...slide.children].find((e) => e.querySelector("h1, h2"));
        return head && [...slide.children].some((e) => e !== head && e.textContent.trim() && !e.matches(".media") && getComputedStyle(e).position !== "absolute"
          && e.offsetTop < head.offsetTop + head.offsetHeight + (slide.matches(".always") ? 14 : -1) && e.offsetTop + e.offsetHeight > head.offsetTop + 1
          && e.offsetLeft < head.offsetLeft + head.offsetWidth - 1 && e.offsetLeft + e.offsetWidth > head.offsetLeft + 1);
      };
      const tooTall = () => {
        const text = slide.querySelector(":scope > .lp-main"), box = getComputedStyle(slide);
        return text && text.offsetHeight > slide.clientHeight - parseFloat(box.paddingTop) - parseFloat(box.paddingBottom) + 2;
      };
      const shrink = () => {
        slide.style.zoom = "";
        if (host.clientWidth <= 760) return;
        for (let k = 0.98; k >= 0.8 && (slide.scrollHeight > slide.clientHeight + 2 || covers() || tooTall()); k -= 0.02) slide.style.zoom = k;
      };
      new ResizeObserver(shrink).observe(host);
      root.querySelectorAll("img").forEach((i) => i.complete || i.addEventListener("load", shrink, { once: true }));
      const again = () => { if (host.isConnected) shrink(); else document.fonts.removeEventListener("loadingdone", again); };
      document.fonts.addEventListener("loadingdone", again);
    }
    // Each click shows one more step of the slide.
    let step = 0;
    host.start = (all) => { if (!step) host.reveal(all); };
    host.reveal = (all) => {
      const steps = slide._steps;
      if (step >= steps.length) return false;
      do steps[step++].classList.add("on"); while (all && step < steps.length);
      hint.classList.toggle("done", step >= steps.length);
      return true;
    };
    return host;
  }
  // What the slides need to sit under this site's line, which is taller than v2's.
  const SLIDE_FIT = `
    :host { font-family: var(--ar); line-height: normal; color: var(--navy); }
    .layer.layer { background: none; }
    /* A size still in transition measures as the old one, and the text would never be fitted. */
    @media (prefers-reduced-motion: reduce) { *, *::before, *::after { transition: none !important; } }
    .layer.cover-l .cover { background: none; }
    .page.toc { align-content: safe center; }
    @container (max-width: 1000px) { .page.toc { margin-bottom: 58px; padding-bottom: 12px; } }
    @container (max-width: 760px) {
      .page:not(.cover) { margin-bottom: 58px; padding-bottom: 12px; }
      .page:not(.cover):not(.speech) { grid-template-columns: minmax(0, 1fr); }
      .page.toc { align-content: start; }
      .page.letter { grid-template-rows: auto auto; }
      .page.letter > .lt-body { columns: 1; height: auto; max-height: none; }
      .page.letter > .lt-body p { text-align: start; }
      .page .lt-face { margin: 0; }
      .page .round { margin-inline: auto; }
      .page .kp-splits.n2 { grid-template-columns: minmax(0, 1fr); }
      /* Numbers: as many boxes in a row as can show their words whole. */
      .page :is(.du-nums, .lp-nums, .pf-stats, .rs3-stats):is(*, .n1, .n2, .n3, .n4, .n8) { grid-template-columns: repeat(auto-fit, minmax(min(100%, 138px), 1fr)); width: 100%; justify-self: stretch; }
      .page .tk-stats:is(*, .n7, .n11, .n13, .n14, .n15) { grid-template-columns: repeat(auto-fit, minmax(min(100%, 126px), 1fr)); }
      /* A slide taller than the phone starts at its top and scrolls. */
      .page:not(.cover):not(.speech):not(.letter):not(.toc) { align-content: safe center !important; grid-template-rows: none !important; grid-auto-rows: max-content; }
      .page:not(.cover):not(.speech):not(.letter) > :is(.head, .text, .media, .lp-main) { align-self: start; }
      .page .du-row.n1 .du-card, .page.messages > .ms-wall { grid-template-columns: minmax(0, 1fr) !important; }
      .page .du-row.n1 .du-top { order: 0; height: 200px; }
      .page .du-row.n1 .du-art { clip-path: none; }
      .page.page.fp > :is(.head, .text, .media) { grid-area: auto; }
      .page.page.fp > .media { justify-self: center; order: 1; }
      .page.page.fp > .text { order: 2; }
      .page.page.cards-step > :is(.head, .text, .media) { grid-area: auto; }
      .page.page.cards-step > .media .frame { height: auto; aspect-ratio: 4 / 3; }
      .page .rs3-row, .page.page.pf .pf-groups:has(.pf-ring.photo) { grid-template-columns: minmax(0, 1fr); }
      .page .pf-ring.photo { min-height: 210px; }
      .page.speech { display: flex; flex-direction: column; align-items: center; justify-content: safe center; gap: 24px; padding: 14px 20px 12px; overflow: hidden auto; }
      .page.speech .sp-photo.framed, .page.speech .sp-text { position: static; translate: none; flex: none; }
      .page.speech .sp-photo.framed { width: min(56cqw, 30cqh); }
      .page.speech .sp-text { width: 100%; }
      .sp-head h2 { white-space: normal; font-size: var(--h-size); }
      .sp-quote { text-align: start; text-align-last: auto; }
      .sp-sig img { width: min(62cqw, 300px); }
    }
    /* Ten boxes in rows of four: the unit goes under its number, as in .lp-nums, or it runs over the icon. */
    @container (min-width: 1100px) { .page .pf-stats.n10 { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
    .page .pf-stats.n10 b small { display: block; margin: 2px 0 0; font-size: .55em; }
    /* The index in chapters: one under the other on phones. */
    @container (max-width: 760px) {
      .page.page.page.toc2 { grid-template-rows: none; grid-auto-rows: max-content; align-content: start !important; }
      .page.page.page.toc2 .t2-grid { grid-template-columns: minmax(0, 1fr); }
      .page.page.page.toc2 :is(.t2-col, .t2-sec) { grid-column: 1 !important; grid-row: auto !important; min-width: 0; }
    }
    @container (max-width: 360px) {
      .page.page.page .kp-top { grid-template-columns: minmax(0, 1fr); }
      .page .ms { overflow-wrap: anywhere; }
    }
  `;

  function buildLayer(p, ground) {
    const layer = el("div", `layer ${ground}`);
    layer.append(p < 2 ? buildName() : buildLine(p));
    if (V2.slides.has(p)) {
      layer.classList.add("is-slide");
      if (PAGES[p].cover) layer.classList.add("is-cover");
      layer.append(buildSlide(p));
      return layer;
    }
    const main = el("main", p === 0 ? "opening" : PAGES[p]?.cover ? "page cover" : "page");
    if (p === 0) {
      const h1 = el("h1", "sr", `التقرير السنوي 2026م، ${SENTENCE}`);
      h1.tabIndex = -1;
      main.append(h1, link("invite", matchMedia("(pointer: coarse)").matches ? "المس النقطة لفتح التقرير" : "اضغط Enter أو النقطة لفتح التقرير", 1));
      layer.classList.add("is-opening");
      layer.addEventListener("click", (e) => { if (!e.target.closest("a")) location.hash = "#/1"; });
    } else {
      const data = PAGES[p] || {}, layout = data.layout;
      if (layout) main.classList.add(layout);
      if (data.cover) main.append(buildCoverText(), buildMark(data.image));
      else {
        main.append(buildText(p));
        if (layout === "divider" && !data.photo) main.classList.add("verse");
        else if (layout !== "wide" && layout !== "verse") main.append(buildVisual(p, data));
      }
    }
    layer.append(main);
    return layer;
  }

  /* ---------- The crossing: a dot grows until it is the page ---------- */
  let current = -1, layer = null, ground = "white", settle = null, goingBack = false;

  // Each chapter opens its pages in its own way. A shape at time t (0 to 1), from the lit dot at x, y.
  const SHAPES = {
    circle: (t, { x, y, r, reach }) => `circle(${r + (reach - r) * t}px at ${x}px ${y}px)`,
    curtain: (t, { x, w }) => `inset(0 ${(w - x) * (1 - t)}px 0 ${x * (1 - t)}px)`,
    columns: (t, { x, w, h }) => { // bars of a chart, the nearest to the dot first
      const n = 9, bar = w / n, far = Math.max(x, w - x), pts = [];
      for (let i = 0; i < n; i++) {
        const late = (Math.abs((i + 0.5) * bar - x) / far) * 0.45, up = Math.min(1, Math.max(0, (t - late) / 0.55));
        pts.push(`${i * bar}px ${h * (1 - up)}px`, `${(i + 1) * bar + 0.5}px ${h * (1 - up)}px`);
      }
      return `polygon(0px ${h + 1}px, ${pts.join(", ")}, ${w}px ${h + 1}px)`;
    },
    ripples: (t, { x, y, reach }) => { // a disc with two rings running ahead of it
      const ring = (r) => { r = Math.max(0.01, r); return `M ${x - r} ${y} a ${r} ${r} 0 1 0 ${2 * r} 0 a ${r} ${r} 0 1 0 ${-2 * r} 0 Z`; };
      const edge = [1, 1.14, 1.32, 1.46, 1.58].map((k, i) => reach * Math.max(0, t * (1 + i * 0.06) * k - i * 0.05 * (1 - t)));
      return `path(evenodd, "${edge.map(ring).join(" ")}")`;
    },
    slant: (t, { w, h }) => { // a path crossing the screen in reading direction
      const lean = h * 0.55, edge = w - (w + lean) * t;
      return `polygon(${edge + lean}px 0px, ${w + lean}px 0px, ${w + lean}px ${h}px, ${edge}px ${h}px)`;
    }
  };
  let halftone = false;
  try { CSS.registerProperty({ name: "--hole", syntax: "<length>", inherits: false, initialValue: "0px" }); halftone = true; } catch {}

  function framesFor(host, p) {
    const dot = (host.querySelector(".origin i") || host.querySelector(".origin")).getBoundingClientRect(), b = host.getBoundingClientRect();
    const o = { x: dot.left - b.left + dot.width / 2, y: dot.top - b.top + dot.height / 2, r: dot.width / 2, w: b.width, h: b.height };
    o.reach = Math.ceil(Math.hypot(Math.max(o.x, o.w - o.x), Math.max(o.y, o.h - o.y)));
    const effect = p < 2 ? "circle" : titleAt(p).chapter.effect;
    if (effect === "halftone" && halftone) { // a field of Braille dots that grow until they are the page
      return [0, 1].map((t) => ({ clipPath: SHAPES.circle(Math.min(1, t), o), "--hole": `${t * 21}px` }));
    }
    const shape = SHAPES[effect] || SHAPES.circle, steps = shape === SHAPES.circle || shape === SHAPES.curtain ? 1 : 40;
    return Array.from({ length: steps + 1 }, (_, i) => ({ clipPath: shape(i / steps, o) }));
  }

  // Fetch the next page's pictures early, so they are there when its dot opens.
  const warm = (p) => {
    const d = PAGES[p];
    if (d) [d.photo, d.portrait, d.face, d.object, d.cutout, ...(d.photos || []), ...(d.people || [])].forEach((x) => { const src = typeof x === "string" ? x : x?.[0] || x?.src; if (src) new Image().src = src; });
  };

  function show(p) {
    if (p === current) return;
    settle?.();
    const back = goingBack;
    goingBack = false;
    const old = layer, from = current, first = !old;
    const closing = !first && (back || p === 0);
    // Each crossing inverts the ground, so the circle is always visible.
    // The v2 slides are all white; between two of them a navy ring runs ahead of the circle instead.
    const under = ground;
    ground = V2.slides.has(p) ? "white" : first || ground === "white" ? "navy" : "white";
    current = p;
    layer = buildLayer(p, ground);

    const ms = isStill() ? 0 : from === 0 ? OPENING_MS : CROSSING_MS;
    layer.style.setProperty("--d", `${first ? 100 : Math.round(ms * (closing ? 0.35 : 0.5))}ms`);
    if (closing) old.before(layer); else stage.append(layer);

    const slide = layer.querySelector(".slide"); // its first step shows as the circle opens
    if (slide) setTimeout(() => slide.start(isStill()), first ? 60 : Math.round(ms * 0.55));

    document.title = p > 1 ? `${titleOf(p)} | التقرير السنوي 2026م لجمعية إبصار` : "التقرير السنوي 2026م | جمعية إبصار الخيرية";
    document.querySelector('meta[name="theme-color"]').content = ground === "navy" ? "#13314f" : slide ? "#ffffff" : "#faf8f4";
    warm(p + 1);
    if (first) return;

    old.inert = true;
    old.classList.add("leaving");
    (slide?.shadowRoot || layer).querySelector("h1, h2")?.focus({ preventScroll: true });
    if (!ms) { old.remove(); return; }

    const moving = closing ? old : layer;
    const frames = closing ? framesFor(old, from).reverse() : framesFor(layer, p);
    const dotted = "--hole" in frames[0];
    const run = (node, delay) => node.animate(frames, { duration: ms, delay, easing: "cubic-bezier(.62, .04, .3, 1)", fill: "both" });
    const wave = under === ground ? el("div", "wave") : null;
    if (wave) moving.before(wave);
    if (dotted) [moving, wave].forEach((n) => n?.classList.add("dotted"));
    const runs = [run(moving, wave && !closing ? RING_MS : 0)];
    if (wave) runs.push(run(wave, closing ? RING_MS : 0));
    settle = () => { settle = null; old.remove(); wave?.remove(); moving.classList.remove("dotted"); runs.forEach((a) => a.cancel()); };
    Promise.all(runs.map((a) => a.finished)).then(() => settle?.(), () => {});
  }

  // Pressing a dot while a page is still opening: finish that page at once, then open the new one.
  let taken = false;
  addEventListener("pointerdown", (e) => {
    taken = false;
    if (!settle || e.button) return;
    e.stopPropagation();
    taken = true; // the click that follows has done its work here
    settle();
    layer.querySelector(".row").takeOver?.(e);
  }, true);

  const route = () => {
    const m = location.hash.match(/^#\/(\d+)$/);
    show(m ? Math.min(TOTAL, Math.max(1, Number(m[1]))) : 0);
  };

  // One step forward: the slide's next element, and after the last one the next page.
  const advance = () => {
    if (current > 0 && layer.querySelector(".slide")?.reveal()) return;
    location.hash = `#/${current < TOTAL ? current + 1 : 1}`;
  };
  // A click or tap anywhere steps forward too, except on links and while selecting text.
  stage.addEventListener("click", (e) => {
    if (taken || current < 1 || e.composedPath().some((n) => n.matches?.("a, button")) || !getSelection().isCollapsed) return;
    advance();
  });

  // Enter does the same. On a focused dot or link it opens that one.
  addEventListener("keydown", (e) => {
    if (e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === "Enter" && e.composedPath()[0].closest?.("a")) return;
    if (["Enter", " ", "ArrowLeft", "PageDown"].includes(e.key)) advance();
    else if ((e.key === "ArrowRight" || e.key === "PageUp") && current > 1) { goingBack = true; location.hash = `#/${current - 1}`; }
    else return;
    e.preventDefault();
  });

  // Follow the system's reduced-motion setting: pages change without the crossing.
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const setCalm = () => root.classList.toggle("still", calm.matches);
  calm.addEventListener("change", setCalm);
  setCalm();

  addEventListener("hashchange", route);
  route();
})();
