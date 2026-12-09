"use client";

import { ChangeEvent, useEffect, useRef, useState } from "react";
import {
  Activity, AlertCircle, ArrowDownToLine, ArrowRight, Barcode, Beaker, BookOpen,
  Camera, Check, ChevronDown, CircleHelp, Clock3, Database, FileText, FlaskConical,
  FolderOpen, Info, Layers3, Menu, Microscope, Plus, ScanLine, Search, Settings2,
  ShieldCheck, SlidersHorizontal, Sparkles, Thermometer, Trash2, Waves, X, Bluetooth,
  ImagePlus, LoaderCircle, ExternalLink, RefreshCw
} from "lucide-react";
import { BrowserMultiFormatReader } from "@zxing/browser";
import { deleteExperiment, FoodGuardExperiment, loadExperiments, saveExperiment } from "@/lib/foodguard-db";

type Photo = { name: string; url: string };
type CameraMode = "food" | "sample" | "barcode" | null;
type ProductRecord = {
  code?: string;
  product_name?: string;
  product_name_en?: string;
  brands?: string;
  quantity?: string;
  serving_size?: string;
  ingredients_text?: string;
  ingredients_text_en?: string;
  allergens?: string;
  allergens_tags?: string[];
  traces?: string;
  labels?: string;
  categories?: string;
  nutriments?: Record<string, number | string>;
  image_url?: string;
  completeness?: number;
};
type RecallRecord = {
  recallNumber: string;
  reportDate: string;
  productDescription: string;
  recallingFirm: string;
  reason: string;
  classification: string;
  distribution: string;
  status: string;
  codeInfo?: string;
};
type SensorPacket = {
  device?: string;
  timestamp?: string;
  temperatureC?: number;
  humidityPct?: number;
  vocIndex?: number;
  noxIndex?: number;
  as7343?: Record<string, number>;
  [key: string]: unknown;
};

const BLE_SERVICE = "7afc0001-9b7d-4e21-b847-9c4f6e0a0001";
const BLE_DATA = "7afc0002-9b7d-4e21-b847-9c4f6e0a0001";

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Could not read image."));
    reader.onerror = () => reject(new Error("Could not read image."));
    reader.readAsDataURL(file);
  });
}

function PhotoUpload({
  title, description, photo, accent, onFile, onCamera
}: {
  title: string;
  description: string;
  photo: Photo | null;
  accent?: boolean;
  onFile: (file: File) => void;
  onCamera: () => void;
}) {
  const inputId = title.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return (
    <div className="photo-card">
      <div className="photo-card-head">
        <div className={"photo-icon" + (accent ? " purple" : "")}>{accent ? <Beaker size={19} /> : <Camera size={19} />}</div>
        <div className="photo-heading"><h3>{title}</h3><p>{description}</p></div>
        <span className="soft-tag">PHOTO</span>
      </div>
      <div className={"upload-box" + (photo ? " uploaded" : "")}>
        {photo ? (
          <>
            <img className="preview-image" src={photo.url} alt={title + " preview"} />
            <div className="photo-overlay"><span className="file-label"><Check size={14} /> {photo.name}</span><span className="replace-label">Ready to save</span></div>
          </>
        ) : (
          <div className="upload-prompt">
            <div className={"upload-symbol" + (accent ? " purple" : "")}>{accent ? <FlaskConical size={22} /> : <ImagePlus size={22} />}</div>
            <strong>Take a photo or choose an image</strong>
            <span>Camera capture works on supported phones and computers.</span>
            <small>JPG, PNG or WEBP · 10 MB max</small>
          </div>
        )}
      </div>
      <div className="photo-actions">
        <button className="secondary-button" onClick={onCamera}><Camera size={15} /> Take photo</button>
        <label className="secondary-button upload-file-button" htmlFor={inputId}><ImagePlus size={15} /> Choose photo
          <input id={inputId} type="file" accept="image/png,image/jpeg,image/webp" capture="environment"
            onChange={(event: ChangeEvent<HTMLInputElement>) => {
              const file = event.target.files?.[0];
              if (file && file.size <= 10 * 1024 * 1024) onFile(file);
              event.target.value = "";
            }} />
        </label>
      </div>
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
  const [experiments, setExperiments] = useState<FoodGuardExperiment[]>([]);
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [cameraMode, setCameraMode] = useState<CameraMode>(null);
  const [cameraError, setCameraError] = useState("");
  const [barcode, setBarcode] = useState("");
  const [product, setProduct] = useState<ProductRecord | null>(null);
  const [productError, setProductError] = useState("");
  const [productLoading, setProductLoading] = useState(false);
  const [recalls, setRecalls] = useState<RecallRecord[]>([]);
  const [recallNote, setRecallNote] = useState("");
  const [usdaFoods, setUsdaFoods] = useState<any[]>([]);
  const [usdaNote, setUsdaNote] = useState("");
  const [sensorPacket, setSensorPacket] = useState<SensorPacket | null>(null);
  const [sensorReadings, setSensorReadings] = useState<Array<Record<string, unknown>>>([]);
  const [readerConnected, setReaderConnected] = useState(false);
  const [readerName, setReaderName] = useState("");
  const [readerBusy, setReaderBusy] = useState(false);
  const [readerError, setReaderError] = useState("");
  const [deviceHelp, setDeviceHelp] = useState(false);
  const [allergenQuery, setAllergenQuery] = useState("milk, peanut, wheat, soy, egg, sesame, tree nuts");
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const scannerControlsRef = useRef<{ stop: () => void } | null>(null);
  const bleDeviceRef = useRef<any>(null);
  const bleCharacteristicRef = useRef<any>(null);

  const dateLabel = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric" }).format(new Date());

  useEffect(() => {
    loadExperiments()
      .then(setExperiments)
      .catch(() => setNotice("FoodGuard could not open its local research database in this browser."));
  }, []);

  function navigate(next: string) {
    setPage(next);
    setMenuOpen(false);
    setNotice("");
  }

  function cancelCamera() {
    cameraStreamRef.current?.getTracks().forEach((track) => track.stop());
    cameraStreamRef.current = null;
    scannerControlsRef.current?.stop();
    scannerControlsRef.current = null;
    setCameraMode(null);
    setCameraError("");
  }

  useEffect(() => {
    if (!cameraMode || cameraMode === "barcode") return;
    let cancelled = false;
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError("This browser does not provide camera access. Try Choose photo instead.");
      return;
    }
    navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        cameraStreamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play().catch(() => undefined);
        }
      })
      .catch((error: unknown) => {
        setCameraError(error instanceof Error ? error.message : "Camera permission was not granted.");
      });
    return () => {
      cancelled = true;
      cameraStreamRef.current?.getTracks().forEach((track) => track.stop());
      cameraStreamRef.current = null;
    };
  }, [cameraMode]);

  useEffect(() => {
    if (cameraMode !== "barcode" || !videoRef.current) return;
    let cancelled = false;
    let controls: { stop: () => void } | null = null;
    const reader = new BrowserMultiFormatReader();
    reader.decodeFromVideoDevice(undefined, videoRef.current, (result) => {
      if (result && !cancelled) {
        const code = result.getText();
        cancelled = true;
        controls?.stop();
        scannerControlsRef.current?.stop();
        scannerControlsRef.current = null;
        setCameraMode(null);
        setBarcode(code);
        void lookupBarcode(code);
      }
    }).then((activeControls) => {
      controls = activeControls;
      if (cancelled) activeControls.stop();
      else scannerControlsRef.current = activeControls;
    }).catch((error: unknown) => {
      if (!cancelled) setCameraError(error instanceof Error ? error.message : "Could not start barcode camera.");
    });
    return () => {
      cancelled = true;
      controls?.stop();
      scannerControlsRef.current?.stop();
      scannerControlsRef.current = null;
    };
  }, [cameraMode]);

  async function setPhoto(file: File, target: "food" | "sample") {
    if (file.size > 10 * 1024 * 1024) {
      setNotice("That image is larger than 10 MB. Choose a smaller photo.");
      return;
    }
    try {
      const url = await readFileAsDataUrl(file);
      const next = { name: file.name, url };
      if (target === "food") setFoodPhoto(next);
      else setSamplePhoto(next);
      setNotice("");
    } catch {
      setNotice("FoodGuard could not read that image.");
    }
  }

  function capturePhoto() {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) {
      setCameraError("The camera is not ready yet. Allow camera access and try again.");
      return;
    }
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const context = canvas.getContext("2d");
    if (!context) {
      setCameraError("Could not capture this camera frame.");
      return;
    }
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    const data = canvas.toDataURL("image/jpeg", 0.86);
    const name = "foodguard-camera-" + new Date().toISOString().replace(/[:.]/g, "-") + ".jpg";
    if (cameraMode === "food") setFoodPhoto({ name, url: data });
    if (cameraMode === "sample") setSamplePhoto({ name, url: data });
    cancelCamera();
    setNotice("Photo captured. It will be stored with your experiment when you save.");
  }

  async function lookupBarcode(rawCode: string) {
    const code = rawCode.replace(/\D/g, "");
    if (code.length < 8 || code.length > 14) {
      setProductError("This does not look like an 8–14 digit retail barcode.");
      setProduct(null);
      return;
    }
    setBarcode(code);
    setProductLoading(true);
    setProductError("");
    setProduct(null);
    setRecalls([]);
    setRecallNote("");
    setUsdaFoods([]);
    setUsdaNote("");
    try {
      const response = await fetch("/api/product/" + encodeURIComponent(code));
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Product lookup failed.");
      const found = data.openFoodFacts as ProductRecord | null;
      setProduct(found);
      if (data.openFoodFactsError) setProductError(data.openFoodFactsError);
      setUsdaFoods(Array.isArray(data.usdaMatches) ? data.usdaMatches : []);
      setUsdaNote(data.usdaNote || "");
      const name = found?.product_name_en || found?.product_name;
      if (name) {
        const [recallResponse, nutritionResponse] = await Promise.all([
          fetch("/api/recalls?q=" + encodeURIComponent(name)),
          fetch("/api/usda?q=" + encodeURIComponent(name))
        ]);
        const recallData = await recallResponse.json();
        const nutritionData = await nutritionResponse.json();
        setRecalls(Array.isArray(recallData.results) ? recallData.results : []);
        setRecallNote(recallData.note || "");
        if (Array.isArray(nutritionData.foods) && nutritionData.foods.length > 0) {
          setUsdaFoods(nutritionData.foods);
          setUsdaNote(nutritionData.note || "");
        }
      }
    } catch (error) {
      setProductError(error instanceof Error ? error.message : "Could not search product data.");
    } finally {
      setProductLoading(false);
    }
  }

  async function searchUsda() {
    const query = sampleName.trim();
    if (!query) {
      setNotice("Enter a food name first, then search USDA FoodData Central.");
      return;
    }
    setProductLoading(true);
    try {
      const response = await fetch("/api/usda?q=" + encodeURIComponent(query));
      const data = await response.json();
      setUsdaFoods(Array.isArray(data.foods) ? data.foods : []);
      setUsdaNote(data.note || "");
    } catch {
      setUsdaNote("Could not connect to USDA FoodData Central.");
    } finally {
      setProductLoading(false);
    }
  }

  async function connectReader() {
    setReaderError("");
    setReaderBusy(true);
    try {
      const bluetooth = (navigator as Navigator & { bluetooth?: any }).bluetooth;
      if (!bluetooth) {
        throw new Error("Web Bluetooth is not available in this browser. Try Microsoft Edge or Chrome on a supported computer or Android phone.");
      }
      const device = await bluetooth.requestDevice({
        filters: [{ namePrefix: "FoodGuard" }],
        optionalServices: [BLE_SERVICE]
      });
      bleDeviceRef.current = device;
      device.addEventListener("gattserverdisconnected", () => {
        setReaderConnected(false);
        setReaderName("");
        setReaderError("FoodGuard Reader disconnected.");
      });
      const server = await device.gatt.connect();
      const service = await server.getPrimaryService(BLE_SERVICE);
      const characteristic = await service.getCharacteristic(BLE_DATA);
      bleCharacteristicRef.current = characteristic;
      await characteristic.startNotifications();
      characteristic.addEventListener("characteristicvaluechanged", (event: any) => {
        const value = event.target.value as DataView;
        const bytes = new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
        handleSensorPacket(new TextDecoder().decode(bytes));
      });
      if (characteristic.properties.read) {
        const value = await characteristic.readValue();
        const bytes = new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
        handleSensorPacket(new TextDecoder().decode(bytes));
      }
      setReaderName(device.name || "FoodGuard Reader");
      setReaderConnected(true);
    } catch (error) {
      setReaderError(error instanceof Error ? error.message : "Could not connect to the FoodGuard reader.");
    } finally {
      setReaderBusy(false);
    }
  }

  function handleSensorPacket(raw: string) {
    try {
      const packet = JSON.parse(raw) as SensorPacket;
      if (!packet || typeof packet !== "object") return;
      setSensorPacket(packet);
      setReaderError("");
    } catch {
      setReaderError("Received a sensor message that was not valid JSON. Check the ESP32 reader firmware.");
    }
  }

  async function disconnectReader() {
    try {
      bleCharacteristicRef.current = null;
      if (bleDeviceRef.current?.gatt?.connected) bleDeviceRef.current.gatt.disconnect();
    } catch { /* device may already be disconnected */ }
    bleDeviceRef.current = null;
    setReaderConnected(false);
    setReaderName("");
  }

  function addSensorReading() {
    if (!sensorPacket) {
      setNotice("No live sensor reading has arrived yet.");
      return;
    }
    setSensorReadings((current) => [...current, { capturedAt: new Date().toISOString(), ...sensorPacket }]);
    setNotice("Live sensor reading added to this experiment draft.");
  }

  async function saveCurrentExperiment() {
    if (!sampleName.trim()) {
      setNotice("Enter a sample name before saving the experiment.");
      return;
    }
    const item: FoodGuardExperiment = {
      id: String(Date.now()),
      name: sampleName.trim(),
      category,
      date: dateLabel,
      createdAt: new Date().toISOString(),
      notes: notes.trim(),
      foodPhotoName: foodPhoto?.name ?? "",
      samplePhotoName: samplePhoto?.name ?? "",
      foodPhotoData: foodPhoto?.url ?? null,
      samplePhotoData: samplePhoto?.url ?? null,
      barcode: barcode,
      productName: product?.product_name_en || product?.product_name || "",
      productBrand: product?.brands || "",
      ingredientText: product?.ingredients_text_en || product?.ingredients_text || "",
      declaredAllergens: product?.allergens || "",
      traces: product?.traces || "",
      productDataSnapshot: product ? (product as unknown as Record<string, unknown>) : null,
      usdaDataSnapshot: usdaFoods.map((item) => ({ ...item })),
      fdaRecallSnapshot: recalls.map((item) => ({ ...item })),
      dataSources: ["Open Food Facts", "USDA FoodData Central", "openFDA Food Enforcement"],
      dataRetrievedAt: new Date().toISOString(),
      sensorReadings: sensorReadings,
      status: "Saved research record"
    };
    try {
      await saveExperiment(item);
      const rows = await loadExperiments();
      setExperiments(rows);
      setNotice("Experiment and photo data saved in this browser's FoodGuard database.");
      setSampleName("");
      setNotes("");
      setFoodPhoto(null);
      setSamplePhoto(null);
      setSensorReadings([]);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not save this experiment.");
    }
  }

  async function removeExperiment(id: string) {
    try {
      await deleteExperiment(id);
      setExperiments(await loadExperiments());
      setNotice("Experiment deleted from this browser.");
    } catch {
      setNotice("Could not delete this experiment.");
    }
  }

  function exportHistory() {
    const header = ["Sample", "Category", "Date", "Barcode", "Product", "Brand", "Ingredients", "Declared allergens", "Traces", "USDA nutrition snapshot", "FDA recall snapshot", "Sensor readings", "Data retrieved at", "Notes"];
    const rows = experiments.map((item) => [
      item.name, item.category, item.date, item.barcode, item.productName, item.productBrand,
      item.ingredientText, item.declaredAllergens, item.traces, JSON.stringify(item.usdaDataSnapshot), JSON.stringify(item.fdaRecallSnapshot), JSON.stringify(item.sensorReadings), item.dataRetrievedAt, item.notes
    ]);
    const csv = [header, ...rows].map((row) => row.map((value) => '"' + String(value ?? "").replace(/"/g, '""') + '"').join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "foodguard-research-records.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  const filteredExperiments = experiments.filter((item) =>
    (item.name + " " + item.category + " " + item.productName + " " + item.barcode).toLowerCase().includes(search.toLowerCase())
  );
  const ingredientText = (product?.ingredients_text_en || product?.ingredients_text || "").toLowerCase();
  const selectedAllergens = allergenQuery.split(",").map((item) => item.trim().toLowerCase()).filter(Boolean);
  const ingredientMatches = selectedAllergens.filter((item) => item.length > 1 && ingredientText.includes(item));
  const productName = product?.product_name_en || product?.product_name || "Product record";
  const nutrientValues = usdaFoods[0]?.foodNutrients?.slice(0, 6) ?? [];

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
          <button className={"nav-link" + (page === "Food database" ? " active" : "")} onClick={() => navigate("Food database")}><Database size={18} /><span>Food database</span></button>
          <button className={"nav-link" + (page === "Reader & sensors" ? " active" : "")} onClick={() => navigate("Reader & sensors")}><Bluetooth size={18} /><span>Reader & sensors</span></button>
          <button className={"nav-link" + (page === "Research guide" ? " active" : "")} onClick={() => navigate("Research guide")}><BookOpen size={18} /><span>Research guide</span></button>
        </nav>
        <div className="sidebar-lower">
          <div className="device-panel">
            <div className="device-panel-top"><span className={"device-dot" + (readerConnected ? " live" : "")} /> READER STATUS <button onClick={() => setDeviceHelp(!deviceHelp)} aria-label="Device information"><CircleHelp size={15} /></button></div>
            <div className="device-name">{readerConnected ? readerName : "No reader connected"}</div>
            <p>{readerConnected ? "Bluetooth link established. Waiting for real sensor packets." : "Pair the ESP32-S3 FoodGuard Reader through Bluetooth."}</p>
            <button className="device-link" onClick={() => navigate("Reader & sensors")}>Open reader settings <ArrowRight size={14} /></button>
            {deviceHelp && <div className="device-extra">The ESP32 firmware must advertise the FoodGuard BLE service and JSON reading characteristic described in the hardware folder.</div>}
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
                <p>Document the food, scan the package barcode, photograph your test sample, and record actual sensor measurements in one research record.</p>
                <div className="hero-meta"><span><ShieldCheck size={15} /> Evidence-linked records</span><span><Layers3 size={15} /> Photos + barcode + sensors</span></div>
              </div>
              <div className="hero-visual"><div className="hero-disc disc-back" /><div className="hero-disc disc-front"><Microscope size={52} strokeWidth={1.4} /></div><span className="orbit-dot dot-one" /><span className="orbit-dot dot-two" /><span className="orbit-dot dot-three" /><span className="orbit-label">FG / 01</span></div>
            </section>

            <section className="data-panel barcode-panel">
              <div className="data-panel-title"><div className="data-panel-icon"><Barcode size={19} /></div><div><h2>Scan packaged food</h2><p>Use your camera to read a UPC/EAN barcode or enter the digits.</p></div></div>
              <div className="barcode-controls"><input value={barcode} onChange={(event) => setBarcode(event.target.value.replace(/\D/g, "").slice(0, 14))} placeholder="Enter 8–14 digit barcode" inputMode="numeric" /><button className="primary-button" onClick={() => void lookupBarcode(barcode)} disabled={productLoading || barcode.length < 8}><Search size={16} /> Look up</button><button className="secondary-button" onClick={() => { setCameraError(""); setCameraMode("barcode"); }}><Barcode size={16} /> Scan with camera</button></div>
              {productLoading && <div className="loading-line"><LoaderCircle size={16} className="spin" /> Looking up product, nutrition, and FDA enforcement records…</div>}
              {productError && <p className="inline-warning"><AlertCircle size={15} /> {productError}</p>}
              {product && (
                <div className="product-result">
                  <div className="product-top">
                    {product.image_url ? <img src={product.image_url} alt={productName} /> : <div className="product-placeholder"><Beaker size={22} /></div>}
                    <div className="product-heading"><span className="source-tag">OPEN FOOD FACTS PRODUCT RECORD</span><h3>{productName}</h3><p>{product.brands || "Brand not listed"} {product.quantity ? "· " + product.quantity : ""}</p><small>Barcode {product.code || barcode}</small></div>
                  </div>
                  <div className="product-columns">
                    <div><h4>Ingredients from package data</h4><p>{product.ingredients_text_en || product.ingredients_text || "Ingredient text is not available in this database record."}</p></div>
                    <div><h4>Declared allergens / traces</h4><p><b>Allergens:</b> {product.allergens || (product.allergens_tags || []).join(", ") || "Not provided in record"}</p><p><b>Traces:</b> {product.traces || "Not provided in record"}</p></div>
                  </div>
                  <div className="allergen-check">
                    <label>Highlight terms in the provided ingredient text</label>
                    <input value={allergenQuery} onChange={(event) => setAllergenQuery(event.target.value)} />
                    {ingredientMatches.length > 0 ? <div className="match-list">{ingredientMatches.map((item) => <span key={item}>{item} appears in the text</span>)}</div> : <p className="subtle-note">No selected terms were found in the text returned. This is not proof of absence or an allergy-safety result.</p>}
                  </div>
                  <div className="source-foot">Product data source: <a href="https://world.openfoodfacts.org/" target="_blank" rel="noreferrer">Open Food Facts <ExternalLink size={12} /></a>. Community-contributed entries can be incomplete or outdated.</div>
                  <div className="fda-result">
                    <div className="fda-heading"><h4>FDA food recall-enforcement search</h4><span>FDA DATA</span></div>
                    {recallNote && <p>{recallNote}</p>}
                    {recalls.length > 0 ? recalls.map((item, index) => <article className="recall-card" key={String(item.recallNumber) + index}><div><b>{item.productDescription || "Food product recall"}</b><span>{item.recallingFirm} · {item.reportDate}</span></div><strong>{item.classification || "Enforcement report"}</strong><p>{item.reason}{item.codeInfo ? " Lot/code information: " + item.codeInfo : ""}</p></article>) : recallNote && <p className="subtle-note">No search results are shown above. Always verify exact product, lot, and date against official notices.</p>}
                    <div className="source-foot">FDA records are updated weekly and do not provide a live product-safety clearance.</div>
                  </div>
                  <div className="usda-result">
                    <div className="fda-heading"><h4>USDA FoodData Central nutrition matches</h4><span>USDA DATA</span></div>
                    {usdaNote && <p>{usdaNote}</p>}
                    {nutrientValues.length > 0 && <div className="nutrient-grid">{nutrientValues.map((nutrient: any, index: number) => <div key={nutrient.nutrientId || index}><span>{nutrient.nutrientName || nutrient.name}</span><b>{nutrient.value} {nutrient.unitName || ""}</b></div>)}</div>}
                    {usdaFoods.length > 0 && <div className="usda-source">Matched record: {usdaFoods[0].description || usdaFoods[0].brandName || "FoodData Central entry"} · FDC ID {usdaFoods[0].fdcId || "not provided"}</div>}
                    {usdaFoods.length === 0 && <p className="subtle-note">No USDA nutrition match was returned for this search.</p>}
                    <div className="source-foot">USDA values are reference nutrition records; they do not verify the exact contents of the scanned package.</div>
                  </div>
                </div>
              )}
            </section>

            <div className="section-intro">
              <div><div className="section-kicker">01 / SAMPLE DOCUMENTATION</div><h2>Start an experiment</h2><p>Use the camera directly, or choose an existing image.</p></div>
              <span className="status-chip"><span /> DRAFT WORKSPACE</span>
            </div>
            <div className="photo-grid">
              <PhotoUpload title="Food as purchased" description="Photograph the package or the food before testing." photo={foodPhoto} onFile={(file) => void setPhoto(file, "food")} onCamera={() => { setCameraError(""); setCameraMode("food"); }} />
              <PhotoUpload title="Prepared test sample" description="Photograph the portion placed into your test chamber." photo={samplePhoto} accent onFile={(file) => void setPhoto(file, "sample")} onCamera={() => { setCameraError(""); setCameraMode("sample"); }} />
            </div>

            <section className="form-panel">
              <div className="form-panel-title"><div className="form-title-icon"><FileText size={18} /></div><div><h2>Sample details</h2><p>Product data, photos, notes, and sensor readings can be saved together.</p></div></div>
              <div className="fields-grid">
                <label className="field"><span>Sample name <b>*</b></span><input value={sampleName} onChange={(event) => setSampleName(event.target.value)} placeholder="e.g. Homemade vanilla cake" maxLength={80} /></label>
                <label className="field"><span>Food category</span><div className="select-wrap"><select value={category} onChange={(event) => setCategory(event.target.value)}><option>Prepared food</option><option>Packaged food</option><option>Baked food</option><option>Fruit or vegetable</option><option>Dairy product</option><option>Meat or seafood</option><option>Other</option></select><ChevronDown size={16} /></div></label>
                <label className="field full-field"><span>Experiment notes</span><textarea value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Ingredients supplied, preparation method, sample mass, test conditions, or important observations..." rows={3} maxLength={1200} /></label>
              </div>
              <div className="draft-reading-row"><div><b>Sensor readings attached</b><span>{sensorReadings.length} reading snapshots added to this draft</span></div><button className="secondary-button" onClick={addSensorReading} disabled={!sensorPacket}><Plus size={14} /> Add latest live reading</button></div>
              <div className="form-footer"><span><Info size={15} /> Photos are saved inside the local browser database with the record.</span><button className="primary-button" onClick={() => void saveCurrentExperiment}><Plus size={17} /> Save experiment <ArrowRight size={16} /></button></div>
            </section>

            <section className="analysis-note"><div className="analysis-note-icon"><Sparkles size={20} /></div><div><strong>Ingredient prediction: not validated yet</strong><p>FoodGuard can record label data, reference nutrition, photos, and sensor measurements. It cannot confirm hidden ingredients or prove food is free of an allergen. An absent match is not an allergy-safety result.</p></div><span className="planned-label">RESEARCH MODE</span></section>
            <footer className="page-footer"><span>FOODGUARD RESEARCH LAB</span><span>Experimental prototype · Data records require validation</span></footer>
          </div>
        )}

        {page === "Experiment history" && (
          <div className="page-content secondary-page">
            <div className="secondary-header"><div><div className="eyebrow"><span /> YOUR RESEARCH RECORDS</div><h1>Experiment history</h1><p>Saved sample records and captured photos from this browser.</p></div><button className="secondary-button" onClick={exportHistory} disabled={experiments.length === 0}><ArrowDownToLine size={16} /> Export CSV</button></div>
            <div className="history-toolbar"><div className="history-search"><SlidersHorizontal size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search sample, product, or barcode..." /></div><span>{experiments.length} records</span></div>
            {filteredExperiments.length === 0 ? <div className="empty-state"><div className="empty-icon"><FolderOpen size={27} /></div><h2>No matching experiments</h2><p>Create and save your first experiment to build the research log.</p><button className="primary-button" onClick={() => navigate("New experiment")}><Plus size={16} /> New experiment</button></div> :
              <div className="history-list">{filteredExperiments.map((item) => (
                <article className="history-card" key={item.id}>
                  <div className="history-card-icon"><Beaker size={19} /></div>
                  <div className="history-main"><h3>{item.name}</h3><p>{item.category} · {item.date}</p>
                    <div className="history-files">{item.barcode && <span><Barcode size={13} /> {item.barcode}</span>}{item.productName && <span>{item.productName} {item.productBrand ? "· " + item.productBrand : ""}</span>}{item.foodPhotoName && <span><Camera size={13} /> Original food photo</span>}{item.samplePhotoName && <span><FlaskConical size={13} /> Test sample photo</span>}</div>
                    {item.ingredientText && <p className="history-notes"><b>Ingredient text:</b> {item.ingredientText}</p>}
                    {item.sensorReadings?.length > 0 && <p className="history-notes">{item.sensorReadings.length} sensor snapshots recorded.</p>}{item.fdaRecallSnapshot?.length > 0 && <p className="history-notes">{item.fdaRecallSnapshot.length} FDA enforcement search match(es) saved with this record.</p>}
                    {item.notes && <p className="history-notes">{item.notes}</p>}
                    <div className="history-thumbnails">{item.foodPhotoData && <img src={item.foodPhotoData} alt="Original food" />}{item.samplePhotoData && <img src={item.samplePhotoData} alt="Test sample" />}</div>
                  </div>
                  <button className="icon-button delete-record" onClick={() => void removeExperiment(item.id)} aria-label={"Delete " + item.name}><Trash2 size={16} /></button>
                </article>
              ))}</div>}
            <footer className="page-footer"><span>FOODGUARD RESEARCH LAB</span><span>Records stored locally in this browser using IndexedDB.</span></footer>
          </div>
        )}

        {page === "Food database" && (
          <div className="page-content secondary-page">
            <div className="secondary-header"><div><div className="eyebrow"><span /> REFERENCE DATA</div><h1>Food database</h1><p>Look up package records, nutrient references, and FDA enforcement reports.</p></div></div>
            <div className="database-source-grid">
              <article className="guide-card"><div className="guide-icon"><Barcode size={20} /></div><h2>Open Food Facts</h2><p>Barcode-linked product entries may include ingredients, brands, allergens declared in the record, labels, and nutrition information. Records can be incomplete or user-contributed.</p><a href="https://world.openfoodfacts.org/" target="_blank" rel="noreferrer">Open database <ExternalLink size={12} /></a></article>
              <article className="guide-card"><div className="guide-icon purple"><Activity size={20} /></div><h2>USDA FoodData Central</h2><p>Food composition and nutrient reference data for generic and branded foods. Search by food name for a reference match.</p><a href="https://fdc.nal.usda.gov/" target="_blank" rel="noreferrer">Open FoodData Central <ExternalLink size={12} /></a></article>
              <article className="guide-card"><div className="guide-icon gold"><AlertCircle size={20} /></div><h2>FDA food enforcement</h2><p>Food recall enforcement records published by FDA. This search is not an all-food ingredient database and is not a live safety clearance.</p><a href="https://open.fda.gov/apis/food/enforcement/" target="_blank" rel="noreferrer">FDA API information <ExternalLink size={12} /></a></article>
            </div>
            <div className="validation-panel"><div className="validation-icon"><Info size={20} /></div><div><h2>Keep source roles separate</h2><p>Open Food Facts provides packaged product details, USDA provides nutrient reference data, and FDA publishes food enforcement records. None of these sources can reveal undisclosed ingredients in a homemade meal or prove that a particular serving is allergen-free.</p></div></div>
            <footer className="page-footer"><span>FOODGUARD RESEARCH LAB</span><span>Sources are linked to their official documentation.</span></footer>
          </div>
        )}

        {page === "Reader & sensors" && (
          <div className="page-content secondary-page">
            <div className="secondary-header"><div><div className="eyebrow"><span /> HARDWARE CONNECTION</div><h1>Reader & sensors</h1><p>Pair the ESP32-S3 reader with this website over Bluetooth Low Energy.</p></div><span className={readerConnected ? "connected-chip" : "offline-chip"}><span /> {readerConnected ? "CONNECTED" : "NOT CONNECTED"}</span></div>
            <div className="reader-connect-panel">
              <div className="reader-connect-icon"><Bluetooth size={28} /></div>
              <div className="reader-connect-copy"><h2>{readerConnected ? readerName : "Connect FoodGuard Reader"}</h2><p>{readerConnected ? "Bluetooth is connected. The values below are received from the connected device." : "Your ESP32-S3 firmware must advertise the FoodGuard service UUID and send JSON sensor readings on its notify characteristic."}</p></div>
              {readerConnected ? <button className="secondary-button" onClick={() => void disconnectReader()}>Disconnect</button> : <button className="primary-button" onClick={() => void connectReader()} disabled={readerBusy}>{readerBusy ? <><LoaderCircle size={15} className="spin" /> Connecting</> : <><Bluetooth size={15} /> Connect device</>}</button>}
            </div>
            {readerError && <p className="inline-warning"><AlertCircle size={15} /> {readerError}</p>}
            <div className="sensor-grid">
              <div className="sensor-card"><div className="sensor-icon"><Activity size={19} /></div><div className="sensor-label">MULTISPECTRAL</div><h3>AS7343</h3><p>Optical channel raw values</p><span className="sensor-state">{sensorPacket?.as7343 ? "Live packet received" : "Awaiting real device packet"}</span></div>
              <div className="sensor-card"><div className="sensor-icon purple"><Waves size={19} /></div><div className="sensor-label">AIR QUALITY</div><h3>SGP41</h3><p>VOC and NOx index</p><span className="sensor-state">{sensorPacket?.vocIndex !== undefined || sensorPacket?.noxIndex !== undefined ? "Live packet received" : "Awaiting real device packet"}</span></div>
              <div className="sensor-card"><div className="sensor-icon gold"><Thermometer size={19} /></div><div className="sensor-label">ENVIRONMENT</div><h3>SHT40</h3><p>Temperature and humidity</p><span className="sensor-state">{sensorPacket?.temperatureC !== undefined ? "Live packet received" : "Awaiting real device packet"}</span></div>
            </div>
            {sensorPacket && <section className="form-panel live-data-panel"><div className="form-panel-title"><div className="form-title-icon"><Activity size={18} /></div><div><h2>Latest live sensor packet</h2><p>{sensorPacket.timestamp || "Timestamp not supplied by firmware"}</p></div><span className="live-indicator">LIVE DATA</span></div>
              <div className="live-metrics">
                <div><span>Temperature</span><b>{sensorPacket.temperatureC ?? "—"} °C</b></div>
                <div><span>Humidity</span><b>{sensorPacket.humidityPct ?? "—"} %</b></div>
                <div><span>VOC index</span><b>{sensorPacket.vocIndex ?? "—"}</b></div>
                <div><span>NOx index</span><b>{sensorPacket.noxIndex ?? "—"}</b></div>
              </div>
              {sensorPacket.as7343 && <div className="channel-grid">{Object.entries(sensorPacket.as7343).map(([key, value]) => <div key={key}><span>{key.toUpperCase()}</span><b>{value}</b></div>)}</div>}
              <button className="primary-button" onClick={addSensorReading}><Plus size={15} /> Add reading to current experiment</button>
            </section>}
            <div className="validation-panel"><div className="validation-icon"><AlertCircle size={20} /></div><div><h2>Firmware is still required</h2><p>The web connection code is now in place, but it cannot communicate until the ESP32 firmware implements the BLE UUIDs and JSON message structure in the hardware/README.md file. The sensor cards remain blank until actual hardware sends data.</p></div></div>
            <footer className="page-footer"><span>FOODGUARD RESEARCH LAB</span><span>BLE support depends on browser and device compatibility.</span></footer>
          </div>
        )}

        {page === "Research guide" && (
          <div className="page-content secondary-page">
            <div className="secondary-header"><div><div className="eyebrow"><span /> PROJECT NOTES</div><h1>Research guide</h1><p>What each source and sensor contributes to the experiment.</p></div></div>
            <div className="guide-grid">
              <article className="guide-card"><div className="guide-icon"><Camera size={20} /></div><h2>Images and camera</h2><p>Photos document the package, label, visible sample, and preparation. Image appearance cannot reliably show every hidden ingredient in mixed or homemade food.</p></article>
              <article className="guide-card"><div className="guide-icon purple"><Activity size={20} /></div><h2>AS7343</h2><p>Multiple optical channels provide experimental spectral measurements. They do not directly produce an ingredient list and require controlled sample preparation and validation.</p></article>
              <article className="guide-card"><div className="guide-icon gold"><Waves size={20} /></div><h2>SGP41</h2><p>VOC and NOx outputs are air-quality signals, not ingredient-specific measurements. Treat them as experimental features, not chemical identification.</p></article>
              <article className="guide-card"><div className="guide-icon green"><Thermometer size={20} /></div><h2>SHT40</h2><p>Temperature and humidity readings help document environmental conditions when comparing measurements.</p></article>
            </div>
            <div className="validation-panel"><div className="validation-icon"><AlertCircle size={20} /></div><div><h2>Important: not an allergy-safety device</h2><p>FoodGuard is a science-fair research prototype. A database match may reflect only the label data submitted for a product. A missing match does not prove an allergen is absent. Do not use FoodGuard to decide whether a food is safe for someone with an allergy.</p></div></div>
            <div className="guide-next"><div><div className="section-kicker">NEXT RESEARCH MILESTONE</div><h2>Build a validated reference dataset</h2><p>Use known sample identities, controlled preparations, repeated measurements, and held-out samples. Record uncertainty rather than generating unsupported success percentages.</p></div><Database size={34} /></div>
            <footer className="page-footer"><span>FOODGUARD RESEARCH LAB</span><span>Experimental prototype · All model outputs require validation</span></footer>
          </div>
        )}
      </section>

      {cameraMode && (
        <div className="camera-backdrop">
          <div className="camera-dialog">
            <div className="camera-dialog-head"><div><span>{cameraMode === "barcode" ? "BARCODE SCANNER" : "CAMERA CAPTURE"}</span><h2>{cameraMode === "barcode" ? "Point at the product barcode" : cameraMode === "food" ? "Take a photo of the food" : "Take a photo of the test sample"}</h2></div><button className="icon-button" onClick={cancelCamera} aria-label="Close camera"><X size={20} /></button></div>
            <div className="camera-preview"><video ref={videoRef} playsInline muted autoPlay /><div className="camera-guide" /></div>
            {cameraError && <p className="inline-warning"><AlertCircle size={15} /> {cameraError}</p>}
            {cameraMode !== "barcode" && <button className="primary-button capture-button" onClick={capturePhoto}><Camera size={17} /> Capture photo</button>}
            {cameraMode === "barcode" && <p className="camera-help"><Barcode size={16} /> Hold the barcode inside the view. FoodGuard will read it automatically.</p>}
            <p className="camera-privacy">Camera access is requested by your browser. Images are only saved to the experiment when you click Save experiment.</p>
          </div>
        </div>
      )}
    </main>
  );
}

