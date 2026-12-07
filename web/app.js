// Логика учебника: навигация, рендеринг контента, запуск тестов и прогресс.

const STORAGE = {
  module: "rustgis.module",
  theme: "rustgis.theme",
  endpoint: "rustgis.endpoint",
  navCollapsed: "rustgis.nav.collapsed",
  split: "rustgis.split",
};

const completedKey = (moduleId) => `rustgis.completed.${moduleId}`;
const draftsKey = (moduleId) => `rustgis.drafts.${moduleId}`;
const lastLessonKey = (moduleId) => `rustgis.lastLesson.${moduleId}`;

const PLAYGROUND_URL = "https://play.rust-lang.org/execute";
const LOCAL_URL = "http://127.0.0.1:8787/execute";
const HINT_TITLES = ["Наводка", "Направление", "Почти ответ"];

const state = {
  manifest: null,
  modules: {},
  moduleId: null,
  moduleToken: 0,
  data: null,
  index: 0,
  completed: new Set(),
  drafts: {},
  theme: localStorage.getItem(STORAGE.theme) || "dark",
  endpoint: localStorage.getItem(STORAGE.endpoint) || "playground",
  glossary: null,
  glossaryQuery: "",
  view: null,
  textarea: null,
  cmLibs: null,
  mountToken: 0,
  running: false,
  toastTimer: 0,
  draftTimer: 0,
};

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

function loadJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function saveJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* приватный режим — просто не сохраняем */
  }
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/* ── Подсветка синтаксиса для статических блоков ─────────────────── */

const RUST_KEYWORDS = new Set(
  "as async await break const continue crate dyn else enum extern false fn for if impl in let loop match mod move mut pub ref return self Self static struct super trait true type unsafe use where while".split(" ")
);
const PY_KEYWORDS = new Set(
  "and as assert async await break class continue def del elif else except False finally for from global if import in is lambda None nonlocal not or pass raise return True try while with yield".split(" ")
);

const TOKEN_PATTERNS = {
  rust: /(\/\/[^\n]*)|("(?:\\[\s\S]|[^"\\])*")|(\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b)|([A-Za-z_][A-Za-z0-9_]*)/g,
  python:
    /(#[^\n]*)|("""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*')|(\b\d+(?:\.\d+)?\b)|([A-Za-z_][A-Za-z0-9_]*)/g,
};

function highlight(code, lang) {
  const keywords = lang === "rust" ? RUST_KEYWORDS : PY_KEYWORDS;
  const pattern = TOKEN_PATTERNS[lang] || TOKEN_PATTERNS.rust;
  let result = "";
  let last = 0;
  for (const match of String(code).matchAll(pattern)) {
    result += escapeHtml(code.slice(last, match.index));
    const text = match[0];
    if (match[1]) {
      result += `<span class="tok-com">${escapeHtml(text)}</span>`;
    } else if (match[2]) {
      result += `<span class="tok-str">${escapeHtml(text)}</span>`;
    } else if (match[3]) {
      result += `<span class="tok-num">${escapeHtml(text)}</span>`;
    } else if (keywords.has(text)) {
      result += `<span class="tok-kw">${escapeHtml(text)}</span>`;
    } else {
      result += escapeHtml(text);
    }
    last = match.index + text.length;
  }
  result += escapeHtml(code.slice(last));
  return result;
}

/* ── Небольшой Markdown-рендерер ─────────────────────────────────── */

function inlineMarkdown(raw) {
  return String(raw)
    .split(/(`[^`\n]*`)/g)
    .map((piece) => {
      if (piece.length > 1 && piece.startsWith("`") && piece.endsWith("`")) {
        return `<code>${escapeHtml(piece.slice(1, -1))}</code>`;
      }
      let html = escapeHtml(piece);
      html = html.replace(
        /\[([^\]]+)\]\((https?:[^)\s]+)\)/g,
        '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>'
      );
      html = html.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
      html = html.replace(/(^|[\s(«"])\*([^*\n]+)\*/g, "$1<em>$2</em>");
      return html;
    })
    .join("");
}

const isBlockStart = (line) => /^(\s*#{1,4}\s|```|>|[-*]\s|\d+\.\s|---)/.test(line);

function renderMarkdown(markdown) {
  const lines = String(markdown).replace(/\r\n/g, "\n").split("\n");
  const out = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (!line.trim()) {
      i += 1;
      continue;
    }

    if (line.startsWith("```")) {
      const lang = line.slice(3).trim();
      const body = [];
      i += 1;
      while (i < lines.length && !lines[i].startsWith("```")) {
        body.push(lines[i]);
        i += 1;
      }
      i += 1;
      out.push(`<pre><code>${highlight(body.join("\n"), lang)}</code></pre>`);
      continue;
    }

    const heading = /^(#{1,4})\s+(.*)$/.exec(line);
    if (heading) {
      const level = Math.min(6, heading[1].length);
      out.push(`<h${level}>${inlineMarkdown(heading[2])}</h${level}>`);
      i += 1;
      continue;
    }

    if (/^>\s?/.test(line)) {
      const body = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) {
        body.push(lines[i].replace(/^>\s?/, ""));
        i += 1;
      }
      out.push(`<blockquote>${inlineMarkdown(body.join(" "))}</blockquote>`);
      continue;
    }

    if (/^[-*]\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i])) {
        items.push(`<li>${inlineMarkdown(lines[i].replace(/^[-*]\s+/, ""))}</li>`);
        i += 1;
      }
      out.push(`<ul>${items.join("")}</ul>`);
      continue;
    }

    if (/^\d+\.\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i])) {
        items.push(`<li>${inlineMarkdown(lines[i].replace(/^\d+\.\s+/, ""))}</li>`);
        i += 1;
      }
      out.push(`<ol>${items.join("")}</ol>`);
      continue;
    }

    if (/^---+$/.test(line.trim())) {
      out.push("<hr>");
      i += 1;
      continue;
    }

    const paragraph = [line];
    i += 1;
    while (i < lines.length && lines[i].trim() && !isBlockStart(lines[i])) {
      paragraph.push(lines[i]);
      i += 1;
    }
    out.push(`<p>${inlineMarkdown(paragraph.join(" "))}</p>`);
  }

  return out.join("\n");
}
/* ── Контент и навигация ─────────────────────────────────────────── */

const currentLesson = () => state.data.lessons[state.index];

function isUnlocked(index) {
  if (!state.data) return false;
  if (index === 0) return true;
  return state.completed.has(state.data.lessons[index - 1].id);
}

function hasEditor() {
  return Boolean(state.view || state.textarea);
}

async function loadManifest() {
  const response = await fetch("content/manifest.json", { cache: "no-cache" });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const data = await response.json();
  if (!Array.isArray(data.modules) || data.modules.length === 0) {
    throw new Error("в манифесте нет модулей");
  }
  return data;
}

async function loadModule(file) {
  const response = await fetch(`content/${file}`, { cache: "no-cache" });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const data = await response.json();
  if (!Array.isArray(data.lessons) || data.lessons.length === 0) {
    throw new Error(`в файле ${file} нет уроков`);
  }
  return data;
}

function updateProgress() {
  const total = state.data.lessons.length;
  const done = state.data.lessons.filter((lesson) => state.completed.has(lesson.id)).length;
  $("#progressLabel").textContent = `${done} / ${total}`;
  $("#navCount").textContent = `${done} из ${total}`;
  $("#progressFill").style.width = `${total ? (done / total) * 100 : 0}%`;
  $("#progressBar").setAttribute("aria-valuenow", String(done));
}

function renderNav() {
  const nav = $("#lessonNav");
  nav.innerHTML = "";

  state.data.lessons.forEach((lesson, index) => {
    const done = state.completed.has(lesson.id);
    const unlocked = isUnlocked(index);
    const item = document.createElement("button");
    item.type = "button";
    item.className =
      "lesson-item" +
      (index === state.index ? " active" : "") +
      (done ? " done" : "") +
      (unlocked ? "" : " locked");
    item.disabled = !unlocked;
    item.innerHTML = `
      <span class="lesson-num">${done ? "✓" : lesson.number}</span>
      <span class="lesson-title">${escapeHtml(lesson.title)}</span>
      <span class="lesson-mark">${done ? "✓" : unlocked ? "" : "🔒"}</span>`;
    item.addEventListener("click", () => openLesson(index));
    nav.append(item);
  });

  updateProgress();
}

function renderComparison(comparison) {
  return `
    <article class="comparison">
      <h4 class="comparison-title">${escapeHtml(comparison.title)}</h4>
      <div class="compare-grid">
        <div class="code-card py">
          <div class="code-head"><span class="dot"></span>Python</div>
          <pre><code>${highlight(comparison.python, "python")}</code></pre>
        </div>
        <div class="code-card rs">
          <div class="code-head"><span class="dot"></span>Rust</div>
          <pre><code>${highlight(comparison.rust, "rust")}</code></pre>
        </div>
      </div>
      <p class="why">${inlineMarkdown(comparison.why)}</p>
    </article>`;
}

function renderTheory(lesson) {
  const pane = $("#theoryPane");
  const hints = lesson.hints
    .map(
      (hint, index) => `
      <details class="hint">
        <summary><span class="hint-level">Подсказка ${index + 1}</span>${HINT_TITLES[index] || ""}</summary>
        <div class="hint-body">${inlineMarkdown(hint)}</div>
      </details>`
    )
    .join("");

  pane.innerHTML = `
    <p class="lesson-kicker">Урок ${lesson.number} · ${escapeHtml(lesson.duration)}</p>
    <h2>${escapeHtml(lesson.title)}</h2>
    <p class="lesson-subtitle">${escapeHtml(lesson.subtitle)}</p>
    <div class="markdown">${renderMarkdown(lesson.theory)}</div>
    <section class="comparisons">
      <h3>Python → Rust</h3>
      ${lesson.comparisons.map(renderComparison).join("")}
    </section>
    <section class="task-card">
      <h3>Задание</h3>
      <div class="markdown">${renderMarkdown(lesson.task.summary)}</div>
      <div class="hints">${hints}</div>
    </section>`;

  pane.scrollTop = 0;
}

async function openLesson(index, options = {}) {
  if (!state.data) return;
  if (!options.force && !isUnlocked(index)) {
    toast("Сначала пройдите предыдущий урок");
    return;
  }

  if (!options.skipSave && hasEditor()) saveCurrentDraft();

  state.index = index;
  const lesson = currentLesson();
  localStorage.setItem(lastLessonKey(state.moduleId), lesson.id);

  renderNav();
  $("#editorLesson").textContent = `Урок ${lesson.number} · ${lesson.title}`;
  renderTheory(lesson);
  renderConsoleIdle();
  updateSolutionButton();
  await mountEditor();

  history.replaceState(null, "", `#${state.moduleId}/${lesson.id}`);
}
function applyModuleChrome() {
  $("#moduleSubtitle").textContent = state.data.module.title;
  document.title = `${state.data.module.title} — Rust и RustGIS с нуля`;
}

function renderModuleSwitch() {
  const host = $("#moduleSwitch");
  if (!host || !state.manifest) return;
  host.innerHTML = "";

  for (const module of state.manifest.modules) {
    const doneCount = loadJSON(completedKey(module.id), []).length;
    const done = doneCount >= module.lesson_count;
    const button = document.createElement("button");
    button.type = "button";
    button.setAttribute("role", "tab");
    button.setAttribute("aria-selected", String(module.id === state.moduleId));
    button.className =
      "module-tab" +
      (module.id === state.moduleId ? " active" : "") +
      (done ? " done" : "");
    button.innerHTML = `
      <span class="module-num">${module.number}</span>
      <span class="module-name">${escapeHtml(module.short_title)}</span>
      <span class="module-check">${done ? "✓" : ""}</span>`;
    button.addEventListener("click", () => openModule(module.id));
    host.append(button);
  }
}

function resolveLessonIndex(lessonId) {
  const lessons = state.data.lessons;

  if (lessonId) {
    const index = lessons.findIndex((lesson) => lesson.id === lessonId);
    if (index >= 0 && isUnlocked(index)) return index;
  }

  const savedId = localStorage.getItem(lastLessonKey(state.moduleId));
  const savedIndex = lessons.findIndex((lesson) => lesson.id === savedId);
  if (savedIndex >= 0 && isUnlocked(savedIndex)) return savedIndex;

  const firstIncomplete = lessons.findIndex((lesson) => !state.completed.has(lesson.id));
  return firstIncomplete === -1 ? 0 : firstIncomplete;
}

async function openModule(moduleId, options = {}) {
  if (!state.manifest) return;
  const entry = state.manifest.modules.find((module) => module.id === moduleId);
  if (!entry) return;

  const token = ++state.moduleToken;
  if (hasEditor()) saveCurrentDraft();

  state.moduleId = moduleId;
  localStorage.setItem(STORAGE.module, moduleId);

  if (!state.modules[moduleId]) {
    try {
      state.modules[moduleId] = await loadModule(entry.file);
    } catch (error) {
      if (token === state.moduleToken) {
        console.error(error);
        renderFatal(error);
      }
      return;
    }
  }
  if (token !== state.moduleToken) return;

  state.data = state.modules[moduleId];
  state.completed = new Set(loadJSON(completedKey(moduleId), []));
  state.drafts = loadJSON(draftsKey(moduleId), {});

  applyModuleChrome();
  renderModuleSwitch();
  await openLesson(resolveLessonIndex(options.lessonId), { force: true, skipSave: true });
}
/* ── Редактор кода ───────────────────────────────────────────────── */

async function loadCodeMirror() {
  if (state.cmLibs) return state.cmLibs;

  const [cm, rustLang, dark] = await Promise.all([
    import("https://esm.sh/codemirror@6"),
    import("https://esm.sh/@codemirror/lang-rust@6"),
    import("https://esm.sh/@codemirror/theme-one-dark@6"),
  ]);

  state.cmLibs = {
    EditorView: cm.EditorView,
    basicSetup: cm.basicSetup,
    rust: rustLang.rust,
    oneDark: dark.oneDark,
    viewTheme: cm.EditorView.theme({
      "&": { height: "100%", backgroundColor: "transparent" },
      ".cm-scroller": { overflow: "auto" },
      ".cm-content": { padding: "10px 0" },
      ".cm-gutters": {
        backgroundColor: "transparent",
        borderRight: "1px solid var(--border-soft)",
      },
    }),
  };

  return state.cmLibs;
}

function destroyEditor() {
  if (state.view) {
    try {
      state.view.destroy();
    } catch {
      /* редактор уже уничтожен */
    }
    state.view = null;
  }
  state.textarea = null;
}

function mountFallback(host, value) {
  const textarea = document.createElement("textarea");
  textarea.className = "editor-fallback";
  textarea.spellcheck = false;
  textarea.value = value;
  textarea.addEventListener("input", scheduleDraftSave);
  host.append(textarea);
  state.textarea = textarea;
}

async function mountEditor() {
  const host = $("#editor");
  if (!host || !state.data) return;

  const token = ++state.mountToken;
  const lesson = currentLesson();
  const value = state.drafts[lesson.id] ?? lesson.task.starter;

  destroyEditor();
  host.innerHTML = "";

  try {
    const libs = await loadCodeMirror();
    if (token !== state.mountToken) return;

    state.view = new libs.EditorView({
      doc: value,
      extensions: [
        libs.basicSetup,
        libs.rust(),
        libs.viewTheme,
        libs.EditorView.updateListener.of((update) => {
          if (update.docChanged) scheduleDraftSave();
        }),
        ...(state.theme === "dark" ? [libs.oneDark] : []),
      ],
      parent: host,
    });
  } catch (error) {
    if (token !== state.mountToken) return;
    console.warn("CodeMirror недоступен, включён текстовый редактор", error);
    mountFallback(host, value);
    toast("Подсветка кода не загрузилась (нужен интернет) — включён простой редактор");
  }
}

function getEditorValue() {
  if (state.view) return state.view.state.doc.toString();
  if (state.textarea) return state.textarea.value;
  return "";
}

function setEditorValue(value) {
  if (state.view) {
    state.view.dispatch({
      changes: { from: 0, to: state.view.state.doc.length, insert: value },
    });
  } else if (state.textarea) {
    state.textarea.value = value;
  }
}

function scheduleDraftSave() {
  clearTimeout(state.draftTimer);
  state.draftTimer = window.setTimeout(saveCurrentDraft, 400);
}

function saveCurrentDraft() {
  if (!state.data || !hasEditor()) return;
  const lesson = currentLesson();
  const value = getEditorValue();

  if (value && value !== lesson.task.starter) {
    state.drafts[lesson.id] = value;
  } else {
    delete state.drafts[lesson.id];
  }

  saveJSON(draftsKey(state.moduleId), state.drafts);
}
/* ── Запуск тестов ───────────────────────────────────────────────── */

function endpointUrl() {
  return state.endpoint === "local" ? LOCAL_URL : PLAYGROUND_URL;
}

function parseTestResults(stdout) {
  const found = [];
  const pattern = /^test\s+(?:tests::)?([A-Za-z0-9_]+)\s+\.\.\.\s+(ok|FAILED|ignored)\s*$/gm;
  let match;
  while ((match = pattern.exec(stdout)) !== null) {
    found.push({ name: match[1], status: match[2] });
  }
  return found;
}

async function runTests() {
  if (state.running || !state.data) return;

  const lesson = currentLesson();
  const code = getEditorValue();
  if (!code.trim()) {
    toast("Сначала напишите код в редакторе");
    return;
  }

  saveCurrentDraft();
  state.running = true;
  setRunningUI(true);
  renderConsoleIdle();
  setStatus("running", "Компиляция и запуск тестов…");

  const payload = {
    channel: "stable",
    mode: "debug",
    edition: "2021",
    crateType: "bin",
    tests: true,
    code: `${code}\n\n${lesson.task.tests}`,
    backtrace: false,
  };

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 120000);

  try {
    const response = await fetch(endpointUrl(), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new Error(`сервис проверки ответил HTTP ${response.status}`);
    }
    const result = await response.json();
    handleResult(lesson, result);
  } catch (error) {
    handleRunError(error, lesson);
  } finally {
    window.clearTimeout(timeout);
    state.running = false;
    setRunningUI(false);
  }
}

function handleResult(lesson, result) {
  const stdout = typeof result.stdout === "string" ? result.stdout : "";
  const stderr = typeof result.stderr === "string" ? result.stderr : "";
  const tests = parseTestResults(stdout);
  const allPassed =
    Boolean(result.success) &&
    tests.length > 0 &&
    tests.every((item) => item.status !== "FAILED") &&
    /test result: ok/.test(stdout);

  renderTests(lesson, tests);

  const log = [];
  if (stdout.trim()) log.push(stdout.trim());
  if (!result.success || /warning/.test(stderr)) {
    if (stderr.trim()) log.push(stderr.trim());
  }
  renderLog(log.join("\n\n"));

  if (allPassed) {
    setStatus("ok", `Все тесты пройдены: ${tests.length} из ${tests.length}`);
    markCompleted(lesson);
    return;
  }

  const failed = tests.filter((item) => item.status === "FAILED").length;
  if (failed > 0) {
    setStatus("fail", `Провалено тестов: ${failed} из ${tests.length}`);
  } else {
    setStatus("fail", result.success ? "Тесты не найдены" : "Ошибка компиляции");
  }
}

function handleRunError(error, lesson) {
  const isLocal = state.endpoint === "local";
  const command = `cargo test -p ${state.data.module.crate} ${lesson.source}`;
  let message;

  if (error && error.name === "AbortError") {
    message = "Сервис проверки не ответил за две минуты. Попробуйте запустить ещё раз.";
  } else if (isLocal) {
    message =
      "Локальный сервер не отвечает. Запустите его командой:\n\n" +
      "    python scripts/dev_server.py\n\n" +
      "или проверьте урок напрямую из корня rustgis-interactive-book:\n\n" +
      `    ${command}`;
  } else {
    message =
      "Не удалось связаться с Rust Playground — похоже, нет интернета " +
      "или сервис недоступен.\n\n" +
      "Проверьте урок локально из корня rustgis-interactive-book:\n\n" +
      `    ${command}\n\n` +
      "Или переключите «Где проверять» на локальный сервер.";
  }

  setStatus("error", "Нет связи с сервисом проверки");
  renderLog(message + (error && error.message ? `\n\nТехнические детали: ${error.message}` : ""));
}
function renderTests(lesson, tests) {
  const list = $("#testList");
  list.innerHTML = "";

  for (const item of tests) {
    const label = lesson.task.test_labels[item.name] || item.name;
    const ok = item.status === "ok";
    const ignored = item.status === "ignored";
    const badge = document.createElement("div");
    badge.className = "test-item " + (ok ? "ok" : ignored ? "ignored" : "fail");
    badge.innerHTML = `
      <span class="test-icon">${ok ? "✓" : ignored ? "–" : "✕"}</span>
      <span class="test-name">${escapeHtml(label)}</span>
      <code class="test-raw">${escapeHtml(item.name)}</code>`;
    list.append(badge);
  }
}

function renderLog(text) {
  const output = $("#output");
  if (!text || !text.trim()) {
    output.hidden = true;
    output.innerHTML = "";
    return;
  }

  output.hidden = false;
  output.innerHTML = text
    .split("\n")
    .map((line) => {
      let cls = "";
      if (/^\s*error(\[|:)/.test(line)) cls = "log-err";
      else if (/^\s*warning:/.test(line)) cls = "log-warn";
      else if (/^\s+-->/.test(line)) cls = "log-dim";
      else if (/^\s*test .*\.\.\. (ok|FAILED)/.test(line)) {
        cls = line.includes("FAILED") ? "log-err" : "log-ok";
      } else if (/^\s*test result:/.test(line)) {
        cls = line.includes("FAILED") ? "log-err" : "log-ok";
      }
      return `<span class="${cls}">${escapeHtml(line) || " "}</span>`;
    })
    .join("\n");
}

function setStatus(kind, text) {
  const status = $("#consoleStatus");
  status.className = `status ${kind}`;
  $("#statusText").textContent = text;
}

function setRunningUI(running) {
  const button = $("#runBtn");
  button.disabled = running;
  const icon = button.querySelector(".run-icon");
  if (icon) icon.textContent = running ? "…" : "▶";
}

function renderConsoleIdle() {
  $("#testList").innerHTML = "";
  $("#output").hidden = true;
  $("#output").innerHTML = "";
  $("#nextLessonBtn").hidden = true;
  setStatus("idle", "Готово");
}
/* ── Прогресс, решение, тема ─────────────────────────────────────── */

function markCompleted(lesson) {
  if (!state.completed.has(lesson.id)) {
    state.completed.add(lesson.id);
    saveJSON(completedKey(state.moduleId), [...state.completed]);
    renderNav();
    renderModuleSwitch();
    toast("Урок пройден! Следующий шаг открыт.");
  }
  updateSolutionButton();
  showNextButton();
}

function updateSolutionButton() {
  if (!state.data) return;
  const done = state.completed.has(currentLesson().id);
  const button = $("#solutionBtn");
  button.classList.toggle("unlocked", done);
  button.title = done
    ? "Открыть эталонное решение и разбор"
    : "Сначала пройдите тесты — можно открыть с подтверждением";
}

function showNextButton() {
  const next = state.index + 1;
  const button = $("#nextLessonBtn");
  if (next < state.data.lessons.length) {
    button.textContent = `Следующий урок: ${state.data.lessons[next].title} →`;
    button.hidden = false;
  } else {
    button.hidden = true;
  }
}

function openSolutionModal() {
  if (!state.data) return;
  const lesson = currentLesson();
  if (!state.completed.has(lesson.id)) {
    const proceed = window.confirm(
      "Вы ещё не прошли тесты этого урока. Открыть эталонное решение? Прогресс не изменится."
    );
    if (!proceed) return;
  }

  $("#solutionTitle").textContent = `Эталонное решение · Урок ${lesson.number}`;
  $("#solutionSub").textContent = lesson.title;
  $("#solutionCode").innerHTML = `<code>${highlight(lesson.task.solution, "rust")}</code>`;
  $("#solutionNote").innerHTML = renderMarkdown(lesson.task.solution_note);
  $("#solutionModal").hidden = false;
  $(".modal-body").scrollTop = 0;
}

function closeSolutionModal() {
  $("#solutionModal").hidden = true;
}
async function openGlossary() {
  const modal = $("#glossaryModal");
  if (!modal) return;

  modal.hidden = false;
  state.glossaryQuery = "";
  $("#glossarySearch").value = "";
  $("#glossarySearch").focus();

  if (!state.glossary) {
    const list = $("#glossaryList");
    list.innerHTML = `<p class="glossary-empty muted">Загрузка словаря…</p>`;
    try {
      const response = await fetch("content/glossary.json", { cache: "no-cache" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      state.glossary = await response.json();
    } catch (error) {
      list.innerHTML = `<p class="glossary-empty muted">Не удалось загрузить словарь: ${escapeHtml(error.message)}</p>`;
      return;
    }
    $("#glossaryTitle").textContent = state.glossary.title || "Словарь терминов";
    $("#glossarySub").textContent = state.glossary.subtitle || "";
  }

  renderGlossary();
  $("#glossaryList").scrollTop = 0;
}

function closeGlossary() {
  const modal = $("#glossaryModal");
  if (modal) modal.hidden = true;
}

function renderGlossary() {
  const data = state.glossary;
  if (!data) return;

  const query = state.glossaryQuery.trim().toLowerCase();
  const terms = data.terms.filter((term) => {
    if (!query) return true;
    return [term.name, term.category, term.definition, ...(term.aliases || [])]
      .join(" ")
      .toLowerCase()
      .includes(query);
  });

  $("#glossaryCount").textContent = query
    ? `${terms.length} из ${data.terms.length}`
    : `${data.terms.length} терминов`;

  const grouped = new Map();
  for (const term of terms) {
    if (!grouped.has(term.category)) grouped.set(term.category, []);
    grouped.get(term.category).push(term);
  }

  const html = [];
  for (const category of data.categories) {
    const items = grouped.get(category);
    if (!items || !items.length) continue;

    html.push(`<section class="glossary-group"><h3>${escapeHtml(category)}</h3>`);
    for (const term of items) {
      const aliases =
        term.aliases && term.aliases.length
          ? `<span class="term-aliases">${term.aliases.map(escapeHtml).join(" · ")}</span>`
          : "";
      const link = term.lesson
        ? `<a class="term-link" href="#${term.lesson}">${escapeHtml(term.lesson_label)} →</a>`
        : "";
      html.push(`
        <article class="term">
          <h4>${escapeHtml(term.name)} ${aliases}</h4>
          <div class="markdown term-body">${renderMarkdown(term.definition)}</div>
          ${link}
        </article>`);
    }
    html.push("</section>");
  }

  $("#glossaryList").innerHTML = html.length
    ? html.join("")
    : `<p class="glossary-empty muted">Ничего не нашлось. Попробуйте другое слово.</p>`;
}


async function toggleTheme() {
  saveCurrentDraft();
  state.theme = state.theme === "dark" ? "light" : "dark";
  localStorage.setItem(STORAGE.theme, state.theme);
  applyTheme();
  if (hasEditor()) await mountEditor();
  toast(state.theme === "dark" ? "Тёмная тема" : "Светлая тема");
}

function applyTheme() {
  document.documentElement.dataset.theme = state.theme;
  $("#themeIcon").textContent = state.theme === "dark" ? "☀️" : "🌙";
}

function resetCode() {
  if (!state.data) return;
  const lesson = currentLesson();
  if (!window.confirm("Вернуть исходный шаблон урока? Ваш код будет потерян.")) return;

  delete state.drafts[lesson.id];
  saveJSON(draftsKey(state.moduleId), state.drafts);
  setEditorValue(lesson.task.starter);
  renderConsoleIdle();
  toast("Код урока сброшен");
}

async function resetProgress() {
  if (!window.confirm("Сбросить прогресс этого модуля? Код в редакторах сохранится.")) return;
  state.completed.clear();
  saveJSON(completedKey(state.moduleId), []);
  renderModuleSwitch();
  await openLesson(0, { force: true });
  toast("Прогресс модуля сброшен");
}

/* ── Уведомления и события ───────────────────────────────────────── */

const SPLIT_MIN = 30;
const SPLIT_MAX = 70;
const SPLIT_DEFAULT = 45;

function applySplit(value) {
  const layout = $(".layout");
  if (!layout) return SPLIT_DEFAULT;

  const pct = Math.min(SPLIT_MAX, Math.max(SPLIT_MIN, Number(value) || SPLIT_DEFAULT));
  layout.style.setProperty("--split", String(pct));

  const splitter = $("#splitter");
  if (splitter) {
    splitter.setAttribute("aria-valuenow", String(Math.round(pct)));
    splitter.setAttribute("aria-valuetext", `${Math.round(pct)}%`);
  }

  return pct;
}

function initSplitter() {
  const layout = $(".layout");
  const splitter = $("#splitter");
  if (!layout || !splitter) return;

  const saved = Number(localStorage.getItem(STORAGE.split));
  if (saved) applySplit(saved);

  let dragging = false;

  const setFromPointer = (clientX) => {
    const rect = layout.getBoundingClientRect();
    applySplit(((clientX - rect.left) / rect.width) * 100);
  };

  splitter.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    dragging = true;
    splitter.setPointerCapture(event.pointerId);
    splitter.focus({ preventScroll: true });
    document.body.classList.add("resizing");
    event.preventDefault();
  });

  splitter.addEventListener("pointermove", (event) => {
    if (dragging) setFromPointer(event.clientX);
  });

  const finishDrag = (event) => {
    if (!dragging) return;
    dragging = false;
    document.body.classList.remove("resizing");
    if (event && event.pointerId !== undefined) {
      try {
        splitter.releasePointerCapture(event.pointerId);
      } catch {
        /* указатель уже отпущен */
      }
    }
    const value = layout.style.getPropertyValue("--split");
    if (value) localStorage.setItem(STORAGE.split, value);
  };

  splitter.addEventListener("pointerup", finishDrag);
  splitter.addEventListener("pointercancel", finishDrag);

  splitter.addEventListener("dblclick", () => {
    applySplit(SPLIT_DEFAULT);
    localStorage.setItem(STORAGE.split, String(SPLIT_DEFAULT));
    toast("Ширина панелей сброшена");
  });

  splitter.addEventListener("keydown", (event) => {
    const current = Number(layout.style.getPropertyValue("--split")) || SPLIT_DEFAULT;
    let next;
    if (event.key === "ArrowLeft") next = current - 2;
    else if (event.key === "ArrowRight") next = current + 2;
    else if (event.key === "Home") next = SPLIT_MIN;
    else if (event.key === "End") next = SPLIT_MAX;
    else return;
    event.preventDefault();
    const value = applySplit(next);
    localStorage.setItem(STORAGE.split, String(value));
  });
}
function applyNavState() {

  const collapsed = localStorage.getItem(STORAGE.navCollapsed) === "1";
  const body = $("#navBody");
  const toggle = $("#navToggle");
  if (!body || !toggle) return;
  body.hidden = collapsed;
  toggle.setAttribute("aria-expanded", String(!collapsed));
  toggle.title = collapsed ? "Развернуть список уроков" : "Свернуть список уроков";
}

function toggleNav() {
  const body = $("#navBody");
  if (!body) return;
  const collapsed = !body.hidden;
  localStorage.setItem(STORAGE.navCollapsed, collapsed ? "1" : "0");
  applyNavState();
}

function toast(message, kind = "info") {
  const element = $("#toast");
  element.textContent = message;
  element.className = "toast" + (kind === "error" ? " error" : "");
  element.hidden = false;
  clearTimeout(state.toastTimer);
  state.toastTimer = window.setTimeout(() => {
    element.hidden = true;
  }, 3400);
}

function bindEvents() {
  $("#runBtn").addEventListener("click", runTests);
  $("#resetBtn").addEventListener("click", resetCode);
  $("#solutionBtn").addEventListener("click", openSolutionModal);
  $("#solutionClose").addEventListener("click", closeSolutionModal);
  $("#solutionModal").addEventListener("click", (event) => {
    if (event.target.dataset.close === "true") closeSolutionModal();
  });
  $("#navToggle").addEventListener("click", toggleNav);
  $("#glossaryBtn").addEventListener("click", openGlossary);
  $("#glossaryClose").addEventListener("click", closeGlossary);
  $("#glossaryModal").addEventListener("click", (event) => {
    if (event.target.dataset.closeGlossary === "true") closeGlossary();
  });
  $("#glossarySearch").addEventListener("input", (event) => {
    state.glossaryQuery = event.target.value;
    renderGlossary();
  });
  $("#glossaryList").addEventListener("click", (event) => {
    if (event.target.closest(".term-link")) closeGlossary();
  });
  $("#themeToggle").addEventListener("click", toggleTheme);
  $("#resetProgress").addEventListener("click", resetProgress);
  $("#nextLessonBtn").addEventListener("click", () => {
    const next = state.index + 1;
    if (next < state.data.lessons.length) openLesson(next, { force: true });
  });
  $("#endpointSelect").addEventListener("change", (event) => {
    state.endpoint = event.target.value;
    localStorage.setItem(STORAGE.endpoint, state.endpoint);
    toast(
      state.endpoint === "local"
        ? "Проверка через локальный сервер. Запустите: python scripts/dev_server.py"
        : "Проверка через Rust Playground — нужен интернет"
    );
  });

  document.addEventListener("keydown", (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
      if (!$("#glossaryModal").hidden) return;
      event.preventDefault();
      runTests();
    }
    if (event.key === "Escape") {
      if (!$("#solutionModal").hidden) closeSolutionModal();
      if (!$("#glossaryModal").hidden) closeGlossary();
    }
  });

  window.addEventListener("beforeunload", saveCurrentDraft);
  window.addEventListener("hashchange", onHashChange);
}

function parseHash() {
  const raw = location.hash.replace(/^#/, "");
  if (!raw) return {};
  if (raw.includes("/")) {
    const [moduleId, lessonId] = raw.split("/");
    return { moduleId, lessonId };
  }
  return { lessonId: raw };
}

function onHashChange() {
  if (!state.manifest) return;
  const { moduleId, lessonId } = parseHash();

  if (moduleId && moduleId !== state.moduleId) {
    if (state.manifest.modules.some((module) => module.id === moduleId)) {
      openModule(moduleId, { lessonId });
    }
    return;
  }

  if (!lessonId) return;
  const index = state.data.lessons.findIndex((lesson) => lesson.id === lessonId);
  if (index >= 0 && index !== state.index) openLesson(index);
}

function chooseInitialModule() {
  const { moduleId } = parseHash();
  const ids = state.manifest.modules.map((module) => module.id);
  if (moduleId && ids.includes(moduleId)) return moduleId;

  const saved = localStorage.getItem(STORAGE.module);
  if (saved && ids.includes(saved)) return saved;
  return ids[0];
}

function renderFatal(error) {
  $("#theoryPane").innerHTML = `
    <div class="task-card">
      <h3>Не удалось загрузить курс</h3>
      <p>Файл <code>web/content/</code> недоступен: ${escapeHtml(error.message)}.</p>
      <p>Откройте учебник через локальный сервер:</p>
      <pre><code>python scripts/dev_server.py</code></pre>
      <p>и перейдите на <code>http://127.0.0.1:8787/</code>.</p>
    </div>`;
  setStatus("error", "Контент не загружен");
}

async function init() {
  applyTheme();
  $("#endpointSelect").value = state.endpoint;
  bindEvents();
  applyNavState();
  initSplitter();

  try {
    state.manifest = await loadManifest();
  } catch (error) {
    console.error(error);
    renderFatal(error);
    return;
  }

  renderModuleSwitch();
  const { lessonId } = parseHash();
  await openModule(chooseInitialModule(), { lessonId });
}

init();