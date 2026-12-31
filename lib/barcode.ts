/** Checks a barcode's built-in check digit. Returns the 13-digit form, or null when it can't be right. */
export function checkCode(input: string): string | null {
  const d = input.replace(/\D/g, "");
  if (![8, 12, 13, 14].includes(d.length)) return null;
  let sum = 0;
  [...d].reverse().forEach((c, i) => { if (i) sum += Number(c) * (i % 2 ? 3 : 1); });
  if ((10 - (sum % 10)) % 10 !== Number(d.at(-1))) return null;
  return d.length === 12 ? "0" + d : d;
}
/** Short UPC-E barcodes (on small packages) to the full number. */
export function expandUpcE(e: string): string | null {
  if (!/^\d{8}$/.test(e)) return null;
  const [n, a, b, c, d, f, g, k] = [...e] as [string, string, string, string, string, string, string, string];
  return checkCode(
    Number(g) < 3 ? n + a + b + g + "0000" + c + d + f + k
      : g === "3" ? n + a + b + c + "00000" + d + f + k
      : g === "4" ? n + a + b + c + d + "00000" + f + k
      : n + a + b + c + d + f + "0000" + g + k);
}
interface ZBarSymbol { typeName: string; decode(): string }
declare global { interface Window { zbarWasm?: { scanImageData(d: ImageData): Promise<ZBarSymbol[]> } } }
let loading: Promise<void> | null = null;
export function loadScanner(): Promise<void> {
  if (window.zbarWasm) return Promise.resolve();
  return (loading ??= new Promise((ok, no) => {
    const s = document.createElement("script");
    s.src = "/vendor/zbar.js"; s.onload = () => ok();
    s.onerror = () => { loading = null; s.remove(); no(new Error("The barcode reader didn't load. Check your internet, or type the number.")); };
    document.head.append(s);
  }));
}
export async function readImageData(d: ImageData): Promise<string | null> {
  await loadScanner();
  for (const s of await window.zbarWasm!.scanImageData(d)) {
    const t = s.decode(), code = /UPCE/.test(s.typeName) ? expandUpcE(t) : /EAN|UPC|ISBN/.test(s.typeName) ? checkCode(t) : null;
    if (code) return code;
  }
  return null;
}
