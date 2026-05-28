import React, { useCallback, useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";

const caseStatuses = [
  "screened",
  "referred",
  "testing",
  "confirmed",
  "treatment_started",
  "closed",
];

const testStatuses = ["not_ordered", "ordered", "pending_result", "negative", "positive"];

function App() {
  const [adminEmail, setAdminEmail] = useState(localStorage.getItem("tb_admin_email") || "");
  const [password, setPassword] = useState("");
  const [token, setToken] = useState(localStorage.getItem("tb_admin_token") || "");
  const [storage, setStorage] = useState("Storage");
  const [toast, setToast] = useState("");
  const [analytics, setAnalytics] = useState(null);
  const [records, setRecords] = useState([]);
  const [selectedClientId, setSelectedClientId] = useState(null);
  const [filters, setFilters] = useState({
    archived: "active",
    caseStatus: "all",
    risk: "all",
    search: "",
    testStatus: "all",
  });

  const selectedRecord = useMemo(
    () => records.find((record) => record.clientId === selectedClientId) || null,
    [records, selectedClientId]
  );

  const showToast = useCallback((message) => {
    setToast(message);
    window.clearTimeout(showToast.timeout);
    showToast.timeout = window.setTimeout(() => setToast(""), 2600);
  }, []);

  const buildHeaders = useCallback(
    () => ({
      "content-type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    }),
    [token]
  );

  const signOut = useCallback(() => {
    setToken("");
    localStorage.removeItem("tb_admin_token");
    setAnalytics(null);
    setRecords([]);
    setSelectedClientId(null);
  }, []);

  const adminFetch = useCallback(
    async (url, options = {}) => {
      const response = await fetch(url, {
        ...options,
        headers: {
          ...buildHeaders(),
          ...(options.headers || {}),
        },
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        if (response.status === 401) {
          signOut();
        }
        throw new Error(data.error || "Request failed");
      }
      if (response.status === 204) {
        return null;
      }
      return response.json();
    },
    [buildHeaders, signOut]
  );

  const queryString = useMemo(() => {
    const params = new URLSearchParams({
      ...filters,
      limit: "500",
    });
    return params.toString();
  }, [filters]);

  const loadStorage = useCallback(async () => {
    const response = await fetch("/storage");
    const data = await response.json();
    setStorage(`${data.mode} storage`);
  }, []);

  const loadAnalytics = useCallback(async () => {
    const data = await adminFetch("/admin/api/analytics");
    setAnalytics(data);
  }, [adminFetch]);

  const loadRecords = useCallback(async () => {
    const data = await adminFetch(`/admin/api/screenings?${queryString}`);
    const nextRecords = data.data || [];
    setRecords(nextRecords);
    setSelectedClientId((current) =>
      nextRecords.some((record) => record.clientId === current)
        ? current
        : nextRecords[0]?.clientId || null
    );
  }, [adminFetch, queryString]);

  const loadAll = useCallback(async () => {
    try {
      await loadStorage();
      if (!token) {
        return;
      }
      await Promise.all([loadAnalytics(), loadRecords()]);
    } catch (error) {
      showToast(error.message || "Unable to load admin data");
    }
  }, [loadAnalytics, loadRecords, loadStorage, showToast, token]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function handleLogin(event) {
    event.preventDefault();
    try {
      const response = await fetch("/admin/api/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: adminEmail, password }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || "Unable to sign in");
      }
      setAdminEmail(data.admin?.email || adminEmail);
      setToken(data.token || "");
      setPassword("");
      localStorage.setItem("tb_admin_email", data.admin?.email || adminEmail);
      localStorage.setItem("tb_admin_token", data.token || "");
      showToast("Signed in as admin");
    } catch (error) {
      showToast(error.message || "Unable to sign in");
    }
  }

  async function updateRecord(clientId, patch, message) {
    const data = await adminFetch(`/admin/api/screenings/${encodeURIComponent(clientId)}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    });
    setRecords((current) =>
      current.map((record) => (record.clientId === clientId ? data.data : record))
    );
    showToast(message);
    await Promise.all([loadAnalytics(), loadRecords()]);
  }

  async function deleteRecord(record) {
    const label = record.patientCode || shortId(record.clientId);
    if (!window.confirm(`Delete ${label}?`)) {
      return;
    }
    await adminFetch(`/admin/api/screenings/${encodeURIComponent(record.clientId)}`, {
      method: "DELETE",
    });
    setSelectedClientId(null);
    showToast("Record deleted");
    await Promise.all([loadAnalytics(), loadRecords()]);
  }

  async function downloadExport(format) {
    const response = await fetch(`/admin/api/export.${format}?${queryString}`, {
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

  if (!token) {
    return (
      <div className="signin-shell">
        <section className="signin-card">
          <div className="signin-copy">
            <div className="brand-mark">TB</div>
            <p className="eyebrow">Tuberculosis DSS</p>
            <h1>Admin Sign In</h1>
            <p>Authorized clinical administration workspace.</p>
          </div>
          <form className="signin-form" onSubmit={handleLogin}>
            <div className="signin-form-header">
              <h2>Welcome back</h2>
              <p>Sign in to continue.</p>
            </div>
            <label className="field">
              <span>Email</span>
              <input
                autoComplete="username"
                type="email"
                value={adminEmail}
                onChange={(event) => setAdminEmail(event.target.value)}
              />
            </label>
            <label className="field">
              <span>Password</span>
              <input
                autoComplete="current-password"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </label>
            <button className="primary-button signin-button" type="submit">
              Sign in
            </button>
          </form>
        </section>
        {toast ? (
          <div className="toast" role="status">
            {toast}
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-title">
          <p className="eyebrow">Tuberculosis DSS</p>
          <h1>Admin Portal</h1>
          <span>{adminEmail}</span>
        </div>
        <div className="topbar-actions">
          <span className="status-pill">{storage}</span>
          <button className="icon-button" type="button" onClick={loadAll}>
            Refresh
          </button>
          <button
            className="secondary-button"
            type="button"
            onClick={() => {
              signOut();
              showToast("Signed out");
            }}
          >
            Sign out
          </button>
        </div>
      </header>

      <main className="dashboard-layout">
        <section className="workspace">
          <Metrics analytics={analytics} />
          <div className="toolbar-panel">
            <div className="toolbar-top">
              <div className="toolbar-heading">
                <h2>Screening Registry</h2>
                <p>{records.length} {records.length === 1 ? "record" : "records"} in view</p>
              </div>
              <div className="export-actions">
                <button className="secondary-button" type="button" onClick={() => downloadExport("csv")}>
                  Export CSV
                </button>
                <button className="secondary-button" type="button" onClick={() => downloadExport("json")}>
                  Export JSON
                </button>
              </div>
            </div>
            <FilterPanel filters={filters} onChange={setFilters} />
          </div>
          <ActionBoard
            analytics={analytics}
            records={records}
            onAction={(record, patch, message) => updateRecord(record.clientId, patch, message)}
          />
          <section className="content-grid">
            <RecordsTable
              records={records}
              selectedClientId={selectedClientId}
              onSelect={setSelectedClientId}
            />
            <RecordDetail
              record={selectedRecord}
              onArchive={(record) =>
                updateRecord(
                  record.clientId,
                  { archived: !record.archivedAt },
                  record.archivedAt ? "Record restored" : "Record archived"
                )
              }
              onDelete={deleteRecord}
              onSave={(record, patch) => updateRecord(record.clientId, patch, "Record saved")}
            />
          </section>
        </section>
      </main>
      {toast ? (
        <div className="toast" role="status">
          {toast}
        </div>
      ) : null}
    </div>
  );
}

function FilterPanel({ filters, onChange }) {
  const update = (key, value) => onChange((current) => ({ ...current, [key]: value }));
  return (
    <section className="filters-grid">
      <label className="field">
        <span>Search</span>
        <input
          type="search"
          placeholder="Patient, status, client ID"
          value={filters.search}
          onChange={(event) => update("search", event.target.value)}
        />
      </label>
      <SelectField label="Risk" value={filters.risk} onChange={(value) => update("risk", value)}>
        <option value="all">All risk levels</option>
        <option value="high">High</option>
        <option value="moderate">Moderate</option>
        <option value="low">Low</option>
      </SelectField>
      <SelectField
        label="Case"
        value={filters.caseStatus}
        onChange={(value) => update("caseStatus", value)}
      >
        <option value="all">All cases</option>
        {caseStatuses.map((status) => (
          <option key={status} value={status}>
            {formatStatus(status)}
          </option>
        ))}
      </SelectField>
      <SelectField
        label="Test"
        value={filters.testStatus}
        onChange={(value) => update("testStatus", value)}
      >
        <option value="all">All tests</option>
        {testStatuses.map((status) => (
          <option key={status} value={status}>
            {formatStatus(status)}
          </option>
        ))}
      </SelectField>
      <SelectField
        label="Archive"
        value={filters.archived}
        onChange={(value) => update("archived", value)}
      >
        <option value="active">Active</option>
        <option value="all">All records</option>
        <option value="archived">Archived</option>
      </SelectField>
    </section>
  );
}

function SelectField({ children, label, value, onChange }) {
  return (
    <label className="field">
      <span>{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        {children}
      </select>
    </label>
  );
}

function Metrics({ analytics }) {
  return (
    <section className="metrics" aria-label="Analytics summary">
      <Metric label="Total" value={analytics?.active ?? 0} />
      <Metric label="High risk" value={analytics?.high ?? 0} tone="danger" />
      <Metric
        label="Due"
        value={Number(analytics?.dueToday ?? 0) + Number(analytics?.overdue ?? 0)}
        tone="warning"
      />
      <Metric label="Confirmed" value={analytics?.confirmed ?? 0} tone="success" />
    </section>
  );
}

function ActionBoard({ analytics, records, onAction }) {
  const dueQueue = analytics?.dueQueue || [];
  const priorityQueue = records
    .filter((record) => {
      const level = record.riskLevel || record.level;
      return (
        !record.archivedAt &&
        level === "high" &&
        !["testing", "confirmed", "treatment_started", "closed"].includes(record.caseStatus || "")
      );
    })
    .slice(0, 4);

  return (
    <section className="action-board">
      <div className="board-column">
        <div className="board-heading">
          <div>
            <p className="eyebrow">Follow-up</p>
            <h2>Due Queue</h2>
          </div>
          <span className="count-pill">{dueQueue.length}</span>
        </div>
        {dueQueue.length === 0 ? (
          <p className="board-empty">No follow-ups are due.</p>
        ) : (
          dueQueue.map((record) => (
            <BoardItem key={record.clientId} record={record}>
              <button
                className="secondary-button compact"
                type="button"
                onClick={() =>
                  onAction(record, { caseStatus: "closed", testStatus: completedTestStatus(record) }, "Follow-up marked done")
                }
              >
                Mark done
              </button>
              <button
                className="primary-button compact"
                type="button"
                onClick={() =>
                  onAction(record, { caseStatus: "testing", testStatus: "ordered" }, "Moved to testing")
                }
              >
                Testing
              </button>
            </BoardItem>
          ))
        )}
      </div>

      <div className="board-column">
        <div className="board-heading">
          <div>
            <p className="eyebrow">Priority</p>
            <h2>High-Risk Intake</h2>
          </div>
          <span className="count-pill danger">{priorityQueue.length}</span>
        </div>
        {priorityQueue.length === 0 ? (
          <p className="board-empty">No high-risk intake cases need triage.</p>
        ) : (
          priorityQueue.map((record) => (
            <BoardItem key={record.clientId} record={record}>
              <button
                className="secondary-button compact"
                type="button"
                onClick={() => onAction(record, { caseStatus: "referred", testStatus: "ordered" }, "Case referred")}
              >
                Refer
              </button>
              <button
                className="primary-button compact"
                type="button"
                onClick={() =>
                  onAction(record, { caseStatus: "confirmed", testStatus: "positive" }, "TB case confirmed")
                }
              >
                Confirm TB
              </button>
            </BoardItem>
          ))
        )}
      </div>
    </section>
  );
}

function BoardItem({ children, record }) {
  const level = record.riskLevel || record.level || "low";
  return (
    <article className="board-item">
      <div>
        <div className="board-title-row">
          <strong>{record.patientCode || "Uncoded patient"}</strong>
          <span className={`risk-badge ${level}`}>{level}</span>
        </div>
        <p>
          {formatStatus(record.caseStatus || "screened")} · {record.followUpAt ? formatDateTime(record.followUpAt) : "No follow-up set"}
        </p>
      </div>
      <div className="board-actions">{children}</div>
    </article>
  );
}

function completedTestStatus(record) {
  if (record.testStatus === "positive" || record.testStatus === "negative") {
    return record.testStatus;
  }
  return "negative";
}

function Metric({ label, value, tone = "" }) {
  return (
    <div className={`metric ${tone}`}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function RecordsTable({ records, selectedClientId, onSelect }) {
  return (
    <section className="records-panel">
      <div className="panel-heading table-heading">
        <h2>Screenings</h2>
        <span className="muted">{records.length} {records.length === 1 ? "record" : "records"}</span>
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Patient</th>
              <th>Risk</th>
              <th>Case</th>
              <th>Test</th>
              <th>Follow-up</th>
              <th>Created</th>
            </tr>
          </thead>
          <tbody>
            {records.length === 0 ? (
              <tr>
                <td colSpan="6" className="empty-cell">
                  No records
                </td>
              </tr>
            ) : (
              records.map((record) => {
                const level = record.riskLevel || record.level || "low";
                return (
                  <tr
                    className={`record-row ${record.clientId === selectedClientId ? "selected" : ""}`}
                    key={record.clientId}
                    onClick={() => onSelect(record.clientId)}
                  >
                    <td>
                      <div className="patient-cell">{record.patientCode || "N/A"}</div>
                      <div className="subtle-cell">{shortId(record.clientId)}</div>
                    </td>
                    <td>
                      <span className={`risk-badge ${level}`}>{level}</span>
                    </td>
                    <td>{formatStatus(record.caseStatus || "screened")}</td>
                    <td>{formatStatus(record.testStatus || "not_ordered")}</td>
                    <td>{formatDateTime(record.followUpAt)}</td>
                    <td>{formatDateTime(record.createdAt)}</td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function RecordDetail({ record, onArchive, onDelete, onSave }) {
  const [draft, setDraft] = useState(createDraft(record));

  useEffect(() => {
    setDraft(createDraft(record));
  }, [record]);

  if (!record) {
    return (
      <aside className="detail-panel">
        <div className="empty-detail">
          <p>Select a record</p>
        </div>
      </aside>
    );
  }

  const level = record.riskLevel || record.level || "low";
  return (
    <aside className="detail-panel">
      <div className="record-detail">
        <div className="detail-header">
          <div>
            <p className="eyebrow">Selected record</p>
            <h2>{record.patientCode || "N/A"}</h2>
            <p className="muted">{record.clientId}</p>
          </div>
          <span className={`risk-badge ${level}`}>{level}</span>
        </div>

        <dl className="summary-list">
          <div><dt>Age</dt><dd>{record.age ?? "N/A"}</dd></div>
          <div><dt>Sex</dt><dd>{formatStatus(record.sex || "N/A")}</dd></div>
          <div><dt>Score</dt><dd>{record.riskScore ?? record.score ?? 0}</dd></div>
          <div><dt>Category</dt><dd>{formatStatus(record.detectionCategory || "")}</dd></div>
        </dl>

        <section className="detail-section">
          <h3>Clinical Signals</h3>
          <div className="tag-list">
            {(record.reasons?.length ? record.reasons : ["No selected signals"]).map((item) => (
              <span className="tag" key={item}>{item}</span>
            ))}
          </div>
          <div className="alert-list">
            {(record.redFlags || []).map((item) => (
              <span className="alert-tag" key={item}>{item}</span>
            ))}
          </div>
        </section>

        <section className="detail-section">
          <h3>Workflow</h3>
          <SelectField
            label="Case status"
            value={draft.caseStatus}
            onChange={(value) => setDraft((current) => ({ ...current, caseStatus: value }))}
          >
            {caseStatuses.map((status) => (
              <option key={status} value={status}>{formatStatus(status)}</option>
            ))}
          </SelectField>
          <SelectField
            label="Test status"
            value={draft.testStatus}
            onChange={(value) => setDraft((current) => ({ ...current, testStatus: value }))}
          >
            {testStatuses.map((status) => (
              <option key={status} value={status}>{formatStatus(status)}</option>
            ))}
          </SelectField>
          <label className="field">
            <span>Follow-up</span>
            <input
              type="datetime-local"
              value={draft.followUpAt}
              onChange={(event) => setDraft((current) => ({ ...current, followUpAt: event.target.value }))}
            />
          </label>
          <label className="field">
            <span>Notes</span>
            <textarea
              rows="5"
              value={draft.notes}
              onChange={(event) => setDraft((current) => ({ ...current, notes: event.target.value }))}
            />
          </label>
        </section>

        <div className="detail-actions">
          <button className="primary-button" type="button" onClick={() => onSave(record, draft)}>
            Save
          </button>
          <button className="secondary-button" type="button" onClick={() => onArchive(record)}>
            {record.archivedAt ? "Unarchive" : "Archive"}
          </button>
          <button className="danger-button" type="button" onClick={() => onDelete(record)}>
            Delete
          </button>
        </div>
      </div>
    </aside>
  );
}

function createDraft(record) {
  return {
    caseStatus: record?.caseStatus || "screened",
    followUpAt: toDateTimeInput(record?.followUpAt),
    notes: record?.notes || "",
    testStatus: record?.testStatus || "not_ordered",
  };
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
  return String(value || "").replace(/_/g, " ");
}

function shortId(value) {
  const text = String(value || "");
  return text.length > 18 ? `${text.slice(0, 18)}...` : text;
}

createRoot(document.getElementById("root")).render(<App />);
