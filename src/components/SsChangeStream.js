import React, { useState } from "react";
import { Container, Row, Col, Form } from "react-bootstrap";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import {
  Search,
  User,
  Hash,
  Phone,
  Mail,
  GraduationCap,
  Layers,
  CheckCircle2,
  Info,
  ArrowRight,
  AlertCircle,
  RefreshCw,
  ShieldCheck,
  Download,
} from "lucide-react";
import "bootstrap/dist/css/bootstrap.min.css";
import logo2 from "../images/logo2.png";
import satyasailogo from "../images/satyasai.jpg";
import API_BASE_URL from "./ApiConfig";

const TARGET_STREAM = "Full stack web development ( React and node )";

/* ---------- Validation helpers ---------- */

// Registration number format: U10EK24S0050
// U   = 1 uppercase letter
// 10  = 2 digits
// EK  = 2 uppercase letters
// 24  = 2 digits
// S   = 1 uppercase letter
// 0050= 4 digits
const REG_REGEX = /^[A-Z]\d{2}[A-Z]{2}\d{2}[A-Z]\d{4}$/;
const REG_MAX = 12;
const PHONE_MAX = 10;

// Detect what kind of input the user is typing
// - If it starts with a letter → treat as registration number
// - If it starts with a digit → treat as phone number
const detectMode = (raw) => {
  const v = String(raw || "").trim();
  if (!v) return "empty";
  if (/^[A-Za-z]/.test(v)) return "reg";
  if (/^\d/.test(v)) return "phone";
  return "other";
};

// Clean the input based on its mode
const cleanInput = (raw, mode) => {
  const v = String(raw || "");
  if (mode === "reg") {
    // Only letters and digits, force uppercase, max length
    return v.replace(/[^A-Za-z0-9]/g, "").toUpperCase().slice(0, REG_MAX);
  }
  if (mode === "phone") {
    // Only digits, max 10
    return v.replace(/\D/g, "").slice(0, PHONE_MAX);
  }
  // Unknown mode – allow only alphanumerics so it can transition
  return v.replace(/[^A-Za-z0-9]/g, "").slice(0, REG_MAX);
};

// Validate the final input
const validateQuery = (raw) => {
  const v = String(raw || "").trim();
  if (!v) return { ok: false, message: "Please enter your registration number or phone number." };

  const mode = detectMode(v);

  if (mode === "phone") {
    if (!/^\d{10}$/.test(v)) {
      return { ok: false, message: "Phone number must be exactly 10 digits." };
    }
    if (!/^[6-9]/.test(v)) {
      return { ok: false, message: "Phone number must start with 6, 7, 8 or 9." };
    }
    return { ok: true, mode: "phone" };
  }

  if (mode === "reg") {
    if (v.length !== REG_MAX || !REG_REGEX.test(v)) {
      return {
        ok: false,
        message: "Registration number must look like U10EK24S0050 (letter, 2 digits, 2 letters, 2 digits, letter, 4 digits).",
      };
    }
    return { ok: true, mode: "reg" };
  }

  return { ok: false, message: "Enter a valid registration number or 10-digit phone number." };
};

/* ---------- Shared constants (match your registration page) ---------- */
const DECLARATION =
  "I confirm that the details given above are correct and I wish to join the Skill Development Training Program as a student of Sri Sathya Sai Institute for Women.";

const TERMS = [
  {
    title: "Attendance and Completion",
    text: "I will attend the training sessions regularly and complete the full program.",
  },
  {
    title: "Data Consent and Privacy",
    text: "I agree that my name, registration number, phone and email can be collected and stored for registration, communication and academic records. My data will not be shared with others without my consent.",
  },
  {
    title: "Discipline",
    text: "I will follow discipline and behave professionally in all sessions.",
  },
  {
    title: "Project Submission",
    text: "I must submit my final year project before the deadline.",
  },
  {
    title: "Refund",
    text: "Once the fees are paid, they will not be refunded to the student.",
  },
];

const FEES = [
  { label: "First installment (at the start of the program)", amount: 2000 },
  { label: "Second installment (1.5 months after the program starts)", amount: 2000 },
];
const FEE_TOTAL = FEES.reduce((sum, f) => sum + f.amount, 0);
const FEE_NOTE = `Pay Rs. ${FEES[0].amount} at the start of the program and the remaining Rs. ${FEES[1].amount} after 1.5 months from the program start date, to the coordinator of the institute.`;

const levelLabel = (n) => {
  if (!n) return "Not rated yet";
  if (n <= 3) return "Beginner";
  if (n <= 7) return "Intermediate";
  return "Advanced";
};

/* ---------- Image helper (logos only) ---------- */
const toDataUrl = (src) =>
  new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      c.getContext("2d").drawImage(img, 0, 0);
      resolve({ data: c.toDataURL("image/png"), w: img.naturalWidth, h: img.naturalHeight });
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });

/* ---------- PDF (same layout as registration page) ---------- */
const generatePdf = async (rec) => {
  const [brand, college] = await Promise.all([toDataUrl(logo2), toDataUrl(satyasailogo)]);

  const C = {
    blue: [37, 99, 235],
    blueDark: [30, 64, 175],
    navy: [15, 23, 42],
    text: [30, 41, 59],
    muted: [100, 116, 139],
    border: [203, 213, 225],
    tint: [239, 246, 255],
    tintBorder: [191, 219, 254],
    card: [248, 250, 252],
    white: [255, 255, 255],
  };
  const MM = 0.3528;

  const render = (pageH) => {
    const doc = new jsPDF({ unit: "mm", format: [210, pageH] });
    const W = 210;
    const H = pageH;
    const fill = (c) => doc.setFillColor(c[0], c[1], c[2]);
    const stroke = (c) => doc.setDrawColor(c[0], c[1], c[2]);
    const ink = (c) => doc.setTextColor(c[0], c[1], c[2]);

    const placeLogo = (img, x, y, box) => {
      const k = Math.min(box / img.w, box / img.h);
      const w = img.w * k;
      const h = img.h * k;
      doc.addImage(img.data, "PNG", x + (box - w) / 2, y + (box - h) / 2, w, h);
    };

    fill(C.blue);
    doc.rect(0, 0, W, 46, "F");
    fill(C.blueDark);
    doc.rect(0, 46, W, 2, "F");

    const plate = 26;
    const plateY = 10;

    fill(C.white);
    doc.roundedRect(14, plateY, plate, plate, 3, 3, "F");
    if (brand) placeLogo(brand, 14 + 2, plateY + 2, plate - 4);
    const textX = 14 + plate + 6;
    ink(C.white);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(15);
    doc.text("AK Software Developers", textX, 21.5);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    ink([191, 219, 254]);
    doc.text("ENGINEERING TOMORROW", textX, 28.5, { charSpace: 0.8 });

    const cx = W - 14 - plate;
    fill(C.white);
    doc.roundedRect(cx, plateY, plate, plate, 3, 3, "F");
    if (college) placeLogo(college, cx + 2, plateY + 2, plate - 4);
    ink(C.white);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.text("SRI SATHYA SAI", cx - 6, 21, { align: "right" });
    doc.text("INSTITUTE FOR WOMEN", cx - 6, 27.5, { align: "right" });

    ink(C.navy);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(18);
    doc.text("Skill Development Training Program", 14, 62);
    ink(C.blue);
    doc.setFontSize(10.5);
    doc.text("Student Registration Form", 14, 69);

    let y = 84;

    const section = (title) => {
      fill(C.blue);
      doc.rect(14, y - 4.4, 1.6, 6, "F");
      ink(C.navy);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11.5);
      doc.text(title, 18.5, y);
      stroke(C.border);
      doc.setLineWidth(0.3);
      doc.line(14, y + 3, W - 14, y + 3);
      y += 10;
    };

    section("Student Details");

    autoTable(doc, {
      startY: y,
      margin: { left: 14, right: 14 },
      theme: "grid",
      body: [
        ["Reference no.", rec.refNo],
        ["Date", rec.date],
        ["Full name", String(rec.name || "").trim()],
        ["Registration no.", String(rec.regNo || "").trim()],
        ["Phone number", `+91 ${rec.phone}`],
        ["Email", String(rec.email || "").trim() || "Not provided"],
        ["Semester", `Semester ${rec.semester}`],
        ["Stream", rec.stream],
        ["Knowledge level", `${rec.level} / 10  (${levelLabel(rec.level)})`],
      ],
      styles: {
        font: "helvetica",
        fontSize: 10,
        cellPadding: { top: 3.4, bottom: 3.4, left: 4, right: 3 },
        textColor: C.navy,
        lineColor: C.border,
        lineWidth: 0.25,
        fillColor: C.white,
      },
      columnStyles: {
        0: { fontStyle: "bold", fillColor: C.tint, textColor: C.blueDark, cellWidth: 46 },
        1: { cellWidth: "auto" },
      },
    });

    const afterTable = (doc.lastAutoTable && doc.lastAutoTable.finalY) || y + 90;
    y = afterTable + 14;

    section("Declaration");
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.8);
    const dLine = 9.8 * 1.4 * MM;
    const decl = doc.splitTextToSize(DECLARATION, W - 28 - 12);
    const dH = 6.2 + (decl.length - 1) * dLine + 5;
    fill(C.tint);
    stroke(C.tintBorder);
    doc.setLineWidth(0.25);
    doc.roundedRect(14, y, W - 28, dH, 2, 2, "FD");
    fill(C.blue);
    doc.rect(14, y + 1.5, 1.4, dH - 3, "F");
    ink(C.text);
    doc.text(decl, 20, y + 6.2, { lineHeightFactor: 1.4 });
    y += dH + 12;

    section("Terms and Conditions");
    const tLine = 9 * 1.4 * MM;
    TERMS.forEach((t, i) => {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      const lines = doc.splitTextToSize(t.text, W - 28 - 20);
      const h = 12.8 + (lines.length - 1) * tLine + 4.5;

      fill(C.card);
      stroke(C.border);
      doc.setLineWidth(0.25);
      doc.roundedRect(14, y, W - 28, h, 2, 2, "FD");

      fill(C.blue);
      doc.circle(21.5, y + 6.2, 3.3, "F");
      ink(C.white);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.5);
      doc.text(String(i + 1), 21.5, y + 7.3, { align: "center" });

      ink(C.navy);
      doc.setFontSize(9.8);
      doc.text(t.title, 28, y + 7.2);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      ink(C.text);
      doc.text(lines, 28, y + 12.8, { lineHeightFactor: 1.4 });
      y += h + 3;
    });

    y += 9;
    section(`${TERMS.length + 1}. Fee Structure`);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.2);
    const note = doc.splitTextToSize(FEE_NOTE, W - 28 - 12);
    const nLine = 9.2 * 1.4 * MM;
    const nH = 6.2 + (note.length - 1) * nLine + 5;
    fill([254, 243, 199]);
    stroke([252, 211, 77]);
    doc.setLineWidth(0.25);
    doc.roundedRect(14, y, W - 28, nH, 2, 2, "FD");
    fill([245, 158, 11]);
    doc.rect(14, y + 1.5, 1.4, nH - 3, "F");
    ink([120, 53, 15]);
    doc.text(note, 20, y + 6.2, { lineHeightFactor: 1.4 });
    y += nH + 6;

    autoTable(doc, {
      startY: y,
      margin: { left: 14, right: 14 },
      theme: "grid",
      head: [["Fee", "Amount"]],
      body: [
        ...FEES.map((f) => [f.label, `Rs. ${f.amount}`]),
        ["Total fees", `Rs. ${FEE_TOTAL}`],
      ],
      styles: {
        font: "helvetica",
        fontSize: 9.8,
        cellPadding: { top: 3.2, bottom: 3.2, left: 4, right: 4 },
        textColor: C.navy,
        lineColor: C.border,
        lineWidth: 0.25,
      },
      headStyles: { fillColor: C.blue, textColor: C.white, fontStyle: "bold" },
      alternateRowStyles: { fillColor: C.card },
      columnStyles: { 1: { halign: "right", cellWidth: 42 } },
      didParseCell: (d) => {
        if (d.section === "body" && d.row.index === FEES.length) {
          d.cell.styles.fontStyle = "bold";
          d.cell.styles.fillColor = [219, 234, 254];
          d.cell.styles.textColor = C.blueDark;
        }
      },
    });

    const endY = (doc.lastAutoTable && doc.lastAutoTable.finalY) || y;

    fill(C.blueDark);
    doc.rect(0, H - 14, W, 14, "F");
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    ink([219, 234, 254]);
    doc.text(
      `AK Software Developers  |  Engineering Tomorrow  |  Generated on ${rec.date}`,
      W / 2,
      H - 5.5,
      { align: "center" }
    );

    return { doc, endY };
  };

  const measured = render(2000);
  const pageH = Math.max(297, Math.ceil(measured.endY + 12 + 14));
  const { doc } = render(pageH);

  doc.save(`Registration_${String(rec.regNo || "").replace(/[^A-Za-z0-9]/g, "")}.pdf`);
};

/* ---------- Component ---------- */
export default function SsChangeStream() {
  const [query, setQuery] = useState("");
  const [student, setStudent] = useState(null);
  const [searched, setSearched] = useState(false);
  const [consent, setConsent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);
  const [pdfRecord, setPdfRecord] = useState(null);
  const [queryError, setQueryError] = useState("");

  const alreadyTarget = student?.stream === TARGET_STREAM;

  /* ---------- Controlled input with smart cleaning ---------- */
  const handleQueryChange = (e) => {
    const raw = e.target.value;
    const nextMode = detectMode(raw);
    const cleaned = cleanInput(raw, nextMode);
    setQuery(cleaned);
    if (queryError) setQueryError("");
  };

  /* ---------- Search student ---------- */
  const handleSearch = async (e) => {
    e.preventDefault();
    const check = validateQuery(query);
    if (!check.ok) {
      setQueryError(check.message);
      toast.error(check.message);
      return;
    }

    setQueryError("");
    setLoading(true);
    setStudent(null);
    setSearched(false);
    setConsent(false);
    setDone(false);
    setPdfRecord(null);

    try {
      const res = await fetch(
        `${API_BASE_URL}/api/students/find?query=${encodeURIComponent(query.trim())}`
      );
      const json = await res.json();

      if (!res.ok || json.success === false) {
        throw new Error(json.message || "Student not found.");
      }

      setStudent(json.data);
      setSearched(true);
      toast.success("Student found!");
    } catch (err) {
      console.error(err);
      setSearched(true);
      toast.error(err.message || "Could not find student. Please check and try again.");
    } finally {
      setLoading(false);
    }
  };

  /* ---------- Submit stream change + download PDF ---------- */
  const handleChangeStream = async () => {
    if (!student) return;
    if (!consent) {
      toast.error("Please check the consent box to continue.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch(
        `${API_BASE_URL}/api/students/${student.id}/change-stream`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ stream: TARGET_STREAM, consent: true }),
        }
      );
      const json = await res.json();

      if (!res.ok || json.success === false) {
        throw new Error(json.message || "Failed to change stream.");
      }

      const updated = json.data;

      const rec = {
        ...updated,
        refNo: `AKSD-${String(updated.phone || "").slice(-4)}`,
        date: new Date().toLocaleString("en-IN", {
          dateStyle: "medium",
          timeStyle: "short",
        }),
      };

      setPdfRecord(rec);
      setStudent(updated);
      setDone(true);
      toast.success("Stream changed successfully!");

      try {
        await generatePdf(rec);
        toast.info("Updated registration PDF has been downloaded.");
      } catch (pdfErr) {
        console.error(pdfErr);
        toast.warning(
          "Stream changed, but the PDF could not be created. Use the download button."
        );
      }
    } catch (err) {
      console.error(err);
      toast.error(err.message || "Could not change stream. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  /* ---------- Re-download PDF ---------- */
  const redownload = async () => {
    if (!pdfRecord) return;
    try {
      await generatePdf(pdfRecord);
      toast.success("Registration PDF downloaded.");
    } catch (err) {
      console.error(err);
      toast.error("Could not create the PDF.");
    }
  };

  const resetAll = () => {
    setQuery("");
    setQueryError("");
    setStudent(null);
    setSearched(false);
    setConsent(false);
    setDone(false);
    setPdfRecord(null);
  };

  return (
    <div className="ssc-page" data-bs-theme="dark">
      <style>{css}</style>
      <ToastContainer position="top-center" autoClose={3500} theme="dark" />

      {/* Animated background */}
      <div className="ssc-bg" aria-hidden="true">
        <span className="ssc-orb ssc-orb-1" />
        <span className="ssc-orb ssc-orb-2" />
        <span className="ssc-orb ssc-orb-3" />
        <span className="ssc-grid" />
      </div>

      {/* Loading overlay */}
      {loading && (
        <div className="ssc-loader" role="status" aria-live="polite">
          <div className="ssc-loader-box">
            <div className="ssc-spinner" />
            <div className="ssc-loader-text">Searching for your details…</div>
            <div className="ssc-loader-sub">Please wait a moment</div>
          </div>
        </div>
      )}

      {/* Hero */}
      <section className="ssc-hero">
        <Container>
          <div className="ssc-badge">
            <RefreshCw size={14} />
            <span>Stream Change Request</span>
          </div>
          <h1>
            Change your stream to <span>React &amp; Node</span>
          </h1>
          <p>
            Eligible students from other streams can switch to{" "}
            <strong>Full stack web development (React and Node)</strong>. Verify your
            identity, review the details, and confirm the change.
          </p>
        </Container>
      </section>

      <Container className="ssc-main">
        <Row className="justify-content-center">
          <Col xs={12} lg={9} xl={8}>
            <div className="ssc-card">
              {/* ---------- SUCCESS STATE ---------- */}
              {done ? (
                <div className="ssc-success">
                  <div className="ssc-success-icon">
                    <CheckCircle2 size={56} />
                  </div>
                  <h2>Stream changed successfully</h2>
                  <p>
                    Congratulations, <strong>{student?.name}</strong>! You are now enrolled
                    in <strong>{TARGET_STREAM}</strong>. Your previous stream was{" "}
                    <strong>{student?.previousStream}</strong>. Your updated registration PDF
                    has been downloaded.
                  </p>
                  <div className="ssc-success-actions">
                    <button
                      type="button"
                      className="ssc-btn ssc-btn-primary"
                      onClick={redownload}
                    >
                      <Download size={18} /> Download PDF again
                    </button>
                    <button
                      type="button"
                      className="ssc-btn ssc-btn-outline"
                      onClick={resetAll}
                    >
                      <RefreshCw size={18} /> Change another student
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {/* ---------- STEP 1: SEARCH ---------- */}
                  <div className="ssc-step">
                    <div className="ssc-step-head">
                      <span className="ssc-step-num">1</span>
                      <div>
                        <h2 className="ssc-step-title">Find your registration</h2>
                        <p className="ssc-step-sub">
                          Enter your registration number or phone number.
                        </p>
                      </div>
                    </div>

                    <Form onSubmit={handleSearch} className="ssc-search-form" noValidate>
                      <div className={`ssc-search ${queryError ? "is-bad" : ""}`}>
                        <Search size={18} className="ssc-search-icon" />
                        <Form.Control
                          type="text"
                          placeholder="Registration number or your 10 digit number"
                          value={query}
                          onChange={handleQueryChange}
                          disabled={loading}
                          maxLength={REG_MAX}
                          autoComplete="off"
                          aria-invalid={!!queryError}
                        />
                      </div>
                      <button
                        type="submit"
                        className="ssc-btn ssc-btn-primary"
                        disabled={loading}
                      >
                        <Search size={16} />
                        {loading ? "Searching…" : "Find"}
                      </button>
                    </Form>

                    {/* Validation error */}
                    {queryError && (
                      <div className="ssc-notfound">
                        <AlertCircle size={18} />
                        <span>{queryError}</span>
                      </div>
                    )}

                    {searched && !student && !queryError && (
                      <div className="ssc-notfound">
                        <AlertCircle size={18} />
                        <span>
                          No student found. Please check your registration number or phone
                          number and try again.
                        </span>
                      </div>
                    )}
                  </div>

                  {/* ---------- STEP 2: DETAILS ---------- */}
                  {student && (
                    <div className="ssc-step ssc-fade-in">
                      <div className="ssc-step-head">
                        <span className="ssc-step-num">2</span>
                        <div>
                          <h2 className="ssc-step-title">Review your details</h2>
                          <p className="ssc-step-sub">
                            Make sure the details below belong to you.
                          </p>
                        </div>
                      </div>

                      <div className="ssc-details">
                        <DetailRow icon={<User size={16} />} label="Full name" value={student.name} />
                        <DetailRow icon={<Hash size={16} />} label="Registration no." value={student.regNo} />
                        <DetailRow icon={<Phone size={16} />} label="Phone number" value={`+91 ${student.phone}`} />
                        <DetailRow
                          icon={<Mail size={16} />}
                          label="Email"
                          value={student.email && student.email !== "Not provided" ? student.email : "Not provided"}
                          muted={!student.email || student.email === "Not provided"}
                        />
                        <DetailRow
                          icon={<GraduationCap size={16} />}
                          label="Semester"
                          value={student.semester ? `Semester ${student.semester}` : "Not set"}
                        />
                      </div>

                      {/* Current -> New stream */}
                      <div className="ssc-stream-change">
                        <div className="ssc-stream-box current">
                          <span className="ssc-stream-label">Current stream</span>
                          <span className="ssc-stream-value">{student.stream || "Not selected"}</span>
                        </div>
                        <div className="ssc-stream-arrow">
                          <ArrowRight size={22} />
                        </div>
                        <div className="ssc-stream-box target">
                          <span className="ssc-stream-label">New stream</span>
                          <span className="ssc-stream-value">
                            <Layers size={15} /> {TARGET_STREAM}
                          </span>
                        </div>
                      </div>

                      {alreadyTarget ? (
                        <div className="ssc-already">
                          <CheckCircle2 size={18} />
                          <span>
                            You are already enrolled in the React and Node stream. No change
                            is needed.
                          </span>
                        </div>
                      ) : (
                        <>
                          {/* ---------- STEP 3: CONSENT ---------- */}
                          <div className="ssc-step-head ssc-step3-head">
                            <span className="ssc-step-num">3</span>
                            <div>
                              <h2 className="ssc-step-title">Confirm the change</h2>
                              <p className="ssc-step-sub">
                                Read the consent note and check the box to proceed.
                              </p>
                            </div>
                          </div>

                          <div className="ssc-consent-note">
                            <Info size={18} />
                            <p>
                              By checking the box below, I confirm that I want to change my
                              training stream to{" "}
                              <strong>"{TARGET_STREAM}"</strong>. I understand that this
                              change will update my registration record, and my previous
                              stream will be replaced.
                            </p>
                          </div>

                          <label className={`ssc-checkbox ${consent ? "checked" : ""}`}>
                            <input
                              type="checkbox"
                              checked={consent}
                              onChange={(e) => setConsent(e.target.checked)}
                            />
                            <span className="ssc-check-box">
                              {consent && <CheckCircle2 size={16} />}
                            </span>
                            <span className="ssc-check-text">
                              I am confirmed that I am changing my training stream to{" "}
                              <strong>"{TARGET_STREAM}"</strong>.
                            </span>
                          </label>

                          <div className="ssc-actions">
                            <button
                              type="button"
                              className="ssc-btn ssc-btn-outline"
                              onClick={resetAll}
                              disabled={saving}
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              className="ssc-btn ssc-btn-primary ssc-btn-shine"
                              onClick={handleChangeStream}
                              disabled={!consent || saving}
                            >
                              {saving ? (
                                <>
                                  <span className="ssc-btn-spinner" /> Changing…
                                </>
                              ) : (
                                <>
                                  <ShieldCheck size={18} /> Submit &amp; change stream
                                </>
                              )}
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>

            <p className="ssc-footer">
              © {new Date().getFullYear()} AK Software Developers · Sri Sathya Sai Institute
              for Women
            </p>
          </Col>
        </Row>
      </Container>
    </div>
  );
}

/* ---------- Detail Row helper ---------- */
function DetailRow({ icon, label, value, muted }) {
  return (
    <div className="ssc-detail-row">
      <span className="ssc-detail-icon">{icon}</span>
      <span className="ssc-detail-label">{label}</span>
      <span className={`ssc-detail-value ${muted ? "muted" : ""}`}>{value}</span>
    </div>
  );
}

/* ---------------- Internal CSS ---------------- */
const css = `
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap');

.ssc-page {
  --bg: #07080b;
  --surface: #0d0f14;
  --surface-2: #11141b;
  --field: #090b10;
  --line: #1c212c;
  --line-2: #2a3140;
  --text: #ffffff;
  --body: #b4bac7;
  --muted: #8a93a6;
  --blue: #2563eb;
  --blue-2: #3b82f6;
  --blue-glow: rgba(59, 130, 246, 0.35);
  --amber: #fbbf24;
  --green: #22c55e;
  --bad: #f87171;
  position: relative;
  overflow-x: hidden;
  min-height: 100vh;
  color: var(--body);
  font-family: 'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif;
  background-color: var(--bg);
  background-image: radial-gradient(60% 40% at 50% 0%, rgba(37, 99, 235, 0.20), transparent 70%);
  padding-bottom: 40px;
}

/* Background */
.ssc-bg { position: fixed; inset: 0; z-index: 0; pointer-events: none; overflow: hidden; }
.ssc-orb { position: absolute; border-radius: 50%; filter: blur(70px); opacity: 0.55; will-change: transform; }
.ssc-orb-1 { width: 460px; height: 460px; top: -140px; left: -120px; background: radial-gradient(circle, rgba(37, 99, 235, 0.55), transparent 70%); animation: ssc-float-1 22s ease-in-out infinite; }
.ssc-orb-2 { width: 520px; height: 520px; bottom: -180px; right: -140px; background: radial-gradient(circle, rgba(56, 189, 248, 0.32), transparent 70%); animation: ssc-float-2 28s ease-in-out infinite; }
.ssc-orb-3 { width: 340px; height: 340px; top: 42%; left: 58%; background: radial-gradient(circle, rgba(99, 102, 241, 0.30), transparent 70%); animation: ssc-float-3 26s ease-in-out infinite; }
.ssc-grid { position: absolute; inset: -60px; background-image: linear-gradient(rgba(59, 130, 246, 0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(59, 130, 246, 0.05) 1px, transparent 1px); background-size: 56px 56px; -webkit-mask-image: radial-gradient(70% 60% at 50% 30%, #000 30%, transparent 100%); mask-image: radial-gradient(70% 60% at 50% 30%, #000 30%, transparent 100%); animation: ssc-grid-drift 40s linear infinite; }
@keyframes ssc-float-1 { 0%,100% { transform: translate(0,0) scale(1); } 50% { transform: translate(90px,70px) scale(1.12); } }
@keyframes ssc-float-2 { 0%,100% { transform: translate(0,0) scale(1); } 50% { transform: translate(-100px,-60px) scale(1.1); } }
@keyframes ssc-float-3 { 0%,100% { transform: translate(0,0) scale(1); } 50% { transform: translate(-70px,60px) scale(0.9); } }
@keyframes ssc-grid-drift { from { transform: translate(0,0); } to { transform: translate(56px,56px); } }

.ssc-hero, .ssc-main { position: relative; z-index: 1; }

/* Hero */
.ssc-hero { text-align: center; padding: 48px 0 56px; }
.ssc-badge {
  display: inline-flex; align-items: center; gap: 8px;
  background: rgba(37, 99, 235, 0.12); border: 1px solid rgba(59, 130, 246, 0.35);
  color: #c8d8fb; font-size: 0.78rem; font-weight: 600; letter-spacing: 0.04em;
  padding: 7px 16px; border-radius: 999px; margin-bottom: 18px; text-transform: uppercase;
  animation: ssc-fade-up 0.6s ease-out both;
}
.ssc-hero h1 {
  font-size: clamp(1.7rem, 4.5vw, 3rem); font-weight: 800; color: var(--text);
  margin: 0 0 14px; letter-spacing: -0.03em; line-height: 1.15;
  animation: ssc-fade-up 0.7s 0.05s ease-out both;
}
.ssc-hero h1 span {
  background: linear-gradient(90deg, #3b82f6, #60a5fa, #38bdf8, #3b82f6);
  background-size: 250% 100%;
  -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent;
  animation: ssc-text-flow 8s ease-in-out infinite;
}
@keyframes ssc-text-flow { 0%,100% { background-position: 0% 50%; } 50% { background-position: 100% 50%; } }
.ssc-hero p {
  margin: 0 auto; max-width: 600px; color: var(--body); font-size: 1rem; line-height: 1.65;
  animation: ssc-fade-up 0.7s 0.15s ease-out both;
}

/* Card */
.ssc-main { margin-top: -16px; }
.ssc-card {
  background: rgba(13, 15, 20, 0.92); border: 1px solid var(--line);
  border-radius: 22px; padding: 34px;
  box-shadow: 0 30px 70px rgba(0,0,0,0.55), 0 0 0 1px rgba(59,130,246,0.04);
  backdrop-filter: blur(6px);
  animation: ssc-fade-up 0.8s 0.2s ease-out both;
}

/* Steps */
.ssc-step + .ssc-step { margin-top: 30px; padding-top: 28px; border-top: 1px solid var(--line); }
.ssc-step-head { display: flex; align-items: flex-start; gap: 14px; margin-bottom: 18px; }
.ssc-step3-head { margin-top: 26px; }
.ssc-step-num {
  flex-shrink: 0; width: 34px; height: 34px; border-radius: 10px;
  background: var(--blue); color: #fff; font-weight: 700; font-size: 0.95rem;
  display: inline-flex; align-items: center; justify-content: center;
  box-shadow: 0 0 20px var(--blue-glow);
}
.ssc-step-title { margin: 0; font-size: 1.15rem; font-weight: 700; color: var(--text); }
.ssc-step-sub { margin: 3px 0 0; font-size: 0.85rem; color: var(--muted); }

/* Search */
.ssc-search-form { display: flex; gap: 10px; }
.ssc-search {
  position: relative; flex: 1; display: flex; align-items: center;
  background: var(--field); border: 1px solid var(--line-2); border-radius: 12px;
  transition: border-color 0.15s, box-shadow 0.15s;
}
.ssc-search:focus-within { border-color: var(--blue-2); box-shadow: 0 0 0 4px rgba(59,130,246,0.16); }
.ssc-search.is-bad { border-color: var(--bad); box-shadow: 0 0 0 3px rgba(248,113,113,0.12); }
.ssc-search-icon { position: absolute; left: 16px; color: var(--muted); pointer-events: none; }
.ssc-search .form-control {
  width: 100%; border: 0; background: transparent; box-shadow: none !important;
  padding: 14px 16px 14px 48px; font-size: 0.95rem; color: var(--text); font-family: inherit;
  letter-spacing: 0.03em;
}
.ssc-search .form-control::placeholder { color: #5d6579; letter-spacing: normal; }

.ssc-notfound {
  display: flex; gap: 10px; align-items: flex-start; margin-top: 14px; padding: 12px 14px;
  background: rgba(248, 113, 113, 0.08); border: 1px solid rgba(248, 113, 113, 0.35);
  border-radius: 10px; color: #fecaca; font-size: 0.86rem; line-height: 1.55;
}
.ssc-notfound svg { flex-shrink: 0; margin-top: 2px; color: var(--bad); }

/* Details */
.ssc-details {
  border: 1px solid var(--line-2); border-radius: 14px; overflow: hidden;
  background: linear-gradient(180deg, var(--surface-2), var(--surface));
}
.ssc-detail-row {
  display: flex; align-items: center; gap: 10px; padding: 12px 16px;
  border-bottom: 1px solid var(--line); font-size: 0.88rem;
}
.ssc-detail-row:last-child { border-bottom: 0; }
.ssc-detail-icon { color: var(--blue-2); flex-shrink: 0; display: inline-flex; }
.ssc-detail-label { color: var(--muted); min-width: 120px; font-weight: 500; }
.ssc-detail-value { color: var(--text); font-weight: 600; text-align: right; margin-left: auto; word-break: break-word; }
.ssc-detail-value.muted { color: var(--muted); font-style: italic; font-weight: 500; }

/* Stream change visual */
.ssc-stream-change {
  display: flex; align-items: stretch; gap: 12px; margin: 18px 0;
}
.ssc-stream-box {
  flex: 1; padding: 14px 16px; border-radius: 12px;
  border: 1px solid var(--line-2); background: var(--field);
  display: flex; flex-direction: column; gap: 6px; min-width: 0;
}
.ssc-stream-box.current { border-color: rgba(248,113,113,0.35); background: rgba(248,113,113,0.05); }
.ssc-stream-box.target { border-color: rgba(34,197,94,0.4); background: rgba(34,197,94,0.06); }
.ssc-stream-label { font-size: 0.72rem; font-weight: 600; color: var(--muted); text-transform: uppercase; letter-spacing: 0.04em; }
.ssc-stream-value { color: var(--text); font-weight: 600; font-size: 0.88rem; line-height: 1.4; display: flex; align-items: center; gap: 6px; word-break: break-word; }
.ssc-stream-box.target .ssc-stream-value { color: #86efac; }
.ssc-stream-arrow {
  display: flex; align-items: center; justify-content: center; flex-shrink: 0;
  color: var(--blue-2); animation: ssc-pulse-arrow 2s ease-in-out infinite;
}
@keyframes ssc-pulse-arrow { 0%,100% { transform: translateX(0); opacity: 0.7; } 50% { transform: translateX(4px); opacity: 1; } }

.ssc-already {
  display: flex; gap: 10px; align-items: flex-start; padding: 12px 14px;
  background: rgba(34,197,94,0.08); border: 1px solid rgba(34,197,94,0.35);
  border-radius: 10px; color: #86efac; font-size: 0.86rem; line-height: 1.55; margin-top: 16px;
}
.ssc-already svg { flex-shrink: 0; margin-top: 2px; color: var(--green); }

/* Consent */
.ssc-consent-note {
  display: flex; gap: 12px; align-items: flex-start; padding: 14px 16px; margin-bottom: 16px;
  background: rgba(37,99,235,0.1); border: 1px solid rgba(59,130,246,0.3);
  border-radius: 12px; color: #c8d8fb; font-size: 0.86rem; line-height: 1.6;
}
.ssc-consent-note svg { flex-shrink: 0; margin-top: 2px; color: var(--blue-2); }
.ssc-consent-note p { margin: 0; }
.ssc-consent-note strong { color: var(--text); }

.ssc-checkbox {
  display: flex; align-items: flex-start; gap: 12px; padding: 14px 16px;
  border: 1px solid var(--line-2); border-radius: 12px; cursor: pointer;
  background: var(--field); transition: border-color 0.15s, background 0.15s;
  user-select: none;
}
.ssc-checkbox:hover { border-color: var(--blue-2); }
.ssc-checkbox.checked { border-color: var(--green); background: rgba(34,197,94,0.06); }
.ssc-checkbox input { position: absolute; opacity: 0; width: 0; height: 0; pointer-events: none; }
.ssc-check-box {
  flex-shrink: 0; width: 22px; height: 22px; border-radius: 6px;
  border: 2px solid var(--line-2); background: var(--surface-2);
  display: inline-flex; align-items: center; justify-content: center;
  color: #fff; transition: background 0.15s, border-color 0.15s; margin-top: 1px;
}
.ssc-checkbox.checked .ssc-check-box { background: var(--green); border-color: var(--green); }
.ssc-check-text { font-size: 0.88rem; color: var(--body); line-height: 1.55; }
.ssc-check-text strong { color: var(--text); }

/* Buttons */
.ssc-actions {
  display: flex; justify-content: flex-end; gap: 12px; margin-top: 24px;
  padding-top: 20px; border-top: 1px solid var(--line);
}
.ssc-btn {
  position: relative; overflow: hidden;
  display: inline-flex; align-items: center; justify-content: center; gap: 8px;
  border-radius: 12px; padding: 13px 26px; font-weight: 600; font-size: 0.92rem;
  font-family: inherit; cursor: pointer;
  transition: background 0.15s, box-shadow 0.15s, transform 0.1s, border-color 0.15s;
}
.ssc-btn-primary { background: var(--blue); color: #fff; border: 1px solid var(--blue); }
.ssc-btn-primary:hover:not(:disabled) { background: var(--blue-2); border-color: var(--blue-2); box-shadow: 0 10px 28px var(--blue-glow); transform: translateY(-1px); }
.ssc-btn-primary:active:not(:disabled) { transform: translateY(1px); }
.ssc-btn-primary:disabled { opacity: 0.55; cursor: not-allowed; }
.ssc-btn-outline { background: transparent; color: var(--text); border: 1px solid var(--line-2); }
.ssc-btn-outline:hover:not(:disabled) { border-color: var(--blue-2); background: rgba(59,130,246,0.08); }
.ssc-btn-outline:disabled { opacity: 0.55; cursor: not-allowed; }

.ssc-btn-shine::after {
  content: ""; position: absolute; top: 0; bottom: 0; left: -60%; width: 40%;
  background: linear-gradient(100deg, transparent, rgba(255,255,255,0.22), transparent);
  transform: skewX(-20deg); animation: ssc-shine 4.5s ease-in-out infinite; pointer-events: none;
}
.ssc-btn-shine:disabled::after { animation: none; opacity: 0; }
@keyframes ssc-shine { 0%,60% { left: -60%; } 100% { left: 130%; } }

.ssc-btn-spinner {
  width: 16px; height: 16px; border-radius: 50%;
  border: 2px solid rgba(255,255,255,0.35); border-top-color: #fff;
  animation: ssc-spin 0.7s linear infinite;
}
@keyframes ssc-spin { to { transform: rotate(360deg); } }

/* Loading overlay */
.ssc-loader {
  position: fixed; inset: 0; z-index: 2250;
  background: rgba(3,4,6,0.6); backdrop-filter: blur(4px);
  display: flex; align-items: center; justify-content: center; padding: 16px;
  animation: ssc-fade-in 0.2s ease-out both;
}
@keyframes ssc-fade-in { from { opacity: 0; } to { opacity: 1; } }
.ssc-loader-box {
  display: flex; flex-direction: column; align-items: center; gap: 8px;
  padding: 28px 38px; background: var(--surface); border: 1px solid var(--line-2);
  border-radius: 18px; box-shadow: 0 24px 60px rgba(0,0,0,0.6), 0 0 40px rgba(59,130,246,0.12);
  animation: ssc-fade-up 0.3s ease-out both;
}
.ssc-spinner {
  width: 46px; height: 46px; border-radius: 50%;
  border: 3px solid rgba(59,130,246,0.18); border-top-color: var(--blue-2); border-right-color: #38bdf8;
  animation: ssc-spin 0.9s linear infinite; margin-bottom: 6px;
}
.ssc-loader-text { color: var(--text); font-weight: 600; font-size: 0.98rem; }
.ssc-loader-sub { color: var(--muted); font-size: 0.8rem; }

/* Success */
.ssc-success { text-align: center; padding: 24px 8px; }
.ssc-success-icon {
  display: inline-block; color: var(--green);
  animation: ssc-success-pop 0.6s cubic-bezier(0.2,1.2,0.4,1) both;
  filter: drop-shadow(0 0 18px rgba(34,197,94,0.45));
}
@keyframes ssc-success-pop { from { opacity: 0; transform: scale(0.4) rotate(-20deg); } to { opacity: 1; transform: scale(1) rotate(0); } }
.ssc-success h2 { color: var(--text); font-weight: 700; margin: 16px 0 8px; }
.ssc-success p { color: var(--body); max-width: 480px; margin: 0 auto 26px; line-height: 1.65; }
.ssc-success strong { color: var(--text); }
.ssc-success-actions { display: flex; flex-wrap: wrap; gap: 12px; justify-content: center; }

.ssc-footer { text-align: center; color: var(--muted); font-size: 0.82rem; margin: 22px 0 0; }

/* Animations */
@keyframes ssc-fade-up { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: translateY(0); } }
.ssc-fade-in { animation: ssc-fade-up 0.5s ease-out both; }

/* Responsive */
@media (max-width: 767.98px) {
  .ssc-hero { padding: 32px 0 40px; }
  .ssc-card { padding: 22px 16px; border-radius: 18px; }
  .ssc-orb { filter: blur(54px); }
  .ssc-step-title { font-size: 1.05rem; }
  .ssc-detail-label { min-width: 90px; font-size: 0.82rem; }
}
@media (max-width: 575.98px) {
  .ssc-search-form { flex-direction: column; }
  .ssc-search-form .ssc-btn { width: 100%; }
  .ssc-stream-change { flex-direction: column; gap: 10px; }
  .ssc-stream-arrow { transform: rotate(90deg); padding: 4px 0; }
  .ssc-actions { flex-direction: column-reverse; }
  .ssc-actions .ssc-btn { width: 100%; }
  .ssc-detail-row { flex-wrap: wrap; gap: 6px; }
  .ssc-detail-label { min-width: auto; }
  .ssc-detail-value { width: 100%; text-align: left; margin-left: 26px; }
}

@media (prefers-reduced-motion: reduce) {
  .ssc-page *, .ssc-page *::before, .ssc-page *::after { animation: none !important; transition: none !important; }
  .ssc-spinner, .ssc-btn-spinner { animation: ssc-spin 1.6s linear infinite !important; }
}
`;