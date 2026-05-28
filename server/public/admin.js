const state = {
  apiKey: localStorage.getItem("tb_admin_api_key") || "",
  records: [],
  selectedClientId: null,
};

const els = {
  apiKeyInput: document.querySelector("#apiKeyInput"),
  archiveFilter: document.querySelector("#archiveFilter"),
  archiveRecordButton: document.querySelector("#archiveRecordButton"),
  caseFilter: document.querySelector("#caseFilter"),
  caseStatusInput: document.querySelector("#caseStatusInput"),
  csvButton: document.querySelector("#csvButton"),
  deleteRecordButton: document.querySelector("#deleteRecordButton"),
  detailAge: document.querySelector("#detailAge"),
  detailCategory: document.querySelector("#detailCategory"),
  detailClient: document.querySelector("#detailClient"),
  detailPatient: document.querySelector("#detailPatient"),
  detailRisk: document.querySelector("#detailRisk"),
  detailScore: document.querySelector("#detailScore"),
  detailSex: document.querySelector("#detailSex"),
  emptyDetail: document.querySelector("#emptyDetail"),
  followUpInput: document.querySelector("#followUpInput"),
  jsonButton: document.querySelector("#jsonButton"),
  metricConfirmed: document.querySelector("#metricConfirmed"),
  metricDue: document.querySelector("#metricDue"),
  metricHigh: document.querySelector("#metricHigh"),
  metricTotal: document.querySelector("#metricTotal"),
  notesInput: document.querySelector("#notesInput"),
  recordDetail: document.querySelector("#recordDetail"),
  recordsBody: document.querySelector("#recordsBody"),
  refreshButton: document.querySelector("#refreshButton"),
  resultCount: document.querySelector("#resultCount"),
  riskFilter: document.querySelector("#riskFilter"),
  saveApiKeyButton: document.querySelector("#saveApiKeyButton"),
  saveRecordButton: document.querySelector("#saveRecordButton"),
  searchInput: document.querySelector("#searchInput"),
  signalList: document.querySelector("#signalList"),
  redFlagList: document.querySelector("#redFlagList"),
  storageBadge: document.querySelector("#storageBadge"),
  testFilter: document.querySelector("#testFilter"),
  testStatusInput: document.querySelector("#testStatusInput"),
  toast: document.querySelector("#toast"),
};

const filters = [
  els.searchInput,
  els.riskFilter,
  els.caseFilter,
  els.testFilter,
  els.archiveFilter,
];

els.apiKeyInput.value = state.apiKey;

els.refreshButton.addEventListener("click", loadAll);
els.saveApiKeyButton.addEventListener("click", () => {
  state.apiKey = els.apiKeyInput.value.trim();
  localStorage.setItem("tb_admin_api_key", state.apiKey);
  showToast("API key saved");
  loadAll();
});

for (const input of filters) {
  input.addEventListener("input", debounce(loadRecords, 180));
}

els.saveRecordButton.addEventListener("click", saveSelectedRecord);
els.archiveRecordButton.addEventListener("click", toggleArchiveSelectedRecord);
els.deleteRecordButton.addEventListener("click", deleteSelectedRecord);
els.csvButton.addEventListener("click", () => downloadExport("csv"));
els.jsonButton.addEventListener("click", () => downloadExport("json"));

loadAll();

async function loadAll() {
  try {
    await Promise.all([loadStorage(), loadAnalytics(), loadRecords()]);
  } catch (error) {
    showToast(error.message || "Unable to load admin data");
  }
}

async function loadStorage() {
  const response = await fetch("/storage");
  const data = await response.json();
  els.storageBadge.textContent = `${data.mode} storage`;
}

async function loadAnalytics() {
  const data = await adminFetch("/admin/api/analytics");
  els.metricTotal.textContent = data.active ?? 0;
  els.metricHigh.textContent = data.high ?? 0;
  els.metricDue.textContent = Number(data.dueToday ?? 0) + Number(data.overdue ?? 0);
  els.metricConfirmed.textContent = data.confirmed ?? 0;
}

async function loadRecords() {
  const data = await adminFetch(`/admin/api/screenings?${buildQuery()}`);
  state.records = data.data || [];
  if (!state.records.some((record) => record.clientId === state.selectedClientId)) {
    state.selectedClientId = state.records[0]?.clientId || null;
  }
  renderRecords();
  renderSelectedRecord();
}

function renderRecords() {
  els.resultCount.textContent = `${state.records.length} ${state.records.length === 1 ? "record" : "records"}`;

  if (state.records.length === 0) {
    els.recordsBody.innerHTML = `<tr><td colspan="6" class="empty-cell">No records</td></tr>`;
    return;
  }

  els.recordsBody.innerHTML = state.records
    .map((record) => {
      const level = record.riskLevel || record.level || "low";
      const selected = record.clientId === state.selectedClientId ? " selected" : "";
      return `
        <tr class="record-row${selected}" data-client-id="${escapeHtml(record.clientId)}">
          <td>
            <div class="patient-cell">${escapeHtml(record.patientCode || "N/A")}</div>
            <div class="subtle-cell">${escapeHtml(shortId(record.clientId))}</div>
          </td>
          <td><span class="risk-badge ${escapeHtml(level)}">${escapeHtml(level)}</span></td>
          <td>${formatStatus(record.caseStatus || "screened")}</td>
          <td>${formatStatus(record.testStatus || "not_ordered")}</td>
          <td>${formatDateTime(record.followUpAt)}</td>
          <td>${formatDateTime(record.createdAt)}</td>
        </tr>
      `;
    })
    .join("");

  for (const row of els.recordsBody.querySelectorAll(".record-row")) {
    row.addEventListener("click", () => {
      state.selectedClientId = row.dataset.clientId;
      renderRecords();
      renderSelectedRecord();
    });
  }
}

function renderSelectedRecord() {
  const record = state.records.find((item) => item.clientId === state.selectedClientId);
  if (!record) {
    els.emptyDetail.classList.remove("hidden");
    els.recordDetail.classList.add("hidden");
    return;
  }

  const level = record.riskLevel || record.level || "low";
  els.emptyDetail.classList.add("hidden");
  els.recordDetail.classList.remove("hidden");
  els.detailPatient.textContent = record.patientCode || "N/A";
  els.detailClient.textContent = record.clientId || "";
  els.detailRisk.textContent = level;
  els.detailRisk.className = `risk-badge ${level}`;
  els.detailAge.textContent = record.age ?? "N/A";
  els.detailSex.textContent = formatStatus(record.sex || "N/A");
  els.detailScore.textContent = record.riskScore ?? record.score ?? 0;
  els.detailCategory.textContent = formatStatus(record.detectionCategory || "");
  els.caseStatusInput.value = record.caseStatus || "screened";
  els.testStatusInput.value = record.testStatus || "not_ordered";
  els.followUpInput.value = toDateTimeInput(record.followUpAt);
  els.notesInput.value = record.notes || "";
  els.archiveRecordButton.textContent = record.archivedAt ? "Unarchive" : "Archive";
  els.signalList.innerHTML = renderTags(record.reasons || []);
  els.redFlagList.innerHTML = renderAlertTags(record.redFlags || []);
}

async function saveSelectedRecord() {
  const record = getSelectedRecord();
  if (!record) {
    return;
  }
  const patch = {
    caseStatus: els.caseStatusInput.value,
    testStatus: els.testStatusInput.value,
    followUpAt: els.followUpInput.value || "",
    notes: els.notesInput.value,
  };
  await updateRecord(record.clientId, patch, "Record saved");
}

async function toggleArchiveSelectedRecord() {
  const record = getSelectedRecord();
  if (!record) {
    return;
  }
  await updateRecord(record.clientId, { archived: !record.archivedAt }, record.archivedAt ? "Record restored" : "Record archived");
}

async function deleteSelectedRecord() {
  const record = getSelectedRecord();
  if (!record) {
    return;
  }
  const label = record.patientCode || shortId(record.clientId);
  if (!confirm(`Delete ${label}?`)) {
    return;
  }
  await adminFetch(`/admin/api/screenings/${encodeURIComponent(record.clientId)}`, {
    method: "DELETE",
  });
  state.selectedClientId = null;
  showToast("Record deleted");
  await Promise.all([loadAnalytics(), loadRecords()]);
}

async function updateRecord(clientId, patch, message) {
  const data = await adminFetch(`/admin/api/screenings/${encodeURIComponent(clientId)}`, {
    method: "PATCH",
    body: JSON.stringify(patch),
  });
  const index = state.records.findIndex((record) => record.clientId === clientId);
  if (index >= 0) {
    state.records[index] = data.data;
  }
  showToast(message);
  await Promise.all([loadAnalytics(), loadRecords()]);
}

async function downloadExport(format) {
  const response = await fetch(`/admin/api/export.${format}?${buildQuery()}`, {
    headers: buildHeaders(),
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.error || `Unable to export ${format.toUpperCase()}`);
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `tb-screenings-${Date.now()}.${format}`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

async function adminFetch(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      ...buildHeaders(),
      ...(options.headers || {}),
    },
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.error || "Request failed");
  }
  if (response.status === 204) {
    return null;
  }
  return response.json();
}

function buildHeaders() {
  const headers = { "content-type": "application/json" };
  if (state.apiKey) {
    headers["x-api-key"] = state.apiKey;
  }
  return headers;
}

function buildQuery() {
  const params = new URLSearchParams({
    archived: els.archiveFilter.value,
    caseStatus: els.caseFilter.value,
    limit: "500",
    risk: els.riskFilter.value,
    search: els.searchInput.value.trim(),
    testStatus: els.testFilter.value,
  });
  return params.toString();
}

function getSelectedRecord() {
  return state.records.find((record) => record.clientId === state.selectedClientId) || null;
}

function renderTags(items) {
  if (!items.length) {
    return `<span class="tag">No selected signals</span>`;
  }
  return items.map((item) => `<span class="tag">${escapeHtml(item)}</span>`).join("");
}

function renderAlertTags(items) {
  return items.map((item) => `<span class="alert-tag">${escapeHtml(item)}</span>`).join("");
}

function formatDateTime(value) {
  if (!value) {
    return "Not set";
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "Not set";
  }
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function toDateTimeInput(value) {
  if (!value) {
    return "";
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
}

function formatStatus(value) {
  return escapeHtml(String(value || "").replace(/_/g, " "));
}

function shortId(value) {
  const text = String(value || "");
  return text.length > 18 ? `${text.slice(0, 18)}...` : text;
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function showToast(message) {
  els.toast.textContent = message;
  els.toast.classList.remove("hidden");
  clearTimeout(showToast.timeout);
  showToast.timeout = setTimeout(() => els.toast.classList.add("hidden"), 2600);
}

function debounce(fn, delay) {
  let timeout;
  return (...args) => {
    clearTimeout(timeout);
    timeout = setTimeout(() => fn(...args), delay);
  };
}
