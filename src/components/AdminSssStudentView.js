import React, { useState, useEffect } from "react";
import { Container, Row, Col, Spinner } from "react-bootstrap";
import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import {
  Search,
  Hash,
  Phone,
  Mail,
  IndianRupee,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Lock,
  LogOut,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Printer,
} from "lucide-react";
import * as XLSX from "xlsx";
import API_BASE_URL from "./ApiConfig";

const STREAMS = [
  "All",
  "Full stack web development ( React and node )",
  "Full stack web development ( using python flask etc )",
  "Python Data Analysis",
];

// Fee plan: Rs. 2000 at the start of the program + Rs. 2000 after 1.5 months
const INSTALLMENTS = [
  { no: 1, label: "Installment 1", sub: "Start of program", amount: 2000 },
  { no: 2, label: "Installment 2", sub: "After 1.5 months", amount: 2000 },
];
const ADMIN_PASSWORD = "nandini123#";

/* Returns the payment record for one installment: { status, method, paidAt } */
const getInstallment = (student, no) => {
  const p = student.payments && student.payments[`installment${no}`];
  return p && p.status === "paid" ? p : { status: "pending", method: null };
};
const statusText = (student, no) => {
  const p = getInstallment(student, no);
  return p.status === "paid" ? `Paid (${p.method ? p.method.toUpperCase() : "-"})` : "Pending";
};
const isFullyPaid = (s) => getInstallment(s, 1).status === "paid" && getInstallment(s, 2).status === "paid";
const paidCount = (s) => INSTALLMENTS.filter((i) => getInstallment(s, i.no).status === "paid").length;

export default function AdminSssStudentView() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [passwordInput, setPasswordInput] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [activeTab, setActiveTab] = useState("All");

  const [updatingId, setUpdatingId] = useState(null);

  useEffect(() => {
    const authFlag = localStorage.getItem("sss_admin_auth");
    if (authFlag === "true") {
      setIsAuthenticated(true);
    }
  }, []);

  useEffect(() => {
    if (isAuthenticated) {
      fetchStudents();
    }
  }, [isAuthenticated]);

  const handleLogin = (e) => {
    e.preventDefault();
    if (passwordInput === ADMIN_PASSWORD) {
      localStorage.setItem("sss_admin_auth", "true");
      setIsAuthenticated(true);
      toast.success("Access Granted");
    } else {
      toast.error("Incorrect password");
      setPasswordInput("");
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("sss_admin_auth");
    setIsAuthenticated(false);
    setPasswordInput("");
    setShowPassword(false);
    setStudents([]);
    toast.info("Logged out successfully");
  };

  const fetchStudents = async () => {
    setLoading(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/students`);
      const result = await response.json();

      if (result.success) {
        setStudents(result.data);
      } else {
        toast.error(result.message || "Failed to fetch students.");
      }
    } catch (error) {
      console.error(error);
      toast.error("Could not connect to the server.");
    } finally {
      setLoading(false);
    }
  };

  /* Mark one installment (1 or 2) as paid via UPI or cash */
  const handlePayment = async (id, installment, method) => {
    const student = students.find((s) => s.id === id);

    // Guard: installment 2 can only be marked once installment 1 is paid
    if (installment === 2 && student && getInstallment(student, 1).status !== "paid") {
      toast.error("Please mark Installment 1 as paid first.");
      return;
    }

    const current = student ? getInstallment(student, installment) : null;
    if (current && current.status === "paid" && current.method === method) return;

    setUpdatingId(`${id}-${installment}-${method}`);

    try {
      const response = await fetch(`${API_BASE_URL}/api/students/${id}/pay`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ installment, paymentMethod: method }),
      });

      const result = await response.json();

      if (result.success) {
        toast.success(`Installment ${installment} marked as ${method.toUpperCase()}!`);

        setStudents((prev) =>
          prev.map((s) =>
            s.id === id
              ? { ...s, payments: result.payments, paymentStatus: result.paymentStatus }
              : s
          )
        );
      } else {
        toast.error(result.message || "Failed to update payment.");
      }
    } catch (error) {
      console.error(error);
      toast.error("Could not connect to the server.");
    } finally {
      setUpdatingId(null);
    }
  };

  /*
   * Sorted rows shared by the Excel download and the print sheet.
   * Order (top → bottom):
   *   1. Both installments pending
   *   2. Installment 1 paid, installment 2 pending
   *   3. Both installments paid
   * Inside each group, students stay in their original registration order.
   */
  const getSortedStudents = () => {
    const rank = (s) => {
      const p1 = getInstallment(s, 1).status === "paid";
      const p2 = getInstallment(s, 2).status === "paid";
      if (!p1 && !p2) return 0; // both pending
      if (p1 && !p2) return 1; // first paid, second pending
      if (p1 && p2) return 2; // both paid
      return 1; // safety net (should not happen)
    };
    return students
      .map((s, idx) => ({ s, idx, r: rank(s) }))
      .sort((a, b) => (a.r !== b.r ? a.r - b.r : a.idx - b.idx))
      .map((x) => x.s);
  };

  /* Rows shared by the Excel download and the print sheet */
  const getExportRows = () =>
    getSortedStudents().map((s, i) => ({
      "S.No": i + 1,
      "Student Name": s.name || "",
      "Registration No": s.regNo || "",
      "Phone Number": s.phone || "",
      "Stream Selected": s.stream || "",
      "Installment 1 Status": statusText(s, 1),
      "Installment 2 Status": statusText(s, 2),
    }));

  /* Print the same sheet */
  const printSheet = () => {
    if (!students.length) {
      toast.info("No students to print yet.");
      return;
    }
    const rows = getExportRows();
    const headers = Object.keys(rows[0]);
    const esc = (v) =>
      String(v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

    const head = headers.map((h) => `<th>${esc(h)}</th>`).join("");
    const body = rows
      .map((r) => `<tr>${headers.map((h) => `<td>${esc(r[h])}</td>`).join("")}</tr>`)
      .join("");
    const date = new Date().toLocaleDateString("en-IN", { dateStyle: "medium" });

    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>SSS Students</title>
<style>
  @page { size: A4 landscape; margin: 12mm; }
  body { font-family: Arial, Helvetica, sans-serif; color: #111; margin: 0; }
  h1 { font-size: 16px; margin: 0 0 2px; }
  p { font-size: 11px; color: #555; margin: 0 0 10px; }
  table { width: 100%; border-collapse: collapse; font-size: 11px; }
  th, td { border: 1px solid #999; padding: 5px 7px; text-align: left; }
  th { background: #e8eefc; }
  tr { page-break-inside: avoid; }
  thead { display: table-header-group; }
</style></head><body>
<h1>Sri Sathya Sai Institute for Women - Registered Students</h1>
<p>Printed on ${esc(date)} · Total students: ${rows.length}</p>
<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>
</body></html>`;

    const frame = document.createElement("iframe");
    frame.style.position = "fixed";
    frame.style.right = "0";
    frame.style.bottom = "0";
    frame.style.width = "0";
    frame.style.height = "0";
    frame.style.border = "0";
    document.body.appendChild(frame);

    const doc = frame.contentWindow.document;
    doc.open();
    doc.write(html);
    doc.close();

    setTimeout(() => {
      try {
        frame.contentWindow.focus();
        frame.contentWindow.print();
      } catch (err) {
        console.error(err);
        toast.error("Could not open the print dialog.");
      }
      setTimeout(() => {
        if (frame.parentNode) frame.parentNode.removeChild(frame);
      }, 1500);
    }, 300);
  };

  /* Download all students as an Excel sheet (sorted by payment status) */
  const downloadExcel = () => {
    if (!students.length) {
      toast.info("No students to export yet.");
      return;
    }
    try {
      const rows = getExportRows();

      const sheet = XLSX.utils.json_to_sheet(rows);
      sheet["!cols"] = [
        { wch: 6 },
        { wch: 28 },
        { wch: 18 },
        { wch: 14 },
        { wch: 52 },
        { wch: 20 },
        { wch: 20 },
      ];

      const book = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(book, sheet, "Students");

      const d = new Date();
      const stamp = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      XLSX.writeFile(book, `SSS_Students_${stamp}.xlsx`);
      toast.success("Excel file downloaded!");
    } catch (err) {
      console.error(err);
      toast.error("Could not create the Excel file.");
    }
  };

  /* Filter logic */
  const filteredStudents = students.filter((student) => {
    const p1 = getInstallment(student, 1).status === "paid";
    const p2 = getInstallment(student, 2).status === "paid";

    // Pending = 1st installment not paid yet, First = 1st paid and 2nd still due, Paid = both paid
    if (activeTab === "All" && p1) return false;
    if (activeTab === "First" && !(p1 && !p2)) return false;
    if (activeTab === "Paid" && !(p1 && p2)) return false;
    if (!["All", "Paid", "First"].includes(activeTab) && student.stream !== activeTab) return false;

    const term = searchTerm.toLowerCase();
    const name = (student.name || "").toLowerCase();
    const regNo = (student.regNo || "").toLowerCase();
    const phone = (student.phone || "").toLowerCase();
    const refNo = `AKSD-${(student.phone || "").slice(-4)}`.toLowerCase();

    return name.includes(term) || regNo.includes(term) || phone.includes(term) || refNo.includes(term);
  });

  /* Stats: money collected, split by method, counted per paid installment */
  let upiTotal = 0;
  let cashTotal = 0;
  let upiCount = 0;
  let cashCount = 0;
  students.forEach((s) => {
    INSTALLMENTS.forEach((inst) => {
      const p = getInstallment(s, inst.no);
      if (p.status !== "paid") return;
      if (p.method === "upi") {
        upiTotal += inst.amount;
        upiCount += 1;
      } else if (p.method === "cash") {
        cashTotal += inst.amount;
        cashCount += 1;
      }
    });
  });
  const collected = upiTotal + cashTotal;

  const getTabCount = (tab) => {
    if (tab === "All") return students.filter((s) => getInstallment(s, 1).status !== "paid").length;
    if (tab === "Paid") return students.filter((s) => isFullyPaid(s)).length;
    if (tab === "First")
      return students.filter((s) => getInstallment(s, 1).status === "paid" && getInstallment(s, 2).status !== "paid").length;
    return students.filter((s) => s.stream === tab).length;
  };

  // --- SECURITY SCREEN ---
  if (!isAuthenticated) {
    return (
      <div className="admin-page d-flex align-items-center justify-content-center">
        <style>{css}</style>
        <ToastContainer position="top-center" autoClose={3000} theme="dark" />
        <div className="admin-login-box">
          <div className="admin-login-icon">
            <Lock size={32} />
          </div>
          <h2>Admin Access</h2>
          <p>Please enter the password to view student registrations.</p>
          <form onSubmit={handleLogin}>
            <div className="admin-password-wrapper">
              <input
                type={showPassword ? "text" : "password"}
                placeholder="Enter password"
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                autoFocus
              />
              <button
                type="button"
                className="admin-eye-btn"
                onClick={() => setShowPassword(!showPassword)}
                tabIndex="-1"
              >
                {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
              </button>
            </div>
            <button type="submit" className="admin-btn admin-btn-primary w-100 mt-3">
              Unlock Dashboard
            </button>
          </form>
        </div>
      </div>
    );
  }

  // --- MAIN DASHBOARD ---
  return (
    <div className="admin-page">
      <style>{css}</style>
      <ToastContainer position="top-center" autoClose={3000} theme="dark" />

      <header className="admin-header">
        <Container fluid className="px-4">
          <div className="admin-header-content">
            <div>
              <h1>Admin Student Form View</h1>
              <p>Sri Sathya Sai Institute for Women - Registered Students</p>
            </div>

            <div className="admin-header-actions">
              <div className="admin-compact-stats">
                <div className="admin-stat-item">
                  <span className="admin-stat-dot upi-dot" />
                  <span className="admin-stat-text">
                    UPI: <strong>₹{upiTotal}</strong> <span className="admin-stat-count">({upiCount})</span>
                  </span>
                </div>
                <div className="admin-stat-item">
                  <span className="admin-stat-dot cash-dot" />
                  <span className="admin-stat-text">
                    Cash: <strong>₹{cashTotal}</strong> <span className="admin-stat-count">({cashCount})</span>
                  </span>
                </div>
                <div className="admin-stat-item">
                  <span className="admin-stat-text">
                    Collected: <strong>₹{collected}</strong>
                  </span>
                </div>
              </div>

              <div className="admin-action-buttons">
                <button
                  type="button"
                  className="admin-btn admin-btn-outline"
                  onClick={printSheet}
                  disabled={loading || !students.length}
                >
                  <Printer size={16} /> Print
                </button>
                <button
                  type="button"
                  className="admin-btn admin-btn-excel"
                  onClick={downloadExcel}
                  disabled={loading || !students.length}
                >
                  <FileSpreadsheet size={16} /> Download Excel
                </button>
                <button type="button" className="admin-btn admin-btn-outline" onClick={fetchStudents} disabled={loading}>
                  <RefreshCw size={16} className={loading ? "spin" : ""} /> Refresh
                </button>
                <button type="button" className="admin-btn admin-btn-logout" onClick={handleLogout}>
                  <LogOut size={16} /> Logout
                </button>
              </div>
            </div>
          </div>

          <div className="admin-tabs-container">
            {STREAMS.map((stream) => (
              <button
                key={stream}
                className={`admin-tab ${activeTab === stream ? "active" : ""}`}
                onClick={() => setActiveTab(stream)}
              >
                {stream === "All" ? "Pending" : stream} <span className="admin-tab-count">({getTabCount(stream)})</span>
              </button>
            ))}
            <button
              className={`admin-tab ${activeTab === "First" ? "active" : ""}`}
              onClick={() => setActiveTab("First")}
            >
              1st installment paid <span className="admin-tab-count">({getTabCount("First")})</span>
            </button>
            <button
              className={`admin-tab ${activeTab === "Paid" ? "active" : ""}`}
              onClick={() => setActiveTab("Paid")}
            >
              Fully paid <span className="admin-tab-count">({getTabCount("Paid")})</span>
            </button>
          </div>
        </Container>
      </header>

      <Container fluid className="px-4 admin-main">
        <div className="admin-search-box">
          <Search size={20} className="admin-search-icon" />
          <input
            type="text"
            placeholder="Search by reference number, student name, or phone number..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="admin-search-input"
          />
        </div>

        {loading ? (
          <div className="admin-loading">
            <Spinner animation="border" variant="primary" />
            <p>Loading students data...</p>
          </div>
        ) : filteredStudents.length === 0 ? (
          <div className="admin-empty">
            <AlertCircle size={40} />
            <h3>No students found</h3>
            <p>
              {searchTerm || activeTab !== "All"
                ? "No matches found for your current filters. Try adjusting them."
                : "No pending registrations have been submitted yet."}
            </p>
          </div>
        ) : (
          <Row className="g-4">
            {filteredStudents.map((student) => {
              const refNo = `AKSD-${(student.phone || "").slice(-4)}`;
              const initial = (student.name || "?").trim().charAt(0).toUpperCase();
              const done = paidCount(student);
              const firstPaid = getInstallment(student, 1).status === "paid";

              return (
                <Col xs={12} md={6} lg={4} xl={3} key={student.id}>
                  <div className="admin-card">
                    <div className="admin-card-top">
                      <div className="admin-avatar">{initial}</div>
                      <div className="admin-card-basic">
                        <h3 title={student.name}>{student.name}</h3>
                        <span className="admin-ref">{refNo}</span>

                        <div className="admin-info-row" title={student.regNo}>
                          <Hash size={14} />
                          <span>{student.regNo}</span>
                        </div>
                        <div className="admin-info-row" title={`+91 ${student.phone}`}>
                          <Phone size={14} />
                          <span>+91 {student.phone}</span>
                        </div>
                        <div className="admin-info-row" title={student.email}>
                          <Mail size={14} />
                          <span>{student.email}</span>
                        </div>
                      </div>
                    </div>

                    <div className="admin-divider" />

                    <div className="admin-course-details">
                      <div className="admin-detail-row">
                        <span className="admin-label">Semester</span>
                        <span className="admin-value">{student.semester}</span>
                      </div>
                      <div className="admin-detail-row">
                        <span className="admin-label">Level</span>
                        <span className="admin-value">{student.level} / 10</span>
                      </div>
                      <div className="admin-detail-row admin-span-2">
                        <span className="admin-label">Stream</span>
                        <span className="admin-value admin-stream-text" title={student.stream}>
                          {student.stream}
                        </span>
                      </div>
                      <div className="admin-detail-row admin-span-2">
                        <span className="admin-label">Registered</span>
                        <span className="admin-value">
                          {new Date(student.registeredAt).toLocaleDateString("en-IN")}
                        </span>
                      </div>
                    </div>

                    <div className="admin-payment-section">
                      <div className="admin-payment-title">
                        <IndianRupee size={16} /> Fee Status
                        <span className={`admin-progress ${done === INSTALLMENTS.length ? "full" : ""}`}>
                          {done}/{INSTALLMENTS.length} paid
                        </span>
                      </div>

                      {INSTALLMENTS.map((inst) => {
                        const p = getInstallment(student, inst.no);
                        const paid = p.status === "paid";
                        const upiActive = paid && p.method === "upi";
                        const cashActive = paid && p.method === "cash";
                        const upiLoading = updatingId === `${student.id}-${inst.no}-upi`;
                        const cashLoading = updatingId === `${student.id}-${inst.no}-cash`;
                        // Installment 2 is locked until installment 1 is paid
                        const locked = inst.no === 2 && !firstPaid;

                        return (
                          <div className={`admin-inst ${paid ? "paid" : ""} ${locked ? "locked" : ""}`} key={inst.no}>
                            <div className="admin-inst-head">
                              <div>
                                <div className="admin-inst-name">
                                  {inst.label} · ₹{inst.amount}
                                </div>
                                <div className="admin-inst-sub">
                                  {inst.sub}
                                  {locked && <span className="admin-lock-hint"> · Unlock after Installment 1</span>}
                                </div>
                              </div>
                              {paid ? (
                                <span className="admin-paid-indicator">
                                  <CheckCircle2 size={15} /> {p.method ? p.method.toUpperCase() : "PAID"}
                                </span>
                              ) : (
                                <span className="admin-pending-tag">Pending</span>
                              )}
                            </div>

                            <div className="admin-payment-actions">
                              <button
                                type="button"
                                className={`admin-btn admin-btn-upi ${upiActive ? "active" : ""}`}
                                onClick={() => handlePayment(student.id, inst.no, "upi")}
                                disabled={updatingId !== null || upiActive || locked}
                              >
                                {upiLoading ? <Spinner size="sm" animation="border" /> : upiActive ? "UPI Selected" : "Paid via UPI"}
                              </button>
                              <button
                                type="button"
                                className={`admin-btn admin-btn-cash ${cashActive ? "active" : ""}`}
                                onClick={() => handlePayment(student.id, inst.no, "cash")}
                                disabled={updatingId !== null || cashActive || locked}
                              >
                                {cashLoading ? <Spinner size="sm" animation="border" /> : cashActive ? "Cash Selected" : "Paid via Cash"}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </Col>
              );
            })}
          </Row>
        )}
      </Container>
    </div>
  );
}

/* ---------------- Internal CSS ---------------- */
const css = `
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap');

.admin-page {
  --bg: #07080b;
  --surface: #0d0f14;
  --surface-2: #11141b;
  --line: #1c212c;
  --line-2: #2a3140;
  --text: #ffffff;
  --body: #b4bac7;
  --muted: #8a93a6;
  --blue: #2563eb;
  --blue-2: #3b82f6;
  --green: #22c55e;
  --green-dark: #16a34a;
  --amber: #fbbf24;
  --bad: #f87171;
  min-height: 100vh;
  background-color: var(--bg);
  color: var(--body);
  font-family: 'Inter', system-ui, -apple-system, sans-serif;
  padding-bottom: 50px;
}

/* ════ LOGIN ════ */
.admin-login-box {
  background: var(--surface); border: 1px solid var(--line-2); border-radius: 20px;
  padding: 40px; width: 100%; max-width: 400px; text-align: center;
  box-shadow: 0 20px 40px rgba(0, 0, 0, 0.5);
}
.admin-login-icon {
  width: 64px; height: 64px; background: rgba(59, 130, 246, 0.1);
  border: 1px solid rgba(59, 130, 246, 0.3); border-radius: 50%;
  display: flex; align-items: center; justify-content: center; margin: 0 auto 20px; color: var(--blue-2);
}
.admin-login-box h2 { color: var(--text); font-size: 1.5rem; font-weight: 700; margin-bottom: 8px; }
.admin-login-box p { color: var(--muted); font-size: 0.9rem; margin-bottom: 24px; line-height: 1.5; }
.admin-password-wrapper { position: relative; display: flex; align-items: center; }
.admin-password-wrapper input {
  width: 100%; background: var(--surface-2); border: 1px solid var(--line-2); border-radius: 10px;
  padding: 14px 44px 14px 16px; color: var(--text); font-size: 1rem; font-family: inherit; outline: none;
  transition: border-color 0.2s;
}
.admin-password-wrapper input:focus { border-color: var(--blue-2); }
.admin-password-wrapper input::placeholder { color: #5d6579; }
.admin-eye-btn {
  position: absolute; right: 12px; background: transparent; border: none; color: var(--muted);
  cursor: pointer; display: flex; align-items: center; justify-content: center; padding: 4px; transition: color 0.2s;
}
.admin-eye-btn:hover { color: var(--text); }

/* ════ DASHBOARD ════ */
.admin-header {
  background: rgba(7, 8, 11, 0.85); border-bottom: 1px solid var(--line);
  padding: 20px 0 0; backdrop-filter: blur(8px); margin-bottom: 30px;
}
.admin-header-content { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 16px; margin-bottom: 20px; }
.admin-header h1 { font-size: 1.5rem; font-weight: 800; color: var(--text); margin: 0 0 4px; letter-spacing: -0.02em; }
.admin-header p { margin: 0; color: var(--muted); font-size: 0.9rem; }
.admin-header-actions { display: flex; align-items: center; gap: 24px; flex-wrap: wrap; }
.admin-action-buttons { display: flex; align-items: center; gap: 12px; }
.admin-compact-stats {
  display: flex; align-items: center; gap: 16px; flex-wrap: wrap;
  background: var(--surface); border: 1px solid var(--line-2); padding: 8px 16px; border-radius: 10px;
}
.admin-stat-item { display: flex; align-items: center; gap: 8px; font-size: 0.85rem; }
.admin-stat-dot { width: 8px; height: 8px; border-radius: 50%; }
.upi-dot { background: #60a5fa; box-shadow: 0 0 8px rgba(96, 165, 250, 0.4); }
.cash-dot { background: #4ade80; box-shadow: 0 0 8px rgba(74, 222, 128, 0.4); }
.admin-stat-text { color: var(--body); }
.admin-stat-text strong { color: var(--text); margin-left: 4px; }
.admin-stat-count { color: var(--muted); font-size: 0.75rem; margin-left: 2px; }

.admin-tabs-container { display: flex; flex-wrap: wrap; gap: 12px; padding-bottom: 20px; width: 100%; }
.admin-tab {
  background: var(--surface); border: 1px solid var(--line-2); color: var(--muted);
  font-family: inherit; font-weight: 600; font-size: 0.85rem; padding: 8px 16px; cursor: pointer;
  border-radius: 8px; transition: all 0.2s ease; display: inline-flex; align-items: center; justify-content: center;
}
.admin-tab:hover { color: var(--text); border-color: var(--line); background: var(--surface-2); }
.admin-tab.active { color: #fff; background: var(--blue); border-color: var(--blue-2); box-shadow: 0 0 15px rgba(37, 99, 235, 0.3); }
.admin-tab-count {
  font-size: 0.75rem; font-weight: 700; color: var(--muted); background: var(--surface-2);
  padding: 2px 8px; border-radius: 12px; margin-left: 8px; transition: all 0.2s ease;
}
.admin-tab.active .admin-tab-count { color: var(--blue-2); background: #fff; }

.admin-search-box {
  position: relative; display: flex; align-items: center; background: var(--surface);
  border: 1px solid var(--line-2); border-radius: 14px; padding: 0 16px; margin-bottom: 32px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.3); transition: border-color 0.2s, box-shadow 0.2s;
}
.admin-search-box:focus-within { border-color: var(--blue-2); box-shadow: 0 0 0 4px rgba(59, 130, 246, 0.15); }
.admin-search-icon { color: var(--muted); margin-right: 12px; }
.admin-search-input {
  flex: 1; background: transparent; border: 0; padding: 16px 0; font-size: 1rem;
  color: var(--text); font-family: inherit; outline: none;
}
.admin-search-input::placeholder { color: #5d6579; }

.admin-loading, .admin-empty {
  text-align: center; padding: 60px 20px; color: var(--muted);
  display: flex; flex-direction: column; align-items: center; gap: 16px;
}
.admin-empty h3 { color: var(--text); margin: 0; }

/* Card */
.admin-card {
  background: var(--surface); border: 1px solid var(--line); border-radius: 18px; overflow: hidden;
  height: 100%; display: flex; flex-direction: column; box-shadow: 0 10px 30px rgba(0, 0, 0, 0.4);
  transition: transform 0.2s, box-shadow 0.2s;
}
.admin-card:hover { transform: translateY(-4px); box-shadow: 0 20px 40px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(59, 130, 246, 0.2); }
.admin-card-top { display: flex; gap: 16px; padding: 20px; }
.admin-avatar {
  width: 56px; height: 56px; flex-shrink: 0; border-radius: 14px;
  display: flex; align-items: center; justify-content: center;
  font-size: 1.4rem; font-weight: 800; color: #fff;
  background: linear-gradient(135deg, var(--blue), #38bdf8);
  box-shadow: 0 0 18px rgba(59, 130, 246, 0.3);
}
.admin-card-basic { flex: 1; min-width: 0; }
.admin-card-basic h3 {
  font-size: 1.1rem; font-weight: 700; color: var(--text); margin: 0 0 4px;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.admin-ref {
  display: inline-block; font-size: 0.75rem; font-weight: 600; color: var(--blue-2);
  background: rgba(59, 130, 246, 0.1); padding: 2px 8px; border-radius: 6px; margin-bottom: 10px;
}
.admin-info-row { display: flex; align-items: center; gap: 6px; font-size: 0.8rem; color: var(--muted); margin-bottom: 4px; }
.admin-info-row span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.admin-info-row svg { flex-shrink: 0; }
.admin-divider { height: 1px; background: var(--line); margin: 0 20px; }

.admin-course-details { padding: 16px 20px; display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.admin-detail-row { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.admin-span-2 { grid-column: span 2; }
.admin-label { font-size: 0.7rem; font-weight: 600; color: var(--muted); text-transform: uppercase; letter-spacing: 0.05em; }
.admin-value { font-size: 0.85rem; font-weight: 600; color: var(--text); }
.admin-stream-text { white-space: normal; line-height: 1.4; }

/* Payment */
.admin-payment-section { margin-top: auto; padding: 16px 20px 20px; background: var(--surface-2); border-top: 1px solid var(--line); }
.admin-payment-title { display: flex; align-items: center; gap: 6px; font-size: 0.8rem; font-weight: 600; color: var(--amber); margin-bottom: 12px; }
.admin-progress {
  margin-left: auto; font-size: 0.72rem; font-weight: 700; color: var(--muted);
  background: var(--surface); border: 1px solid var(--line-2); border-radius: 999px; padding: 2px 9px;
}
.admin-progress.full { color: var(--green); border-color: rgba(34, 197, 94, 0.4); background: rgba(34, 197, 94, 0.08); }

.admin-inst { border: 1px solid var(--line-2); border-radius: 12px; padding: 12px; background: var(--surface); margin-bottom: 10px; }
.admin-inst:last-child { margin-bottom: 0; }
.admin-inst.paid { border-color: rgba(34, 197, 94, 0.35); }
.admin-inst.locked { opacity: 0.6; border-style: dashed; }
.admin-lock-hint { color: var(--amber); font-weight: 600; }
.admin-inst-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 10px; margin-bottom: 10px; }
.admin-inst-name { font-size: 0.85rem; font-weight: 700; color: var(--text); }
.admin-inst-sub { font-size: 0.72rem; color: var(--muted); margin-top: 2px; }
.admin-paid-indicator { display: inline-flex; align-items: center; gap: 5px; color: var(--green); font-weight: 700; font-size: 0.78rem; flex-shrink: 0; }
.admin-pending-tag {
  font-size: 0.7rem; font-weight: 700; color: var(--amber); flex-shrink: 0;
  background: rgba(251, 191, 36, 0.1); border: 1px solid rgba(251, 191, 36, 0.3); border-radius: 999px; padding: 2px 9px;
}
.admin-payment-actions { display: flex; gap: 10px; }

.admin-btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 6px; border-radius: 8px;
  padding: 8px 14px; font-weight: 600; font-size: 0.85rem; font-family: inherit; cursor: pointer;
  transition: all 0.15s; border: 1px solid transparent; flex: 1;
}
.admin-btn:disabled { opacity: 0.7; cursor: not-allowed; }
.admin-btn-upi { background: rgba(37, 99, 235, 0.1); color: #60a5fa; border-color: rgba(37, 99, 235, 0.3); }
.admin-btn-upi:hover:not(:disabled) { background: var(--blue); color: #fff; }
.admin-btn-upi.active { background: var(--blue); color: #fff; border-color: var(--blue); box-shadow: 0 0 10px rgba(37, 99, 235, 0.4); }
.admin-btn-cash { background: rgba(34, 197, 94, 0.1); color: #4ade80; border-color: rgba(34, 197, 94, 0.3); }
.admin-btn-cash:hover:not(:disabled) { background: var(--green-dark); color: #fff; }
.admin-btn-cash.active { background: var(--green-dark); color: #fff; border-color: var(--green-dark); box-shadow: 0 0 10px rgba(34, 197, 94, 0.4); }
.admin-btn-outline { background: transparent; color: var(--text); border: 1px solid var(--line-2); flex: none; }
.admin-btn-outline:hover:not(:disabled) { border-color: var(--blue-2); background: rgba(59, 130, 246, 0.08); }
.admin-btn-excel { background: rgba(34, 197, 94, 0.1); color: #4ade80; border: 1px solid rgba(34, 197, 94, 0.35); flex: none; }
.admin-btn-excel:hover:not(:disabled) { background: var(--green-dark); color: #fff; border-color: var(--green-dark); }
.admin-btn-primary { background: var(--blue); color: #fff; border: 1px solid var(--blue); flex: none; }
.admin-btn-primary:hover:not(:disabled) { background: var(--blue-2); border-color: var(--blue-2); }
.admin-btn-logout { background: rgba(248, 113, 113, 0.1); color: var(--bad); border: 1px solid rgba(248, 113, 113, 0.3); flex: none; }
.admin-btn-logout:hover:not(:disabled) { background: var(--bad); color: #fff; }

.spin { animation: spin 1s linear infinite; }
@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }

@media (max-width: 767px) {
  .admin-header-actions { width: 100%; justify-content: space-between; flex-wrap: wrap; }
  .admin-compact-stats { flex: 1; justify-content: space-around; }
}
`;