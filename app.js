const state = {
  data: null,
  view: "students",
  search: "",
  className: "",
  status: ""
};

const $ = (selector) => document.querySelector(selector);

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function formatNumber(value) {
  if (value == null || value === "") return "—";
  return Number(value).toLocaleString("zh-CN");
}

function formatPercent(value) {
  if (value == null || value === "") return "—";
  return `${Math.round(Number(value))}%`;
}

function formatDate(value) {
  if (!value) return "—";
  return String(value).slice(0, 10);
}

function activityLabel(activity) {
  return {
    microContext: "微语境",
    wordDictation: "单词默写",
    difficultWordCheck: "生难词抽查",
    sentence: "造句",
    readingPrint: "阅读打印",
    other: "其他"
  }[activity] ?? activity;
}

function statusClass(status) {
  if (status === "一致") return "status-ok";
  if (status === "不一致" || status === "课堂有记录，系统无" || status === "系统中未找到学员") return "status-bad";
  return "status-warn";
}

function renderStats() {
  const students = state.data.students ?? [];
  const sum = (key) => students.reduce((total, student) => total + (student.summary?.[key] ?? 0), 0);
  const differences = (state.data.reconciliation ?? []).filter((item) => item.status !== "一致").length;
  const cards = [
    ["在读学员", students.length, "人"],
    ["阅读文章", sum("readingCount"), "篇"],
    ["生难词抽查", sum("difficultWordSessions"), "次"],
    ["微语境", sum("microContextQuestions"), "题"],
    ["造句", sum("sentenceQuestions"), "题"],
    ["核对差异", differences, "条"]
  ];
  $("#stats").innerHTML = cards.map(([label, value, unit]) => `
    <article class="stat">
      <div class="stat-label">${escapeHtml(label)}</div>
      <div class="stat-value">${formatNumber(value)}<span class="stat-unit">${escapeHtml(unit)}</span></div>
    </article>
  `).join("");
}

function renderClassFilter() {
  const classes = [...new Set((state.data.students ?? []).map((student) => student.className).filter(Boolean))].sort();
  $("#classFilter").innerHTML = '<option value="">全部班级</option>' + classes.map((item) => `<option value="${escapeHtml(item)}">${escapeHtml(item)}</option>`).join("");
}

function filteredStudents() {
  const keyword = state.search.trim().toLowerCase();
  return (state.data.students ?? []).filter((student) => {
    const matchesKeyword = !keyword || `${student.name} ${student.className}`.toLowerCase().includes(keyword);
    const matchesClass = !state.className || student.className === state.className;
    return matchesKeyword && matchesClass;
  });
}

function renderStudents() {
  const students = filteredStudents();
  $("#studentRows").innerHTML = students.length ? students.map((student) => {
    const summary = student.summary ?? {};
    const manualOnly = student.zhiniuLinked === false;
    return `
      <tr>
        <td>
          <div class="student-cell">
            <span class="avatar">${escapeHtml(student.name.slice(0, 1))}</span>
            <div><strong>${escapeHtml(student.name)}</strong><div class="muted">${manualOnly ? "未关联智牛" : `ID ${escapeHtml(student.id)}`}</div></div>
          </div>
        </td>
        <td>${escapeHtml(student.className || "—")}</td>
        <td class="num">${manualOnly ? "—" : formatNumber(summary.readingCount)}</td>
        <td class="num">${manualOnly ? "—" : formatPercent(summary.readingAvgAccuracy)}</td>
        <td class="num">${manualOnly ? "—" : formatNumber(summary.difficultWordSessions)}</td>
        <td class="num">${manualOnly ? "—" : `${formatNumber(summary.wordDictationSessions)}<div class="muted cell-sub">${formatNumber(summary.wordDictationQuestions)}词</div>`}</td>
        <td class="num">${manualOnly ? "—" : formatNumber(summary.microContextQuestions)}</td>
        <td class="num">${manualOnly ? "—" : formatNumber(summary.sentenceQuestions)}</td>
        <td>${manualOnly ? "—" : escapeHtml(formatDate(student.lastStudyDate))}</td>
        <td><button class="link-button" data-student-id="${escapeHtml(student.id)}">查看详情</button></td>
      </tr>
    `;
  }).join("") : '<tr><td colspan="10"><div class="empty">没有匹配的学员</div></td></tr>';
}

function monthlyMonths() {
  const months = (state.data.students ?? [])
    .flatMap((student) => student.summary?.monthly ?? [])
    .map((item) => item.month);
  return [...new Set(months)].sort();
}

function monthLabel(month) {
  const [year, monthNumber] = month.split("-");
  return `${year}年${Number(monthNumber)}月`;
}

function renderMonthly() {
  const months = monthlyMonths();
  const students = filteredStudents();
  $("#monthlyHead").innerHTML = `<tr><th>学员</th><th>班级</th>${months.map((month) => `<th>${escapeHtml(monthLabel(month))}</th>`).join("")}<th>合计次数</th><th>复训天数</th></tr>`;
  $("#monthlyRows").innerHTML = students.length ? students.map((student) => {
    const manualOnly = student.zhiniuLinked === false;
    const monthly = new Map((student.summary?.monthly ?? []).map((item) => [item.month, item]));
    return `<tr>
      <td><strong>${escapeHtml(student.name)}</strong>${manualOnly ? '<div class="muted cell-sub">未关联智牛</div>' : ""}</td>
      <td>${escapeHtml(student.className || "—")}</td>
      ${months.map((month) => `<td class="num">${manualOnly ? "—" : formatNumber(monthly.get(month)?.sessions ?? 0)}</td>`).join("")}
      <td class="num">${manualOnly ? "—" : formatNumber(student.summary?.totalReviewSessions ?? 0)}</td>
      <td class="num">${manualOnly ? "—" : formatNumber(student.summary?.totalReviewDays ?? 0)}</td>
    </tr>`;
  }).join("") : '<tr><td colspan="5"><div class="empty">没有匹配的学员</div></td></tr>';

  const summaries = state.data.monthlySummary ?? [];
  $("#monthlySummary").innerHTML = summaries.length ? summaries.map((item) => `
    <article class="stat">
      <div class="stat-label">${escapeHtml(monthLabel(item.month))}</div>
      <div class="stat-value">${formatNumber(item.sessions)}<span class="stat-unit">人次</span></div>
      <div class="muted cell-sub">${formatNumber(item.activeStudents)} 名学员有记录</div>
    </article>
  `).join("") : '<div class="empty">暂无月度统计</div>';
}

function renderReconciliation() {
  const rows = (state.data.reconciliation ?? []).filter((item) => !state.status || item.status === state.status);
  $("#reconciliationRows").innerHTML = rows.length ? rows.map((item) => `
    <tr>
      <td>${escapeHtml(item.date)}</td>
      <td>${escapeHtml(item.timeSlot || "—")}</td>
      <td>${escapeHtml(item.studentName)}</td>
      <td>${escapeHtml(item.className || "—")}</td>
      <td><span class="status-pill ${statusClass(item.status)}">${escapeHtml(item.status)}</span></td>
      <td style="white-space:normal;min-width:280px">${escapeHtml((item.differences ?? []).join("；") || "—")}</td>
    </tr>
  `).join("") : '<tr><td colspan="6"><div class="empty">暂无核对记录。请先导入班表并运行 npm run reconcile。</div></td></tr>';
}

function renderAll() {
  renderStats();
  renderStudents();
  renderMonthly();
  renderReconciliation();
}

function readingTable(records) {
  if (!records.length) return '<div class="empty">暂无阅读记录</div>';
  return `
    <div class="table-wrap">
      <table>
        <thead><tr><th>编号</th><th>文章</th><th>等级</th><th>首次时长</th><th>首次正确率</th><th>最近时长</th><th>最近正确率</th><th>最近日期</th></tr></thead>
        <tbody>${records.map((item) => `
          <tr>
            <td>${escapeHtml(item.articleNo)}</td>
            <td style="white-space:normal;min-width:260px">${escapeHtml(item.title)}</td>
            <td>${escapeHtml(item.level)}</td>
            <td>${escapeHtml(item.firstDurationSeconds != null ? `${Math.round(item.firstDurationSeconds / 60)}分` : "—")}</td>
            <td>${formatPercent(item.firstAccuracy)}</td>
            <td>${escapeHtml(item.lastDurationSeconds != null ? `${Math.round(item.lastDurationSeconds / 60)}分` : "—")}</td>
            <td>${formatPercent(item.lastAccuracy)}</td>
            <td>${escapeHtml(formatDate(item.lastDate))}</td>
          </tr>
        `).join("")}</tbody>
      </table>
    </div>
  `;
}

function sessionTable(records) {
  if (!records.length) return '<div class="empty">暂无复训课次</div>';
  return `
    <div class="table-wrap">
      <table>
        <thead><tr><th>日期</th><th>时间段</th><th>活动</th><th>数量</th><th>原始打印次数</th><th>是否去重</th></tr></thead>
        <tbody>${records.map((item) => `
          <tr>
            <td>${escapeHtml(item.date)}</td>
            <td>${escapeHtml(item.timeSlot || "—")}</td>
            <td>${escapeHtml(activityLabel(item.activity))}</td>
            <td>${formatNumber(item.quantity)}</td>
            <td>${formatNumber(item.rawPrintCount)}</td>
            <td>${item.deduped ? "是" : "否"}</td>
          </tr>
        `).join("")}</tbody>
      </table>
    </div>
  `;
}

function printTable(records) {
  if (!records.length) return '<div class="empty">暂无打印记录</div>';
  return `
    <div class="table-wrap">
      <table>
        <thead><tr><th>打印时间</th><th>打印类型</th><th>课程名称</th><th>数量</th></tr></thead>
        <tbody>${records.map((item) => `
          <tr>
            <td>${escapeHtml(item.printedAt)}</td>
            <td>${escapeHtml(item.printType)}</td>
            <td>${escapeHtml(item.courseName)}</td>
            <td>${formatNumber(item.quantity)}</td>
          </tr>
        `).join("")}</tbody>
      </table>
    </div>
  `;
}

function openStudent(id) {
  const student = state.data.students.find((item) => item.id === id);
  if (!student) return;
  const summary = student.summary ?? {};
  const readings = (state.data.readingRecords ?? []).filter((item) => item.studentId === id);
  const sessions = (state.data.sessions ?? []).filter((item) => item.studentId === id).sort((a, b) => b.date.localeCompare(a.date));
  const prints = (state.data.printRecords ?? []).filter((item) => item.studentId === id).sort((a, b) => b.printedAt.localeCompare(a.printedAt));

  $("#detailName").textContent = student.name;
  const manualOnly = student.zhiniuLinked === false;
  $("#detailMeta").textContent = manualOnly
    ? `${student.className || "未分班"} · 在读 · 未关联智牛`
    : `${student.className || "未分班"} · 在读 · 最近学习 ${formatDate(student.lastStudyDate)}`;
  $("#detailContent").innerHTML = manualOnly ? `
    <div class="empty">${escapeHtml(student.note || "该学员保留在复训名单中，未关联智牛账号。")}</div>
  ` : `
    <div class="detail-grid">
      <div class="detail-card"><span class="muted">阅读篇数</span><strong>${formatNumber(summary.readingCount)}</strong></div>
      <div class="detail-card"><span class="muted">平均正确率</span><strong>${formatPercent(summary.readingAvgAccuracy)}</strong></div>
      <div class="detail-card"><span class="muted">生难词抽查</span><strong>${formatNumber(summary.difficultWordSessions)}</strong></div>
      <div class="detail-card"><span class="muted">微语境题数</span><strong>${formatNumber(summary.microContextQuestions)}</strong></div>
      <div class="detail-card"><span class="muted">单词默写</span><strong>${formatNumber(summary.wordDictationSessions)}<span class="stat-unit">次 / ${formatNumber(summary.wordDictationQuestions)}词</span></strong></div>
      <div class="detail-card"><span class="muted">造句题数</span><strong>${formatNumber(summary.sentenceQuestions)}</strong></div>
      <div class="detail-card"><span class="muted">阅读总时长</span><strong>${formatNumber(summary.readingTotalMinutes)}<span class="stat-unit">分钟</span></strong></div>
      <div class="detail-card"><span class="muted">最近复习</span><strong style="font-size:16px">${escapeHtml(formatDate(student.lastReviewDate))}</strong></div>
    </div>
    <section class="detail-section"><h3>阅读文章（${readings.length}）</h3>${readingTable(readings)}</section>
    <section class="detail-section"><h3>复训课次（按打印记录去重）</h3>${sessionTable(sessions)}</section>
    <section class="detail-section"><h3>打印原始记录（${prints.length}）</h3>${printTable(prints)}</section>
  `;
  $("#drawer").hidden = false;
}

function closeDrawer() {
  $("#drawer").hidden = true;
}

function exportCsv() {
  const students = filteredStudents();
  const header = ["姓名", "班级", "阅读篇数", "平均正确率", "生难词抽查", "单词默写", "微语境题数", "造句题数", "最近学习"];
  const lines = students.map((student) => {
    const s = student.summary ?? {};
    const values = student.zhiniuLinked === false
      ? [student.name, student.className, "", "", "", "", "", "", "未关联智牛"]
      : [student.name, student.className, s.readingCount, s.readingAvgAccuracy, s.difficultWordSessions, s.wordDictationSessions, s.microContextQuestions, s.sentenceQuestions, student.lastStudyDate];
    return values.map((value) => `"${String(value ?? "").replaceAll('"', '""')}"`).join(",");
  });
  const blob = new Blob(["\ufeff", header.join(","), "\n", lines.join("\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `复训进度_${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

function exportMonthlyCsv() {
  const months = monthlyMonths();
  const students = filteredStudents();
  const header = ["姓名", "班级", ...months.map(monthLabel), "合计次数", "复训天数"];
  const lines = students.map((student) => {
    const manualOnly = student.zhiniuLinked === false;
    const monthly = new Map((student.summary?.monthly ?? []).map((item) => [item.month, item]));
    const values = [
      student.name,
      student.className,
      ...months.map((month) => manualOnly ? "" : monthly.get(month)?.sessions ?? 0),
      manualOnly ? "" : student.summary?.totalReviewSessions ?? 0,
      manualOnly ? "" : student.summary?.totalReviewDays ?? 0
    ];
    return values.map((value) => `"${String(value ?? "").replaceAll('"', '""')}"`).join(",");
  });
  const blob = new Blob(["\ufeff", header.join(","), "\n", lines.join("\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `月度复训次数_${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

function bindEvents() {
  document.querySelectorAll(".tab").forEach((button) => {
    button.addEventListener("click", () => {
      state.view = button.dataset.view;
      document.querySelectorAll(".tab").forEach((item) => item.classList.toggle("active", item === button));
        $("#studentsView").hidden = state.view !== "students";
        $("#monthlyView").hidden = state.view !== "monthly";
        $("#reconciliationView").hidden = state.view !== "reconciliation";
        $("#filters").hidden = state.view === "reconciliation";
    });
  });
  $("#searchInput").addEventListener("input", (event) => { state.search = event.target.value; renderStudents(); renderMonthly(); });
  $("#classFilter").addEventListener("change", (event) => { state.className = event.target.value; renderStudents(); renderMonthly(); });
  $("#statusFilter").addEventListener("change", (event) => { state.status = event.target.value; renderReconciliation(); });
  $("#exportMonthlyBtn").addEventListener("click", exportMonthlyCsv);
  $("#studentRows").addEventListener("click", (event) => {
    const button = event.target.closest("[data-student-id]");
    if (button) openStudent(button.dataset.studentId);
  });
  $("#closeDrawer").addEventListener("click", closeDrawer);
  $("#drawerBackdrop").addEventListener("click", closeDrawer);
  $("#exportBtn").addEventListener("click", exportCsv);
  $("#logoutBtn").addEventListener("click", () => {
    sessionStorage.removeItem("retrainingAccessPassword");
    window.location.reload();
  });
  document.addEventListener("keydown", (event) => { if (event.key === "Escape") closeDrawer(); });
}

const accessStorageKey = "retrainingAccessPassword";

function base64ToBytes(value) {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

async function decryptDashboard(password, payload) {
  if (payload.version !== 2 || payload.kdf !== "PBKDF2-SHA256" || payload.compression !== "gzip") throw new Error("不支持的加密格式");
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const salt = base64ToBytes(payload.salt);
  const keyBits = await crypto.subtle.deriveBits({
    name: "PBKDF2",
    salt,
    iterations: Number(payload.iterations),
    hash: "SHA-256"
  }, keyMaterial, 256);
  const key = await crypto.subtle.importKey("raw", keyBits, { name: "AES-GCM" }, false, ["decrypt"]);
  const encrypted = base64ToBytes(payload.cipherText);
  const iv = base64ToBytes(payload.iv);
  const compressed = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, encrypted));
  const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream("gzip"));
  const plaintext = await new Response(stream).text();
  return JSON.parse(plaintext);
}

function showUnlock(message = "") {
  document.body.classList.add("locked");
  $("#unlockScreen").hidden = false;
  $("#unlockError").textContent = message;
  $("#unlockForm button").disabled = false;
  $("#accessPassword").focus();
}

async function loadDashboard(password) {
  const button = $("#unlockForm button");
  button.textContent = "正在加载…";
  const response = await fetch("./dashboard.enc.json", { cache: "no-store", signal: AbortSignal.timeout(20000) });
  if (!response.ok) throw new Error(`加密数据加载失败（${response.status}）`);
  const payload = await response.json();
  button.textContent = "正在解密…";
  state.data = await decryptDashboard(password, payload);
  $("#generatedAt").textContent = `数据时间：${new Date(state.data.generatedAt).toLocaleString("zh-CN")} · 统计区间 ${state.data.dateRange.start} 至 ${state.data.dateRange.end}`;
  $("#sampleBadge").hidden = !state.data.isSample;
  if (state.data.isSample) {
    $("#notice").hidden = false;
    $("#notice").textContent = "当前展示的是示例数据。";
  }
  renderClassFilter();
  renderAll();
  bindEvents();
  document.body.classList.remove("locked");
  $("#unlockScreen").hidden = true;
  $("#logoutBtn").hidden = false;
}

async function init() {
  $("#unlockForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const password = $("#accessPassword").value;
    const button = $("#unlockForm button");
    $("#unlockError").textContent = "";
    button.disabled = true;
    button.textContent = "正在加载…";
    try {
      await loadDashboard(password);
      sessionStorage.setItem(accessStorageKey, password);
      $("#unlockForm").reset();
    } catch (error) {
      button.disabled = false;
      button.textContent = "解锁查看";
      $("#unlockError").textContent = error instanceof Error && error.name === "OperationError"
        ? "密码不正确，请重试。"
        : error instanceof Error && error.name === "TimeoutError"
          ? "加密数据加载超时，请检查网络后重试。"
          : `解锁失败：${error.message}`;
    }
  });

  const savedPassword = sessionStorage.getItem(accessStorageKey);
  if (!savedPassword) {
    showUnlock();
    return;
  }
  try {
    await loadDashboard(savedPassword);
  } catch {
    sessionStorage.removeItem(accessStorageKey);
    showUnlock("会话已失效，请重新输入密码。");
  }
}

init();
