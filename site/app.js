/* PyWire front end: renders site/data/articles.json. No framework, no build step. */
(() => {
  const PAGE_SIZE = 20;
  const $ = (s) => document.querySelector(s);
  const params = new URLSearchParams(location.search);
  const topic = params.get("topic");
  const view = params.get("view");
  const page = Math.max(1, parseInt(params.get("page") || "1", 10));
  let query = params.get("q") || "";

  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const safeUrl = (u) => (/^https?:\/\//i.test(u || "") ? u : "#");

  function ago(iso) {
    const d = new Date(iso), s = (Date.now() - d) / 1000;
    if (s < 3600) return `${Math.max(1, Math.round(s / 60))}m ago`;
    if (s < 86400) return `${Math.round(s / 3600)}h ago`;
    if (s < 86400 * 7) return `${Math.round(s / 86400)}d ago`;
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  }
  const link = (p) => {
    const u = new URLSearchParams(p);
    for (const [k, v] of [...u]) if (v === "" || v == null || v === "undefined") u.delete(k);
    const s = u.toString();
    return s ? `?${s}` : "./";
  };

  // ---- themes
  function setTheme(t) {
    document.documentElement.dataset.skin = t;
    try { localStorage.setItem("pywire-theme", t); } catch (e) {}
    document.querySelectorAll("[data-set-theme]").forEach((b) =>
      b.setAttribute("aria-current", String(b.dataset.setTheme === t)));
  }
  document.querySelectorAll("[data-set-theme]").forEach((b) =>
    b.addEventListener("click", () => { setTheme(b.dataset.setTheme); $(".themes").open = false; }));
  setTheme(document.documentElement.dataset.skin);

  $("#today").textContent = new Date().toLocaleDateString("en-US",
    { weekday: "long", year: "numeric", month: "long", day: "numeric" });

  // ---- render helpers
  let TOPICS = {};
  const tag = (t) => `<a class="tag" style="--tc:var(--t-${esc(t)})" href="${link({ topic: t })}">${esc(TOPICS[t] || t)}</a>`;
  function highlight(s) {
    const safe = esc(s);
    if (!query) return safe;
    const q = esc(query).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return safe.replace(new RegExp(`(${q})`, "ig"), "<mark>$1</mark>");
  }
  const related = (a) => a.related?.length
    ? ` · <a href="${esc(safeUrl(a.related[0].url))}" target="_blank" rel="noopener" title="${esc(a.related.map((r) => r.source).join(", "))}">+${a.related.length} related</a>`
    : "";
  const story = (a, excerpt = true) => `
    <article class="story">
      ${tag(a.topic)}
      <h3><a href="${esc(safeUrl(a.url))}" target="_blank" rel="noopener">${highlight(a.title)}</a></h3>
      ${excerpt && a.summary ? `<p>${highlight(a.summary)}</p>` : ""}
      <div class="meta"><b>${esc(a.source)}</b> · <time datetime="${esc(a.published)}">${ago(a.published)}</time>${related(a)}</div>
    </article>`;

  function hero(a) {
    return `<section class="hero" aria-label="Top story">
      <p class="kicker"><span>Top story · ${tag(a.topic)}</span></p>
      <h2><a href="${esc(safeUrl(a.url))}" target="_blank" rel="noopener">${esc(a.title)}</a></h2>
      ${a.summary ? `<p class="lede">${esc(a.summary)}</p>` : ""}
      <div class="meta"><b>${esc(a.source)}</b> · ${ago(a.published)}</div>
      ${a.related?.length ? `<div class="related">Also covered by ${a.related.map((r) =>
        `<a href="${esc(safeUrl(r.url))}" target="_blank" rel="noopener">${esc(r.source)}</a>`).join(", ")}</div>` : ""}
    </section>`;
  }

  function liveWire(articles) {
    const day = articles.filter((a) => Date.now() - new Date(a.published) < 86400000);
    const rows = diverse(day.length >= 6 ? day : articles, 14, 3);
    return `<section aria-label="Live Wire">
      <p class="kicker"><span>Live Wire</span><span>${day.length} in 24h</span></p>
      <ol class="livewire">${rows.map((a) => `
        <li style="--tc:var(--t-${esc(a.topic)})">
          <time datetime="${esc(a.published)}">${ago(a.published)}</time><span class="src">${esc(a.source)}</span>
          <h3><a href="${esc(safeUrl(a.url))}" target="_blank" rel="noopener">${esc(a.title)}</a></h3>
        </li>`).join("")}</ol>
    </section>`;
  }

  function radar(releases) {
    if (!releases.length) return "";
    return `<section aria-label="Release Radar">
      <p class="kicker"><span>Release Radar · PyPI</span><a href="${link({ view: "releases" })}">View all →</a></p>
      <div class="radar">${releases.slice(0, 14).map(chip).join("")}</div>
    </section>`;
  }
  const chip = (r) => {
    const fresh = r.published && Date.now() - new Date(r.published) < 86400000 * 2;
    return `<a class="chip${fresh ? " fresh" : ""}" href="${esc(safeUrl(r.url))}" target="_blank" rel="noopener" title="${esc(r.package)} ${esc(r.version)}">
      <b>${esc(r.package)}</b><code>${esc(r.version)}</code><span>${r.published ? ago(r.published) : ""}</span></a>`;
  };

  const searchBox = () => `<section class="search"><p class="kicker"><span>Search the wire</span></p>
    <input type="search" id="q" placeholder="uv, Django, agents, CVE…" value="${esc(query)}" aria-label="Search stories"></section>`;

  function pager(total) {
    const pages = Math.ceil(total / PAGE_SIZE);
    if (pages <= 1) return "";
    const base = { topic, q: query };
    return `<nav class="pager" aria-label="Pagination">
      ${page > 1 ? `<a href="${link({ ...base, page: page - 1 === 1 ? "" : page - 1 })}">← Newer</a>` : "<span></span>"}
      <span>Page ${page} of ${pages}</span>
      ${page < pages ? `<a href="${link({ ...base, page: page + 1 })}">Older →</a>` : "<span></span>"}
    </nav>`;
  }

  // Keep one prolific source from flooding a list.
  function diverse(list, n, perSource = 2) {
    const seen = {}, out = [];
    for (const a of list) {
      if ((seen[a.source] = (seen[a.source] || 0) + 1) <= perSource) out.push(a);
      if (out.length >= n) break;
    }
    return out;
  }
  const AGGREGATORS = new Set(["Planet Python", "PyCoder's Weekly"]);

  // ---- views
  function frontPage(d) {
    const arts = d.articles;
    const recent = arts.slice(0, 40);
    const top = recent.find((a) => a.related?.length)
      || recent.find((a) => !AGGREGATORS.has(a.source) && a.summary && a.summary.length > 80) || arts[0];
    const rest = arts.filter((a) => a !== top);
    const sectionOrder = ["agents", "ai", "python", "mcp", "web", "data", "security", "community"];
    const sections = sectionOrder.map((t) => {
      const list = diverse(arts.filter((a) => a.topic === t && a !== top), 6);
      if (!list.length) return "";
      return `<h2 class="section-head"><a href="${link({ topic: t })}">${esc(TOPICS[t])}</a><small><a href="${link({ topic: t })}">More →</a></small></h2>
        <div class="cards">${list.map((a) => story(a)).join("")}</div>`;
    }).join("");
    return `
      ${radar(d.releases)}
      <div class="grid">
        <div>
          ${hero(top)}
          <p class="kicker" style="margin-top:20px"><span>New stories</span></p>
          ${diverse(rest, 10).map((a) => story(a)).join("")}
          <nav class="pager"><span></span><a href="${link({ page: 2 })}">Older →</a></nav>
        </div>
        <aside>${searchBox()}${liveWire(arts)}</aside>
      </div>
      ${sections}`;
  }

  function listPage(d) {
    let arts = d.articles;
    if (topic) arts = arts.filter((a) => a.topic === topic);
    if (query) {
      const q = query.toLowerCase();
      arts = arts.filter((a) => `${a.title} ${a.summary} ${a.source}`.toLowerCase().includes(q));
    }
    const title = query ? `Results for “${esc(query)}”` : topic ? esc(TOPICS[topic] || topic) : "All stories";
    const slice = arts.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
    const srcs = [...new Set(arts.map((a) => a.source))];
    return `<div class="grid">
      <div>
        <h1 class="section-head" style="margin-top:0">${title}<small>${arts.length} stories</small></h1>
        ${slice.length ? slice.map((a) => story(a)).join("") : `<p class="meta">Nothing on the wire matches that yet.</p>`}
        ${pager(arts.length)}
      </div>
      <aside>${searchBox()}
        ${topic ? `<section><p class="kicker"><span>Sources in this section</span></p><p class="meta">${srcs.map(esc).join(" · ")}</p></section>` : ""}
        ${liveWire(d.articles.filter((a) => !topic || a.topic === topic))}
      </aside>
    </div>`;
  }

  function sourcesPage(d) {
    const rows = [...d.sources].sort((a, b) => a.name.localeCompare(b.name)).map((s) => `
      <tr><td><span class="dot ${s.live ? "on" : "off"}"></span>${esc(s.name)}</td>
      <td>${tag(s.topic)}</td><td>${s.count}</td>
      <td><a href="${esc(safeUrl(s.url))}" target="_blank" rel="noopener">feed ↗</a></td></tr>`).join("");
    return `<h1 class="section-head" style="margin-top:0">Sources<small>${d.sources.filter((s) => s.live).length} of ${d.sources.length} live</small></h1>
      <table class="sources"><thead><tr><th>Source</th><th>Default section</th><th>Stories</th><th>Feed</th></tr></thead><tbody>${rows}</tbody></table>`;
  }

  function releasesPage(d) {
    return `<h1 class="section-head" style="margin-top:0">Release Radar<small>${d.releases.length} packages tracked</small></h1>
      <div class="cards" style="gap:12px">${d.releases.map(chip).join("")}</div>`;
  }

  function nav() {
    const items = [["Front Page", {}], ...Object.entries(TOPICS).map(([k, v]) => [v, { topic: k }]),
      ["Releases", { view: "releases" }], ["Sources", { view: "sources" }]];
    const html = items.map(([label, p]) => {
      const current = (p.topic && p.topic === topic) || (p.view && p.view === view) || (!p.topic && !p.view && !topic && !view);
      return `<a href="${link(p)}"${current ? ' aria-current="page"' : ""}>${esc(label)}</a>`;
    }).join("");
    $("#nav").innerHTML = html;
    $("#footer-nav").innerHTML = html + `<a href="data/articles.json">JSON API</a><a href="rss.xml">RSS</a>`;
  }

  function render(d) {
    const main = $("#content");
    main.innerHTML = view === "sources" ? sourcesPage(d)
      : view === "releases" ? releasesPage(d)
      : (topic || query || page > 1) ? listPage(d) : frontPage(d);
    const input = $("#q");
    if (input) {
      let t;
      input.addEventListener("input", () => {
        clearTimeout(t);
        t = setTimeout(() => {
          query = input.value.trim();
          history.replaceState(null, "", link({ topic, q: query }));
          const pos = input.selectionStart;
          render(d);
          const again = $("#q"); again.focus(); again.setSelectionRange(pos, pos);
        }, 200);
      });
    }
    document.title = topic ? `${TOPICS[topic]} · PyWire` : view ? `${view[0].toUpperCase()}${view.slice(1)} · PyWire` : "PyWire: Python & AI news";
  }

  fetch("data/articles.json", { cache: "no-cache" })
    .then((r) => r.json())
    .then((d) => {
      TOPICS = d.topics;
      nav();
      const live = d.sources.filter((s) => s.live).length;
      $("#health").innerHTML = `<span class="dot on"></span>${live} of ${d.sources.length} sources live · Last sync ${new Date(d.generated).toUTCString().slice(17, 22)} UTC · ${d.articles.length} stories`;
      render(d);
    })
    .catch(() => { $("#content").innerHTML = `<p class="loading">Couldn't load the wire. Run <code>python3 build.py</code> first.</p>`; });
})();
