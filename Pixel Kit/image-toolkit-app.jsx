import { useState, useRef, useCallback, useEffect } from "react";

// Load jsPDF dynamically
if (!window.jspdf) {
  const s = document.createElement("script");
  s.src = "https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js";
  document.head.appendChild(s);
}

// ─── CONSTANTS ─────────────────────────────────────────────────────────────────
const TOOLS = [
  { id: "home",     icon: "⊞",  label: "Home",          short: "Home" },
  { id: "img2pdf",  icon: "📄",  label: "Image → PDF",   short: "PDF" },
  { id: "enhance",  icon: "✦",   label: "Enhancer",      short: "Enhance" },
  { id: "ocr",      icon: "⌨",   label: "Image → Text",  short: "OCR" },
  { id: "ai",       icon: "◈",   label: "AI Analyze",    short: "AI" },
  { id: "compress", icon: "⬡",   label: "Compressor",    short: "Compress" },
  { id: "convert",  icon: "⇄",   label: "Convert",       short: "Convert" },
];

const ACCENT = "#00d4aa";
const ACCENT2 = "#0ea5e9";

// ─── UTILS ─────────────────────────────────────────────────────────────────────
function fileToBase64(file) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result);
    r.onerror = rej;
    r.readAsDataURL(file);
  });
}

function base64Data(dataUrl) {
  return dataUrl.split(",")[1];
}

function mediaMime(dataUrl) {
  return dataUrl.split(";")[0].split(":")[1];
}

async function callClaude(userContent) {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "claude-sonnet-4-20250514",
      max_tokens: 1500,
      messages: [{ role: "user", content: userContent }],
    }),
  });
  const data = await res.json();
  return data.content?.map((b) => b.text || "").join("") || "";
}

// ─── REUSABLE UI ────────────────────────────────────────────────────────────────
function DropZone({ onFile, accept = "image/*", multiple = false, label = "Drop image here or tap to upload" }) {
  const ref = useRef();
  const [drag, setDrag] = useState(false);

  const handle = (files) => {
    if (!files?.length) return;
    if (multiple) onFile(Array.from(files));
    else onFile(files[0]);
  };

  return (
    <div
      onClick={() => ref.current.click()}
      onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => { e.preventDefault(); setDrag(false); handle(e.dataTransfer.files); }}
      style={{
        border: `2px dashed ${drag ? ACCENT : "rgba(255,255,255,0.12)"}`,
        borderRadius: 16,
        padding: "36px 24px",
        textAlign: "center",
        cursor: "pointer",
        background: drag ? `${ACCENT}08` : "rgba(255,255,255,0.02)",
        transition: "all 0.2s",
      }}
    >
      <div style={{ fontSize: 36, marginBottom: 10 }}>🖼️</div>
      <p style={{ color: "#94a3b8", margin: 0, fontSize: 14, fontFamily: "'Outfit', sans-serif" }}>{label}</p>
      <p style={{ color: "#475569", margin: "4px 0 0", fontSize: 12 }}>PNG, JPG, WEBP, GIF supported</p>
      <input ref={ref} type="file" accept={accept} multiple={multiple} style={{ display: "none" }} onChange={(e) => handle(e.target.files)} />
    </div>
  );
}

function Btn({ children, onClick, disabled, variant = "primary", style: s = {} }) {
  const base = {
    padding: "10px 22px", borderRadius: 10, border: "none", cursor: disabled ? "not-allowed" : "pointer",
    fontFamily: "'Outfit', sans-serif", fontWeight: 600, fontSize: 14, transition: "all 0.2s",
    opacity: disabled ? 0.4 : 1, ...s,
  };
  const variants = {
    primary: { background: `linear-gradient(135deg, ${ACCENT}, ${ACCENT2})`, color: "#000" },
    ghost: { background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", color: "#94a3b8" },
    danger: { background: "rgba(239,68,68,0.15)", border: "1px solid rgba(239,68,68,0.3)", color: "#fca5a5" },
  };
  return <button style={{ ...base, ...variants[variant] }} onClick={onClick} disabled={disabled}>{children}</button>;
}

function Chip({ children, active, color = ACCENT, onClick }) {
  return (
    <button onClick={onClick} style={{
      padding: "5px 14px", borderRadius: 20, border: `1px solid ${active ? color : "rgba(255,255,255,0.1)"}`,
      background: active ? color + "20" : "transparent", color: active ? color : "#64748b",
      fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: "'Outfit', sans-serif", transition: "all 0.2s",
    }}>{children}</button>
  );
}

function Section({ title, children }) {
  return (
    <div style={{ marginBottom: 28 }}>
      <div style={{ color: "#475569", fontSize: 11, fontWeight: 700, letterSpacing: 2, textTransform: "uppercase", fontFamily: "monospace", marginBottom: 12 }}>{title}</div>
      {children}
    </div>
  );
}

function Card({ children, accent, style: s = {} }) {
  return (
    <div style={{
      background: "rgba(255,255,255,0.03)", border: `1px solid ${accent ? accent + "40" : "rgba(255,255,255,0.08)"}`,
      borderRadius: 14, padding: 20, boxShadow: accent ? `0 0 20px ${accent}15` : "none", ...s,
    }}>{children}</div>
  );
}

function Spinner({ color = ACCENT }) {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, padding: "24px 0" }}>
      <div style={{ width: 20, height: 20, borderRadius: "50%", border: `2px solid ${color}33`, borderTop: `2px solid ${color}`, animation: "spin 0.7s linear infinite" }} />
      <span style={{ color: "#64748b", fontSize: 14, fontFamily: "'Outfit', sans-serif" }}>Processing…</span>
    </div>
  );
}

function ImagePreview({ src, label, onRemove }) {
  return (
    <div style={{ position: "relative", display: "inline-block" }}>
      <img src={src} alt={label} style={{ width: 90, height: 90, objectFit: "cover", borderRadius: 10, border: "1px solid rgba(255,255,255,0.1)" }} />
      {label && <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, background: "rgba(0,0,0,0.7)", color: "#fff", fontSize: 9, padding: "3px 5px", borderRadius: "0 0 10px 10px", textAlign: "center", fontFamily: "monospace", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{label}</div>}
      {onRemove && <button onClick={onRemove} style={{ position: "absolute", top: -6, right: -6, width: 20, height: 20, borderRadius: "50%", background: "#ef4444", border: "none", color: "#fff", fontSize: 12, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>×</button>}
    </div>
  );
}

// ─── HOME SCREEN ────────────────────────────────────────────────────────────────
function HomeScreen({ setTool }) {
  const features = [
    { id: "img2pdf",  icon: "📄", title: "Image → PDF",     desc: "Merge multiple images into a single PDF",      color: "#f97316" },
    { id: "enhance",  icon: "✦",  title: "AI Enhancer",     desc: "Boost brightness, contrast & sharpness",       color: "#a78bfa" },
    { id: "ocr",      icon: "⌨",  title: "Image → Text",    desc: "Extract text from any image using AI",         color: ACCENT },
    { id: "ai",       icon: "◈",  title: "AI Analyzer",     desc: "Describe, analyze & get improvement tips",     color: "#60a5fa" },
    { id: "compress", icon: "⬡",  title: "Compressor",      desc: "Reduce image size without quality loss",       color: "#34d399" },
    { id: "convert",  icon: "⇄",  title: "Format Convert",  desc: "Convert between PNG, JPG, WEBP formats",       color: "#f472b6" },
  ];

  return (
    <div style={{ animation: "fadeIn 0.5s ease" }}>
      {/* Hero */}
      <div style={{ padding: "8px 0 32px" }}>
        <div style={{ display: "inline-flex", alignItems: "center", gap: 8, background: `${ACCENT}15`, border: `1px solid ${ACCENT}30`, borderRadius: 20, padding: "5px 14px", marginBottom: 18 }}>
          <div style={{ width: 6, height: 6, borderRadius: "50%", background: ACCENT, animation: "pulse 2s infinite" }} />
          <span style={{ color: ACCENT, fontSize: 12, fontWeight: 600, fontFamily: "monospace" }}>AI-Powered Image Toolkit</span>
        </div>
        <h1 style={{ margin: "0 0 10px", fontFamily: "'Bricolage Grotesque', sans-serif", fontSize: "clamp(1.8rem, 4vw, 2.8rem)", color: "#f8fafc", fontWeight: 800, lineHeight: 1.15, letterSpacing: -1 }}>
          Every Image Tool<br />
          <span style={{ background: `linear-gradient(90deg, ${ACCENT}, ${ACCENT2})`, WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>You'll Ever Need</span>
        </h1>
        <p style={{ color: "#64748b", margin: 0, fontSize: 15, fontFamily: "'Outfit', sans-serif", lineHeight: 1.6, maxWidth: 420 }}>
          Convert, enhance, extract, analyze — all in one app, powered by Claude AI.
        </p>
      </div>

      {/* Feature grid */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: 12 }}>
        {features.map((f, i) => (
          <div
            key={f.id}
            onClick={() => setTool(f.id)}
            style={{
              background: "rgba(255,255,255,0.03)", border: `1px solid rgba(255,255,255,0.08)`,
              borderRadius: 16, padding: "20px", cursor: "pointer",
              transition: "all 0.25s", animation: `fadeIn 0.4s ease ${i * 0.07}s both`,
            }}
            onMouseEnter={(e) => { e.currentTarget.style.border = `1px solid ${f.color}50`; e.currentTarget.style.background = `${f.color}08`; e.currentTarget.style.transform = "translateY(-3px)"; }}
            onMouseLeave={(e) => { e.currentTarget.style.border = "1px solid rgba(255,255,255,0.08)"; e.currentTarget.style.background = "rgba(255,255,255,0.03)"; e.currentTarget.style.transform = "none"; }}
          >
            <div style={{ width: 44, height: 44, borderRadius: 12, background: f.color + "20", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22, marginBottom: 14 }}>{f.icon}</div>
            <div style={{ fontWeight: 700, fontSize: 15, color: "#e2e8f0", fontFamily: "'Bricolage Grotesque', sans-serif", marginBottom: 5 }}>{f.title}</div>
            <div style={{ color: "#475569", fontSize: 13, fontFamily: "'Outfit', sans-serif", lineHeight: 1.5 }}>{f.desc}</div>
            <div style={{ marginTop: 14, display: "flex", alignItems: "center", gap: 5, color: f.color, fontSize: 12, fontWeight: 600, fontFamily: "monospace" }}>
              Open tool <span>→</span>
            </div>
          </div>
        ))}
      </div>

      {/* Stats */}
      <div style={{ display: "flex", gap: 12, marginTop: 28, flexWrap: "wrap" }}>
        {[["6+", "Tools"], ["∞", "AI Powered"], ["Free", "Always"]].map(([val, lbl]) => (
          <div key={lbl} style={{ flex: "1 1 100px", background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)", borderRadius: 12, padding: "14px 16px", textAlign: "center" }}>
            <div style={{ color: ACCENT, fontFamily: "'Bricolage Grotesque', sans-serif", fontWeight: 800, fontSize: 22 }}>{val}</div>
            <div style={{ color: "#475569", fontSize: 12, marginTop: 2 }}>{lbl}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── TOOL: IMAGE → PDF ──────────────────────────────────────────────────────────
function ImgToPdf() {
  const [images, setImages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  const handleFiles = async (files) => {
    const arr = Array.isArray(files) ? files : [files];
    const loaded = await Promise.all(arr.map(async (f) => ({ name: f.name, url: await fileToBase64(f), file: f })));
    setImages((prev) => [...prev, ...loaded]);
    setDone(false);
  };

  const remove = (i) => setImages((p) => p.filter((_, idx) => idx !== i));

  const generate = async () => {
    if (!images.length) return;
    setLoading(true);
    try {
      const { jsPDF } = window.jspdf;
      const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
      const W = 210, H = 297;

      for (let i = 0; i < images.length; i++) {
        if (i > 0) pdf.addPage();
        const img = new Image();
        await new Promise((res) => { img.onload = res; img.src = images[i].url; });
        const ratio = Math.min(W / img.width, H / img.height);
        const w = img.width * ratio, h = img.height * ratio;
        pdf.addImage(images[i].url, "JPEG", (W - w) / 2, (H - h) / 2, w, h);
      }
      pdf.save("images-export.pdf");
      setDone(true);
    } catch (e) { alert("PDF generation failed: " + e.message); }
    setLoading(false);
  };

  return (
    <div style={{ animation: "fadeIn 0.4s ease" }}>
      <ToolHeader icon="📄" title="Image → PDF" desc="Convert and merge multiple images into a PDF document" color="#f97316" />
      <Section title="Upload Images">
        <DropZone multiple onFile={handleFiles} label="Drop multiple images — they'll be added as pages" />
      </Section>

      {images.length > 0 && (
        <Section title={`${images.length} Image${images.length > 1 ? "s" : ""} Added`}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginBottom: 16 }}>
            {images.map((img, i) => <ImagePreview key={i} src={img.url} label={img.name} onRemove={() => remove(i)} />)}
          </div>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <Btn onClick={generate} disabled={loading}>
              {loading ? "⏳ Generating…" : "⬇ Download PDF"}
            </Btn>
            <Btn variant="ghost" onClick={() => { setImages([]); setDone(false); }}>Clear All</Btn>
          </div>
          {done && <div style={{ marginTop: 12, color: "#4ade80", fontSize: 14, fontFamily: "'Outfit', sans-serif" }}>✅ PDF downloaded successfully!</div>}
        </Section>
      )}

      <InfoBox color="#f97316" items={["Pages are ordered by upload sequence", "A4 format, images auto-scaled to fit", "All major image formats supported"]} />
    </div>
  );
}

// ─── TOOL: IMAGE ENHANCER ───────────────────────────────────────────────────────
function ImageEnhancer() {
  const [src, setSrc] = useState(null);
  const [settings, setSettings] = useState({ brightness: 100, contrast: 100, saturation: 100, sharpness: 0, warmth: 0 });
  const [aiSuggestion, setAiSuggestion] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const canvasRef = useRef();

  const handleFile = async (f) => { setSrc(await fileToBase64(f)); setAiSuggestion(""); };

  useEffect(() => {
    if (!src || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    const img = new Image();
    img.onload = () => {
      canvas.width = img.width;
      canvas.height = img.height;
      ctx.filter = `brightness(${settings.brightness}%) contrast(${settings.contrast}%) saturate(${settings.saturation}%) blur(${settings.sharpness < 0 ? Math.abs(settings.sharpness) * 0.02 : 0}px)`;
      if (settings.warmth !== 0) {
        ctx.filter += ` sepia(${Math.abs(settings.warmth) * 0.3}%)`;
      }
      ctx.drawImage(img, 0, 0);
    };
    img.src = src;
  }, [src, settings]);

  const set = (key, val) => setSettings((p) => ({ ...p, [key]: val }));
  const reset = () => setSettings({ brightness: 100, contrast: 100, saturation: 100, sharpness: 0, warmth: 0 });

  const download = () => {
    const a = document.createElement("a");
    a.download = "enhanced-image.png";
    a.href = canvasRef.current.toDataURL("image/png");
    a.click();
  };

  const getAiTips = async () => {
    if (!src) return;
    setAiLoading(true);
    setAiSuggestion("");
    try {
      const text = await callClaude([
        { type: "image", source: { type: "base64", media_type: mediaMime(src), data: base64Data(src) } },
        { type: "text", text: "Analyze this image's quality and exposure. Give 3 specific, concise suggestions to improve it using brightness, contrast, saturation, or warmth adjustments. Keep each tip under 20 words. Format as a numbered list." },
      ]);
      setAiSuggestion(text);
    } catch (e) { setAiSuggestion("Could not fetch suggestions."); }
    setAiLoading(false);
  };

  const sliders = [
    { key: "brightness", label: "☀ Brightness", min: 0, max: 200, color: "#fbbf24" },
    { key: "contrast", label: "◑ Contrast", min: 0, max: 200, color: "#60a5fa" },
    { key: "saturation", label: "⬤ Saturation", min: 0, max: 200, color: "#f472b6" },
    { key: "warmth", label: "🌡 Warmth", min: -50, max: 50, color: "#f97316" },
  ];

  return (
    <div style={{ animation: "fadeIn 0.4s ease" }}>
      <ToolHeader icon="✦" title="Image Enhancer" desc="Adjust and enhance your photos with real-time preview" color="#a78bfa" />

      {!src ? (
        <DropZone onFile={handleFile} />
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
          {/* Preview */}
          <div>
            <Section title="Preview">
              <canvas ref={canvasRef} style={{ width: "100%", borderRadius: 12, border: "1px solid rgba(255,255,255,0.1)", background: "#000" }} />
            </Section>
          </div>

          {/* Controls */}
          <div>
            <Section title="Adjustments">
              {sliders.map(({ key, label, min, max, color }) => (
                <div key={key} style={{ marginBottom: 16 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                    <span style={{ color: "#94a3b8", fontSize: 13, fontFamily: "'Outfit', sans-serif" }}>{label}</span>
                    <span style={{ color, fontSize: 13, fontFamily: "monospace", fontWeight: 700 }}>{settings[key]}</span>
                  </div>
                  <input type="range" min={min} max={max} value={settings[key]}
                    onChange={(e) => set(key, +e.target.value)}
                    style={{ width: "100%", accentColor: color, cursor: "pointer" }} />
                </div>
              ))}
            </Section>

            {/* Presets */}
            <Section title="Quick Presets">
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {[
                  { label: "Vivid", s: { brightness: 110, contrast: 120, saturation: 140, warmth: 10 } },
                  { label: "Matte", s: { brightness: 105, contrast: 85, saturation: 80, warmth: -5 } },
                  { label: "Drama", s: { brightness: 90, contrast: 150, saturation: 110, warmth: 0 } },
                  { label: "Warm", s: { brightness: 108, contrast: 105, saturation: 115, warmth: 40 } },
                  { label: "Cool", s: { brightness: 100, contrast: 110, saturation: 90, warmth: -30 } },
                ].map((p) => (
                  <Chip key={p.label} onClick={() => setSettings({ ...p.s, sharpness: 0 })}>{p.label}</Chip>
                ))}
              </div>
            </Section>

            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <Btn onClick={download}>⬇ Save Image</Btn>
              <Btn variant="ghost" onClick={reset}>↺ Reset</Btn>
              <Btn variant="ghost" onClick={() => setSrc(null)}>Change Image</Btn>
            </div>
          </div>
        </div>
      )}

      {/* AI Suggestions */}
      {src && (
        <div style={{ marginTop: 20 }}>
          <Section title="AI Enhancement Tips">
            <Card accent={ACCENT}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: aiSuggestion ? 12 : 0 }}>
                <span style={{ color: "#94a3b8", fontSize: 14, fontFamily: "'Outfit', sans-serif" }}>Let AI analyze your image and suggest improvements</span>
                <Btn onClick={getAiTips} disabled={aiLoading} style={{ padding: "8px 16px" }}>
                  {aiLoading ? "Analyzing…" : "◈ Get AI Tips"}
                </Btn>
              </div>
              {aiLoading && <Spinner />}
              {aiSuggestion && <pre style={{ color: "#94a3b8", fontSize: 13, fontFamily: "'Outfit', sans-serif", whiteSpace: "pre-wrap", margin: 0, lineHeight: 1.7 }}>{aiSuggestion}</pre>}
            </Card>
          </Section>
        </div>
      )}
    </div>
  );
}

// ─── TOOL: IMAGE → TEXT (OCR) ───────────────────────────────────────────────────
function ImageOCR() {
  const [src, setSrc] = useState(null);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState("extract");
  const [copied, setCopied] = useState(false);

  const handleFile = async (f) => { setSrc(await fileToBase64(f)); setText(""); };

  const extract = async () => {
    if (!src) return;
    setLoading(true); setText("");
    try {
      const prompts = {
        extract: "Extract ALL text from this image exactly as it appears. Preserve formatting, line breaks, and structure. Return only the extracted text, nothing else.",
        table: "This image may contain a table or structured data. Extract all data into a clean, tab-separated or markdown table format. If no table, extract all text normally.",
        translate: "Extract all text from this image, then translate it to English if it's in another language. Format: first show extracted text, then show English translation.",
        summary: "Extract all text from this image and then provide: 1) The extracted text, 2) A brief 2-sentence summary of what the text is about.",
      };
      const result = await callClaude([
        { type: "image", source: { type: "base64", media_type: mediaMime(src), data: base64Data(src) } },
        { type: "text", text: prompts[mode] },
      ]);
      setText(result);
    } catch (e) { setText("Error extracting text. Please try again."); }
    setLoading(false);
  };

  const copy = () => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const downloadTxt = () => {
    const a = document.createElement("a");
    a.download = "extracted-text.txt";
    a.href = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    a.click();
  };

  return (
    <div style={{ animation: "fadeIn 0.4s ease" }}>
      <ToolHeader icon="⌨" title="Image → Text (OCR)" desc="Extract, translate or summarize text from any image using AI" color={ACCENT} />

      <div style={{ display: "grid", gridTemplateColumns: src ? "1fr 1fr" : "1fr", gap: 16 }}>
        <div>
          <Section title="Upload Image">
            {!src ? <DropZone onFile={handleFile} /> : (
              <div>
                <img src={src} alt="uploaded" style={{ width: "100%", borderRadius: 12, border: "1px solid rgba(255,255,255,0.1)", maxHeight: 300, objectFit: "contain", background: "#0f172a" }} />
                <div style={{ marginTop: 10 }}>
                  <Btn variant="ghost" onClick={() => { setSrc(null); setText(""); }}>Change Image</Btn>
                </div>
              </div>
            )}
          </Section>

          {src && (
            <Section title="Extraction Mode">
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14 }}>
                {[["extract", "📝 Extract Text"], ["table", "📊 Tables/Data"], ["translate", "🌐 Translate"], ["summary", "📋 Summarize"]].map(([id, lbl]) => (
                  <Chip key={id} active={mode === id} onClick={() => setMode(id)}>{lbl}</Chip>
                ))}
              </div>
              <Btn onClick={extract} disabled={loading} style={{ width: "100%" }}>
                {loading ? "⏳ Extracting…" : "⌨ Extract Text"}
              </Btn>
              {loading && <Spinner color={ACCENT} />}
            </Section>
          )}
        </div>

        {src && (
          <div>
            <Section title={text ? `Extracted Text (${text.split(" ").length} words)` : "Result"}>
              {text ? (
                <div>
                  <textarea
                    value={text} readOnly
                    style={{
                      width: "100%", minHeight: 280, background: "rgba(0,0,0,0.4)", border: "1px solid rgba(255,255,255,0.1)",
                      borderRadius: 10, padding: 14, color: "#cbd5e1", fontSize: 13, fontFamily: "'Fira Code', monospace",
                      resize: "vertical", outline: "none", lineHeight: 1.7, boxSizing: "border-box",
                    }}
                  />
                  <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
                    <Btn onClick={copy}>{copied ? "✅ Copied!" : "⎘ Copy Text"}</Btn>
                    <Btn variant="ghost" onClick={downloadTxt}>⬇ Save .txt</Btn>
                    <Btn variant="ghost" onClick={() => setText("")}>Clear</Btn>
                  </div>
                </div>
              ) : (
                <div style={{ padding: "40px 20px", textAlign: "center", color: "#334155", fontFamily: "'Outfit', sans-serif", fontSize: 14 }}>
                  Extracted text will appear here
                </div>
              )}
            </Section>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── TOOL: AI ANALYZE ───────────────────────────────────────────────────────────
function AIAnalyze() {
  const [src, setSrc] = useState(null);
  const [result, setResult] = useState({});
  const [loading, setLoading] = useState(null);

  const handleFile = async (f) => { setSrc(await fileToBase64(f)); setResult({}); };

  const analyze = async (type) => {
    if (!src) return;
    setLoading(type);
    const prompts = {
      describe: "Describe this image in detail: what's in it, the scene, colors, mood, and any notable elements. Be thorough but concise (150 words max).",
      improve: "As a professional photographer/designer, give 4 specific, actionable suggestions to improve this image (composition, lighting, post-processing, etc.). Use bullet points.",
      tags: "Generate 20 relevant tags/keywords for this image in a comma-separated list. Include subject matter, style, colors, mood, use cases.",
      accessibility: "Write an alt text description for this image suitable for accessibility (screen readers). Keep it under 120 characters, factual and descriptive.",
      caption: "Write 3 different social media captions for this image: one for Instagram (engaging, with emojis), one for LinkedIn (professional), one for Twitter (short, punchy under 280 chars). Label each clearly.",
    };
    try {
      const text = await callClaude([
        { type: "image", source: { type: "base64", media_type: mediaMime(src), data: base64Data(src) } },
        { type: "text", text: prompts[type] },
      ]);
      setResult((p) => ({ ...p, [type]: text }));
    } catch (e) { setResult((p) => ({ ...p, [type]: "Error. Try again." })); }
    setLoading(null);
  };

  const analyses = [
    { id: "describe", label: "📷 Describe Image", color: "#60a5fa" },
    { id: "improve", label: "✦ Improvement Tips", color: "#a78bfa" },
    { id: "tags", label: "🏷 Generate Tags", color: "#34d399" },
    { id: "caption", label: "✍ Social Captions", color: "#f472b6" },
    { id: "accessibility", label: "♿ Alt Text", color: "#fbbf24" },
  ];

  return (
    <div style={{ animation: "fadeIn 0.4s ease" }}>
      <ToolHeader icon="◈" title="AI Image Analyzer" desc="Describe, tag, get improvement tips & generate captions using Claude AI" color="#60a5fa" />

      <Section title="Upload Image">
        {!src ? <DropZone onFile={handleFile} /> : (
          <div style={{ display: "flex", gap: 16, alignItems: "flex-start", flexWrap: "wrap" }}>
            <img src={src} alt="uploaded" style={{ width: 180, height: 180, objectFit: "cover", borderRadius: 14, border: "1px solid rgba(255,255,255,0.1)", flexShrink: 0 }} />
            <div style={{ flex: 1 }}>
              <div style={{ marginBottom: 10, color: "#94a3b8", fontSize: 14, fontFamily: "'Outfit', sans-serif" }}>Choose an analysis type:</div>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {analyses.map(({ id, label, color }) => (
                  <button key={id} onClick={() => analyze(id)} disabled={!!loading}
                    style={{
                      padding: "10px 16px", borderRadius: 10, border: `1px solid ${color}40`,
                      background: result[id] ? `${color}15` : "rgba(255,255,255,0.03)",
                      color: result[id] ? color : "#64748b", cursor: loading ? "wait" : "pointer",
                      fontFamily: "'Outfit', sans-serif", fontWeight: 600, fontSize: 13,
                      textAlign: "left", transition: "all 0.2s", display: "flex", alignItems: "center", justifyContent: "space-between",
                    }}>
                    {label}
                    {loading === id ? <span style={{ fontSize: 11 }}>Analyzing…</span> : result[id] ? <span style={{ fontSize: 11 }}>✓ Done</span> : <span style={{ fontSize: 11, color }}>→ Run</span>}
                  </button>
                ))}
              </div>
              <div style={{ marginTop: 12 }}>
                <Btn variant="ghost" onClick={() => { setSrc(null); setResult({}); }}>Change Image</Btn>
              </div>
            </div>
          </div>
        )}
      </Section>

      {/* Results */}
      {Object.entries(result).map(([type, text]) => {
        const a = analyses.find((x) => x.id === type);
        return (
          <Section key={type} title={a?.label?.replace(/^.+ /, "") || type}>
            <Card accent={a?.color}>
              <pre style={{ color: "#cbd5e1", fontSize: 13, fontFamily: "'Outfit', sans-serif", whiteSpace: "pre-wrap", margin: 0, lineHeight: 1.8 }}>{text}</pre>
              <div style={{ marginTop: 12 }}>
                <Btn variant="ghost" style={{ padding: "6px 14px", fontSize: 12 }} onClick={() => { navigator.clipboard.writeText(text); }}>⎘ Copy</Btn>
              </div>
            </Card>
          </Section>
        );
      })}
    </div>
  );
}

// ─── TOOL: COMPRESSOR ──────────────────────────────────────────────────────────
function Compressor() {
  const [src, setSrc] = useState(null);
  const [original, setOriginal] = useState(null);
  const [quality, setQuality] = useState(80);
  const [compressed, setCompressed] = useState(null);
  const [sizes, setSizes] = useState({ orig: 0, comp: 0 });

  const handleFile = async (f) => {
    const b64 = await fileToBase64(f);
    setSrc(b64); setOriginal({ name: f.name, size: f.size }); setCompressed(null);
  };

  const compress = () => {
    if (!src) return;
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = img.width; canvas.height = img.height;
      canvas.getContext("2d").drawImage(img, 0, 0);
      const out = canvas.toDataURL("image/jpeg", quality / 100);
      const bytes = Math.round(out.length * 0.75);
      setCompressed(out);
      setSizes({ orig: original?.size || 0, comp: bytes });
    };
    img.src = src;
  };

  const saved = sizes.orig ? Math.round((1 - sizes.comp / sizes.orig) * 100) : 0;

  return (
    <div style={{ animation: "fadeIn 0.4s ease" }}>
      <ToolHeader icon="⬡" title="Image Compressor" desc="Reduce image file size while maintaining visual quality" color="#34d399" />

      <Section title="Upload Image">
        {!src ? <DropZone onFile={handleFile} /> : (
          <div>
            <img src={src} alt="original" style={{ width: "100%", maxHeight: 260, objectFit: "contain", borderRadius: 12, background: "#0f172a", border: "1px solid rgba(255,255,255,0.1)" }} />
            <div style={{ marginTop: 12, color: "#64748b", fontSize: 13, fontFamily: "monospace" }}>
              Original: {(original?.size / 1024).toFixed(1)} KB — {original?.name}
            </div>
          </div>
        )}
      </Section>

      {src && (
        <Section title="Compression Settings">
          <div style={{ marginBottom: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
              <span style={{ color: "#94a3b8", fontSize: 14, fontFamily: "'Outfit', sans-serif" }}>Quality</span>
              <span style={{ color: "#34d399", fontFamily: "monospace", fontWeight: 700 }}>{quality}%</span>
            </div>
            <input type="range" min={5} max={100} value={quality} onChange={(e) => setQuality(+e.target.value)} style={{ width: "100%", accentColor: "#34d399" }} />
            <div style={{ display: "flex", justifyContent: "space-between", color: "#334155", fontSize: 11, fontFamily: "monospace", marginTop: 4 }}>
              <span>Smaller file</span><span>Better quality</span>
            </div>
          </div>

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 16 }}>
            {[[95, "HQ"], [80, "Balanced"], [60, "Small"], [30, "Tiny"]].map(([q, lbl]) => (
              <Chip key={lbl} active={quality === q} color="#34d399" onClick={() => setQuality(q)}>{lbl} ({q}%)</Chip>
            ))}
          </div>

          <Btn onClick={compress}>⬡ Compress Image</Btn>
        </Section>
      )}

      {compressed && (
        <Section title="Result">
          <Card accent="#34d399">
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12, marginBottom: 16 }}>
              {[
                ["Original", `${(sizes.orig / 1024).toFixed(1)} KB`, "#64748b"],
                ["Compressed", `${(sizes.comp / 1024).toFixed(1)} KB`, "#34d399"],
                ["Saved", `${saved}%`, saved > 0 ? "#4ade80" : "#f87171"],
              ].map(([lbl, val, c]) => (
                <div key={lbl} style={{ textAlign: "center", padding: "12px 8px", background: "rgba(255,255,255,0.03)", borderRadius: 10 }}>
                  <div style={{ color: c, fontFamily: "'Bricolage Grotesque', sans-serif", fontWeight: 800, fontSize: 20 }}>{val}</div>
                  <div style={{ color: "#475569", fontSize: 12, marginTop: 3 }}>{lbl}</div>
                </div>
              ))}
            </div>
            <img src={compressed} alt="compressed" style={{ width: "100%", maxHeight: 220, objectFit: "contain", borderRadius: 10, background: "#0f172a" }} />
            <div style={{ marginTop: 12 }}>
              <Btn onClick={() => { const a = document.createElement("a"); a.download = "compressed.jpg"; a.href = compressed; a.click(); }}>
                ⬇ Download Compressed
              </Btn>
            </div>
          </Card>
        </Section>
      )}
    </div>
  );
}

// ─── TOOL: FORMAT CONVERTER ─────────────────────────────────────────────────────
function FormatConverter() {
  const [src, setSrc] = useState(null);
  const [format, setFormat] = useState("image/png");
  const [quality, setQuality] = useState(90);
  const [converted, setConverted] = useState(null);

  const handleFile = async (f) => { setSrc(await fileToBase64(f)); setConverted(null); };

  const convert = () => {
    if (!src) return;
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = img.width; c.height = img.height;
      c.getContext("2d").drawImage(img, 0, 0);
      setConverted(c.toDataURL(format, quality / 100));
    };
    img.src = src;
  };

  const ext = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };

  return (
    <div style={{ animation: "fadeIn 0.4s ease" }}>
      <ToolHeader icon="⇄" title="Format Converter" desc="Convert images between PNG, JPG, and WebP formats" color="#f472b6" />

      <Section title="Upload Image">
        {!src ? <DropZone onFile={handleFile} /> : (
          <img src={src} alt="orig" style={{ width: "100%", maxHeight: 240, objectFit: "contain", borderRadius: 12, background: "#0f172a", border: "1px solid rgba(255,255,255,0.1)" }} />
        )}
      </Section>

      {src && (
        <Section title="Output Format">
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 16 }}>
            {[["image/png", "PNG", "Lossless"], ["image/jpeg", "JPG", "Smaller"], ["image/webp", "WebP", "Modern"]].map(([id, lbl, desc]) => (
              <button key={id} onClick={() => setFormat(id)} style={{
                flex: "1 1 100px", padding: "14px 10px", borderRadius: 12, cursor: "pointer",
                background: format === id ? "#f472b615" : "rgba(255,255,255,0.03)",
                border: `2px solid ${format === id ? "#f472b6" : "rgba(255,255,255,0.08)"}`,
                transition: "all 0.2s", textAlign: "center",
              }}>
                <div style={{ color: format === id ? "#f472b6" : "#64748b", fontWeight: 700, fontFamily: "'Outfit', sans-serif", fontSize: 16 }}>{lbl}</div>
                <div style={{ color: "#475569", fontSize: 11, marginTop: 3 }}>{desc}</div>
              </button>
            ))}
          </div>

          {format !== "image/png" && (
            <div style={{ marginBottom: 16 }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                <span style={{ color: "#94a3b8", fontSize: 13 }}>Quality</span>
                <span style={{ color: "#f472b6", fontFamily: "monospace", fontWeight: 700 }}>{quality}%</span>
              </div>
              <input type="range" min={10} max={100} value={quality} onChange={(e) => setQuality(+e.target.value)} style={{ width: "100%", accentColor: "#f472b6" }} />
            </div>
          )}

          <div style={{ display: "flex", gap: 8 }}>
            <Btn onClick={convert}>⇄ Convert</Btn>
            <Btn variant="ghost" onClick={() => { setSrc(null); setConverted(null); }}>Change</Btn>
          </div>

          {converted && (
            <div style={{ marginTop: 16 }}>
              <Card accent="#f472b6">
                <img src={converted} alt="converted" style={{ width: "100%", maxHeight: 200, objectFit: "contain", borderRadius: 8, background: "#0f172a" }} />
                <div style={{ marginTop: 12 }}>
                  <Btn onClick={() => { const a = document.createElement("a"); a.download = `converted.${ext[format]}`; a.href = converted; a.click(); }}>
                    ⬇ Download {ext[format].toUpperCase()}
                  </Btn>
                </div>
              </Card>
            </div>
          )}
        </Section>
      )}
    </div>
  );
}

// ─── SHARED SUB-COMPONENTS ──────────────────────────────────────────────────────
function ToolHeader({ icon, title, desc, color }) {
  return (
    <div style={{ marginBottom: 28, paddingBottom: 20, borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <div style={{ width: 48, height: 48, borderRadius: 14, background: color + "20", border: `1px solid ${color}40`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22 }}>{icon}</div>
        <div>
          <h2 style={{ margin: 0, color: "#f1f5f9", fontFamily: "'Bricolage Grotesque', sans-serif", fontWeight: 800, fontSize: 22, letterSpacing: -0.5 }}>{title}</h2>
          <p style={{ margin: "3px 0 0", color: "#475569", fontSize: 13, fontFamily: "'Outfit', sans-serif" }}>{desc}</p>
        </div>
      </div>
    </div>
  );
}

function InfoBox({ color, items }) {
  return (
    <div style={{ marginTop: 20, background: color + "0a", border: `1px solid ${color}25`, borderRadius: 12, padding: "14px 16px" }}>
      <div style={{ color: "#475569", fontSize: 11, fontWeight: 700, letterSpacing: 1.5, textTransform: "uppercase", fontFamily: "monospace", marginBottom: 8 }}>Notes</div>
      <ul style={{ margin: 0, padding: "0 0 0 18px" }}>
        {items.map((it, i) => <li key={i} style={{ color: "#64748b", fontSize: 13, fontFamily: "'Outfit', sans-serif", marginBottom: 4, lineHeight: 1.5 }}>{it}</li>)}
      </ul>
    </div>
  );
}

// ─── MAIN APP ──────────────────────────────────────────────────────────────────
export default function App() {
  const [tool, setTool] = useState("home");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const active = TOOLS.find((t) => t.id === tool);

  const views = { home: <HomeScreen setTool={setTool} />, img2pdf: <ImgToPdf />, enhance: <ImageEnhancer />, ocr: <ImageOCR />, ai: <AIAnalyze />, compress: <Compressor />, convert: <FormatConverter /> };

  return (
    <div style={{ display: "flex", height: "100vh", background: "#060a12", color: "#e2e8f0", overflow: "hidden" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@700;800&family=Outfit:wght@400;500;600;700&family=Fira+Code:wght@400;500&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        @keyframes fadeIn { from{opacity:0;transform:translateY(14px)} to{opacity:1;transform:translateY(0)} }
        @keyframes spin { to{transform:rotate(360deg)} }
        @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.4} }
        ::-webkit-scrollbar { width: 5px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: #1e293b; border-radius: 4px; }
        input[type=range] { height: 4px; }
      `}</style>

      {/* Sidebar */}
      <div style={{
        width: 220, background: "#080c14", borderRight: "1px solid rgba(255,255,255,0.06)",
        display: "flex", flexDirection: "column", flexShrink: 0, overflowY: "auto",
      }}>
        {/* Logo */}
        <div style={{ padding: "22px 20px 18px", borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ width: 34, height: 34, borderRadius: 10, background: `linear-gradient(135deg, ${ACCENT}, ${ACCENT2})`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16, flexShrink: 0 }}>◈</div>
            <div>
              <div style={{ color: "#f8fafc", fontWeight: 800, fontSize: 15, fontFamily: "'Bricolage Grotesque', sans-serif", letterSpacing: -0.5 }}>PixelKit</div>
              <div style={{ color: "#334155", fontSize: 10, fontFamily: "monospace" }}>AI Image Suite</div>
            </div>
          </div>
        </div>

        {/* Nav */}
        <nav style={{ padding: "12px 10px", flex: 1 }}>
          {TOOLS.map((t) => (
            <button key={t.id} onClick={() => setTool(t.id)}
              style={{
                width: "100%", padding: "10px 12px", borderRadius: 10, border: "none", cursor: "pointer",
                background: tool === t.id ? `${ACCENT}18` : "transparent",
                color: tool === t.id ? ACCENT : "#475569",
                display: "flex", alignItems: "center", gap: 10,
                fontFamily: "'Outfit', sans-serif", fontWeight: 600, fontSize: 13,
                marginBottom: 2, transition: "all 0.15s", textAlign: "left",
              }}
              onMouseEnter={(e) => { if (tool !== t.id) e.currentTarget.style.background = "rgba(255,255,255,0.04)"; }}
              onMouseLeave={(e) => { if (tool !== t.id) e.currentTarget.style.background = "transparent"; }}
            >
              <span style={{ fontSize: 16, width: 20, textAlign: "center" }}>{t.icon}</span>
              {t.label}
              {tool === t.id && <div style={{ marginLeft: "auto", width: 4, height: 4, borderRadius: "50%", background: ACCENT }} />}
            </button>
          ))}
        </nav>

        {/* Footer */}
        <div style={{ padding: "16px 16px 20px", borderTop: "1px solid rgba(255,255,255,0.06)" }}>
          <div style={{ background: `${ACCENT}12`, border: `1px solid ${ACCENT}25`, borderRadius: 10, padding: "10px 12px" }}>
            <div style={{ color: ACCENT, fontSize: 11, fontWeight: 700, fontFamily: "monospace", marginBottom: 3 }}>◈ AI READY</div>
            <div style={{ color: "#334155", fontSize: 11, fontFamily: "'Outfit', sans-serif" }}>Powered by Claude AI</div>
          </div>
        </div>
      </div>

      {/* Main content */}
      <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
        {/* Top bar */}
        <div style={{ padding: "16px 24px", borderBottom: "1px solid rgba(255,255,255,0.06)", background: "#080c14", display: "flex", alignItems: "center", gap: 12, flexShrink: 0 }}>
          <div style={{ flex: 1 }}>
            <div style={{ color: "#f1f5f9", fontWeight: 700, fontFamily: "'Bricolage Grotesque', sans-serif", fontSize: 16 }}>{active?.label}</div>
          </div>
          <div style={{ display: "flex", gap: 4 }}>
            {["#ef4444", "#fbbf24", "#22c55e"].map((c) => (
              <div key={c} style={{ width: 10, height: 10, borderRadius: "50%", background: c, opacity: 0.5 }} />
            ))}
          </div>
        </div>

        {/* Scrollable content */}
        <div style={{ flex: 1, overflowY: "auto", padding: "28px 28px 40px" }}>
          <div style={{ maxWidth: 840, margin: "0 auto" }}>
            {views[tool]}
          </div>
        </div>
      </div>
    </div>
  );
}
