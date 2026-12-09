"use client";

import { ChangeEvent, useEffect, useMemo, useState } from "react";
import {
  Activity, AlertCircle, ArrowDownToLine, ArrowRight, Beaker, BookOpen,
  Camera, Check, ChevronDown, CircleHelp, Clock3, Database, FileText,
  FlaskConical, FolderOpen, ImagePlus, Info, Layers3, Leaf, Menu,
  Microscope, Plus, ScanLine, Settings2, ShieldCheck, SlidersHorizontal,
  Sparkles, Thermometer, UploadCloud, Waves, X
} from "lucide-react";

type Photo = { name: string; url: string };
type Experiment = {
  id: string;
  name: string;
  category: string;
  date: string;
  foodPhotoName: string;
  samplePhotoName: string;
  notes: string;
  status: string;
};

const STORAGE_KEY = "foodguard-experiments-v1";

function PhotoUpload({
  title,
  description,
  photo,
  accent,
  onFile
}: {
  title: string;
  description: string;
  photo: Photo | null;
  accent?: boolean;
  onFile: (file: File) => void;
}) {
  const inputId = title.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return (
    <div className="photo-card">
      <div className="photo-card-head">
        <div className={"photo-icon" + (accent ? " purple" : "")}>
          {accent ? <Beaker size={19} /> : <Camera size={19} />}
        </div>
        <div className="photo-heading">
          <h3>{title}</h3>
          <p>{description}</p>
        </div>
        <span className="soft-tag">PHOTO</span>
      </div>
      <label className={"upload-box" + (photo ? " uploaded" : "")} htmlFor={inputId}>
        {photo ? (
          <>
            <img className="preview-image" src={photo.url} alt={title + " preview"} />
            <div className="photo-overlay">
              <span className="file-label"><Check size={14} /> {photo.name}</span>
              <span className="replace-label">Click to replace</span>
            </div>
          </>
        ) : (
          <div className="upload-prompt">
            <div className={"upload-symbol" + (accent ? " purple" : "")}>
              {accent ? <FlaskConical size={22} /> : <ImagePlus size={22} />}
            </div>
            <strong>Drop an image here</strong>
            <span>or <u>browse files</u></span>
            <small>JPG, PNG or WEBP · 10 MB max</small>
          </div>
        )}
        <input
          id={inputId}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={(event: ChangeEvent<HTMLInputElement>) => {
            const file = event.target.files?.[0];
            if (file && file.size <= 10 * 1024 * 1024) onFile(file);
            event.target.value = "";
          }}
        />
      </label>
    </div>
  );
}

export default function Home() {
  const [page, setPage] = useState("New experiment");
  const [menuOpen, setMenuOpen] = useState(false);
  const [foodPhoto, setFoodPhoto] = useState<Photo | null>(null);
  const [samplePhoto, setSamplePhoto] = useState<Photo | null>(null);
  const [sampleName, setSampleName] = useState("");
  const [category, setCategory] = useState("Prepared food");
  const [notes, setNotes] = useState("");
  const [experiments, setExperiments] = useState<Experiment[]>([]);
  const [notice, setNotice] = useState("");
  const [showDeviceInfo, setShowDeviceInfo] = useState(false);
  const [search, setSearch] = useState("");

  const dateLabel = useMemo(
    () => new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric" }).format(new Date()),
    []
  );

  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) setExperiments(JSON.parse(stored) as Experiment[]);
    } catch {
      setNotice("Saved experiments could not be loaded from this browser.");
    }
  }, []);

  function storeExperiments(next: Experiment[]) {
    setExperiments(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      setNotice("This browser could not save the experiment. Try removing a large amount of browser data.");
    }
  }

  function setPhoto(file: File, target: "food" | "sample") {
    const url = URL.createObjectURL(file);
    const next = { name: file.name, url };
    if (target === "food") {
      if (foodPhoto) URL.revokeObjectURL(foodPhoto.url);
      setFoodPhoto(next);
    } else {
      if (samplePhoto) URL.revokeObjectURL(samplePhoto.url);
      setSamplePhoto(next);
    }
  }

  function saveExperiment() {
    if (!sampleName.trim()) {
      setNotice("Please enter a sample name before saving.");
      return;
    }
    const item: Experiment = {
      id: String(Date.now()),
      name: sampleName.trim(),
      category,
      date: dateLabel,
      foodPhotoName: foodPhoto?.name ?? "",
      samplePhotoName: samplePhoto?.name ?? "",
      notes: notes.trim(),
      status: "Setup saved"
    };
    storeExperiments([item, ...experiments]);
    setNotice("Experiment setup saved in this browser.");
    setSampleName("");
    setNotes("");
    setFoodPhoto(null);
    setSamplePhoto(null);
  }

  function exportHistory() {
    const header = ["Sample", "Category", "Date", "Food photo", "Test sample photo", "Notes", "Status"];
    const rows = experiments.map((item) => [
      item.name, item.category, item.date, item.foodPhotoName, item.samplePhotoName, item.notes, item.status
    ]);
    const csv = [header, ...rows].map((row) => row.map((value) => '"' + String(value).replace(/"/g, '""') + '"').join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "foodguard-experiment-history.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  const filteredExperiments = experiments.filter((item) =>
    (item.name + " " + item.category).toLowerCase().includes(search.toLowerCase())
  );

  function navigate(next: string) {
    setPage(next);
    setMenuOpen(false);
    setNotice("");
  }

  return (
    <main className="app-shell">
      {menuOpen && <button className="mobile-scrim" aria-label="Close navigation" onClick={() => setMenuOpen(false)} />}
      <aside className={"sidebar" + (menuOpen ? " sidebar-open" : "")}>
        <div className="brand-row">
          <div className="brand-mark"><ShieldCheck size={22} strokeWidth={2.4} /></div>
          <div className="brand-copy"><div className="brand-name">foodguard<span>®</span></div><div className="brand-caption">RESEARCH LAB</div></div>
          <button className="icon-button close-menu" onClick={() => setMenuOpen(false)} aria-label="Close menu"><X size={18} /></button>
        </div>

        <div className="workspace-overline">WORKSPACE</div>
        <nav className="nav-group">
          <button className={"nav-link" + (page === "New experiment" ? " active" : "")} onClick={() => navigate("New experiment")}><ScanLine size={18} /><span>New experiment</span><Plus className="nav-trailing" size={15} /></button>
          <button className={"nav-link" + (page === "Experiment history" ? " active" : "")} onClick={() => navigate("Experiment history")}><Clock3 size={18} /><span>Experiment history</span>{experiments.length > 0 && <span className="nav-badge">{experiments.length}</span>}</button>
          <button className={"nav-link" + (page === "Research guide" ? " active" : "")} onClick={() => navigate("Research guide")}><BookOpen size={18} /><span>Research guide</span></button>
        </nav>

        <div className="sidebar-lower">
          <div className="device-panel">
            <div className="device-panel-top"><span className="device-dot" /> READER STATUS <button onClick={() => setShowDeviceInfo(!showDeviceInfo)} aria-label="Device information"><CircleHelp size={15} /></button></div>
            <div className="device-name">No reader connected</div>
            <p>Your ESP32 reader has not been paired with this website yet.</p>
            {showDeviceInfo && <div className="device-extra">Hardware status is unavailable until the reader firmware and secure connection are configured.</div>}
            <button className="device-link" onClick={() => setShowDeviceInfo(!showDeviceInfo)}>Device connection <ArrowRight size={14} /></button>
          </div>
          <div className="profile-row"><div className="profile-avatar">FG</div><div><strong>FoodGuard Lab</strong><span>Research workspace</span></div><Settings2 size={17} className="profile-settings" /></div>
        </div>
      </aside>

      <section className="main-area">
        <header className="topbar">
          <button className="icon-button mobile-menu-button" onClick={() => setMenuOpen(true)} aria-label="Open navigation"><Menu size={20} /></button>
          <div className="crumb">Workspace <span>/</span> <strong>{page}</strong></div>
          <div className="topbar-right"><span className="today-label">{dateLabel}</span><div className="top-avatar">FG</div></div>
        </header>

        {notice && <div className="notice-banner"><Info size={16} /><span>{notice}</span><button onClick={() => setNotice("")} aria-label="Dismiss"><X size={15} /></button></div>}

        {page === "New experiment" && (
          <div className="page-content">
            <section className="hero">
              <div className="hero-copy">
                <div className="eyebrow"><span /> FOOD ANALYSIS WORKSPACE</div>
                <h1>Look closer.<br /><em>Learn what’s inside.</em></h1>
                <p>Build a research record for each food sample. Compare photos, document your method, and bring sensor readings together as your prototype develops.</p>
                <div className="hero-meta"><span><ShieldCheck size={15} /> Research-first tools</span><span><Layers3 size={15} /> Image + sensor workflow</span></div>
              </div>
              <div className="hero-visual">
                <div className="hero-disc disc-back" /><div className="hero-disc disc-front"><Microscope size={52} strokeWidth={1.4} /></div>
                <span className="orbit-dot dot-one" /><span className="orbit-dot dot-two" /><span className="orbit-dot dot-three" /><span className="orbit-label">FG / 01</span>
              </div>
            </section>

            <div className="section-intro">
              <div><div className="section-kicker">01 / SAMPLE DOCUMENTATION</div><h2>Start an experiment</h2><p>Take two consistent photos to document what you are testing.</p></div>
              <span className="status-chip"><span /> DRAFT WORKSPACE</span>
            </div>

            <div className="photo-grid">
              <PhotoUpload title="Food as purchased" description="The food, package, or product before testing." photo={foodPhoto} onFile={(file) => setPhoto(file, "food")} />
              <PhotoUpload title="Prepared test sample" description="The portion placed into your testing chamber." photo={samplePhoto} accent onFile={(file) => setPhoto(file, "sample")} />
            </div>

            <section className="form-panel">
              <div className="form-panel-title"><div className="form-title-icon"><FileText size={18} /></div><div><h2>Sample details</h2><p>Keep the conditions consistent so experiments can be compared.</p></div></div>
              <div className="fields-grid">
                <label className="field"><span>Sample name <b>*</b></span><input value={sampleName} onChange={(event) => setSampleName(event.target.value)} placeholder="e.g. Homemade vanilla cake" maxLength={80} /></label>
                <label className="field"><span>Food category</span><div className="select-wrap"><select value={category} onChange={(event) => setCategory(event.target.value)}><option>Prepared food</option><option>Packaged food</option><option>Baked food</option><option>Fruit or vegetable</option><option>Dairy product</option><option>Meat or seafood</option><option>Other</option></select><ChevronDown size={16} /></div></label>
                <label className="field full-field"><span>Experiment notes</span><textarea value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Ingredients provided, preparation method, sample mass, test conditions, or anything important to record..." rows={3} maxLength={1000} /></label>
              </div>
              <div className="form-footer"><span><Info size={15} /> Photos are previews only; experiment details are saved in this browser.</span><button className="primary-button" onClick={saveExperiment}><Plus size={17} /> Save experiment <ArrowRight size={16} /></button></div>
            </section>

            <section className="sensor-section">
              <div className="sensor-heading"><div><div className="section-kicker">02 / HARDWARE INPUTS</div><h2>Sensor connection</h2><p>Live readings will appear here after the physical reader is configured.</p></div><span className="offline-chip"><span /> OFFLINE</span></div>
              <div className="sensor-grid">
                <div className="sensor-card"><div className="sensor-icon"><Activity size={19} /></div><div className="sensor-label">MULTISPECTRAL</div><h3>AS7343</h3><p>Optical channel readings</p><span className="sensor-state">Awaiting device</span></div>
                <div className="sensor-card"><div className="sensor-icon purple"><Waves size={19} /></div><div className="sensor-label">AIR QUALITY</div><h3>SGP41</h3><p>VOC and NOx signals</p><span className="sensor-state">Awaiting device</span></div>
                <div className="sensor-card"><div className="sensor-icon gold"><Thermometer size={19} /></div><div className="sensor-label">ENVIRONMENT</div><h3>SHT40</h3><p>Temperature and humidity</p><span className="sensor-state">Awaiting device</span></div>
              </div>
            </section>

            <section className="analysis-note">
              <div className="analysis-note-icon"><Sparkles size={20} /></div><div><strong>Analysis engine: not trained yet</strong><p>FoodGuard will only show model predictions after a reference dataset has been collected and evaluated. A photo or sensor reading alone cannot confirm hidden ingredients or prove that food is allergen-safe.</p></div><span className="planned-label">IN DEVELOPMENT</span>
            </section>
            <footer className="page-footer"><span>FOODGUARD RESEARCH LAB</span><span>Experimental prototype · Results require validation</span></footer>
          </div>
        )}

        {page === "Experiment history" && (
          <div className="page-content secondary-page">
            <div className="secondary-header"><div><div className="eyebrow"><span /> YOUR RESEARCH RECORDS</div><h1>Experiment history</h1><p>Review the sample setups saved in this browser.</p></div><button className="secondary-button" onClick={exportHistory} disabled={experiments.length === 0}><ArrowDownToLine size={16} /> Export CSV</button></div>
            <div className="history-toolbar"><div className="history-search"><SlidersHorizontal size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search sample or category..." /></div><span>{experiments.length} {experiments.length === 1 ? "record" : "records"}</span></div>
            {filteredExperiments.length === 0 ? (
              <div className="empty-state"><div className="empty-icon"><FolderOpen size={27} /></div><h2>{experiments.length === 0 ? "No experiments saved yet" : "No matching experiments"}</h2><p>{experiments.length === 0 ? "Your saved sample setups will appear here. Start by creating your first experiment." : "Try another sample name or category."}</p>{experiments.length === 0 && <button className="primary-button" onClick={() => navigate("New experiment")}><Plus size={16} /> New experiment</button>}</div>
            ) : (
              <div className="history-list">{filteredExperiments.map((item) => (
                <article className="history-card" key={item.id}><div className="history-card-icon"><Beaker size={19} /></div><div className="history-main"><h3>{item.name}</h3><p>{item.category} · {item.date}</p><div className="history-files">{item.foodPhotoName && <span><Camera size={13} /> {item.foodPhotoName}</span>}{item.samplePhotoName && <span><FlaskConical size={13} /> {item.samplePhotoName}</span>}</div>{item.notes && <p className="history-notes">{item.notes}</p>}</div><span className="saved-tag"><Check size={13} /> {item.status}</span></article>
              ))}</div>
            )}
            <footer className="page-footer"><span>FOODGUARD RESEARCH LAB</span><span>Records are stored locally in this browser.</span></footer>
          </div>
        )}

        {page === "Research guide" && (
          <div className="page-content secondary-page">
            <div className="secondary-header"><div><div className="eyebrow"><span /> PROJECT NOTES</div><h1>Research guide</h1><p>What FoodGuard can measure today—and what still needs to be proven.</p></div></div>
            <div className="guide-grid">
              <article className="guide-card"><div className="guide-icon"><Camera size={20} /></div><h2>Image documentation</h2><p>Photos can document visible appearance, packaging, labels, and sample preparation. A camera cannot identify every hidden ingredient in a mixed or homemade food.</p></article>
              <article className="guide-card"><div className="guide-icon purple"><Activity size={20} /></div><h2>Multispectral readings</h2><p>The AS7343 provides multiple optical channels. Its readings may help compare samples under controlled conditions, but they do not directly reveal a complete ingredient list.</p></article>
              <article className="guide-card"><div className="guide-icon gold"><Waves size={20} /></div><h2>VOC and NOx signals</h2><p>The SGP41 is an air-quality sensor. Its VOC and NOx outputs can be recorded as experimental signals; they are not ingredient-specific measurements.</p></article>
              <article className="guide-card"><div className="guide-icon green"><Thermometer size={20} /></div><h2>Environmental controls</h2><p>The SHT40 measures temperature and relative humidity. Recording these conditions helps make sample comparisons more consistent.</p></article>
            </div>
            <div className="validation-panel"><div className="validation-icon"><AlertCircle size={20} /></div><div><h2>Important: experimental results are not food-safety verification</h2><p>FoodGuard is a science-fair prototype. It must not be used to decide whether a food is safe for someone with an allergy. A “not detected” result does not establish that an allergen is absent. Use ingredient labels and verified food-safety information instead.</p></div></div>
            <div className="guide-next"><div><div className="section-kicker">NEXT RESEARCH MILESTONE</div><h2>Build a reliable reference dataset</h2><p>Record known samples, repeat measurements, control lighting and sample preparation, and reserve separate samples for testing the model after training.</p></div><Database size={34} /></div>
            <footer className="page-footer"><span>FOODGUARD RESEARCH LAB</span><span>Documentation for an experimental prototype</span></footer>
          </div>
        )}
      </section>
    </main>
  );
}