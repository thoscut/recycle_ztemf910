// Baut einlass.html aus einlass.src.html + pdf417_muster.txt + qrcode.bundle.js
// und testet die Engines (PDF417-Roundtrip, QR gegen Orakel, DataWedge-Roundtrip).
// Alle Pfade relativ zu dieser Datei -> aus dem Repo heraus eigenständig baubar.
//   npm install   &&   node build.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const DIR = dirname(fileURLToPath(import.meta.url));
const p = (f) => join(DIR, f);

const muster   = readFileSync(p("pdf417_muster.txt"), "utf8").replace(/\s+$/, "");
const qrbundle = readFileSync(p("qrcode.bundle.js"), "utf8");
let html = readFileSync(p("einlass.src.html"), "utf8");
if (!html.includes("__QRBUNDLE__") || !html.includes("`__MUSTER__`")) {
  console.error("FEHLER: Platzhalter __QRBUNDLE__/__MUSTER__ fehlen in einlass.src.html"); process.exit(1);
}
html = html.replace("__QRBUNDLE__", qrbundle).replace("`__MUSTER__`", "`" + muster + "`");
writeFileSync(p("einlass.html"), html);
console.log("einlass.html gebaut:", html.length, "Bytes");

// ---- Testumgebung ----
let xmldom, qrcodeLib;
try { xmldom = await import("@xmldom/xmldom"); globalThis.DOMParser = xmldom.DOMParser; }
catch { console.log("Hinweis: @xmldom/xmldom fehlt -> DataWedge-Test uebersprungen (npm install)."); }
try { qrcodeLib = (await import("qrcode")).create; } catch { /* QR-Orakel optional */ }

new Function(qrbundle)();                       // setzt globalThis.QRCreate
const QRCreate = globalThis.QRCreate;
const scriptBody = html.match(/<script>([\s\S]*?)<\/script>/)[1];
const engine = scriptBody.slice(scriptBody.indexOf("const MUSTER ="), scriptBody.indexOf("// =========== Oberfläche"));
const mod = { exports: {} };
new Function("module","crypto","CompressionStream","DecompressionStream","Blob","Response","atob","btoa",
  engine + "\n;module.exports={profilText,nutzdaten,teile,zurueck,matrix,zufallsKennung,jsTextBauen,DW_XML,ProfilFehler};")
  (mod, globalThis.crypto, CompressionStream, DecompressionStream, Blob, Response, globalThis.atob, globalThis.btoa);
const E = mod.exports;

let fehler = 0;
const ok = (name, bed) => { console.log(`  ${bed ? "OK ✓" : "FEHLER ✗"}  ${name}`); if (!bed) fehler++; };

// PDF417-Roundtrip
{
  const text = E.profilText("eventwlan", "TestPass1234", "2");
  const parts = E.teile(await E.nutzdaten(text), E.zufallsKennung());
  const mat = E.matrix(parts[0]);
  ok("PDF417-Roundtrip", (await E.zurueck(parts)) === text && mat.every(z => /^[01]+$/.test(z)));
}
// QR (gegen qrcode-Orakel, falls vorhanden)
if (qrcodeLib) {
  const esc = s => s.replace(/([\\;,:"])/g, "\\$1");
  const wifi = (s, p2) => `WIFI:S:${esc(s)};T:WPA;P:${esc(p2)};;`;
  const orow = t => { const m = qrcodeLib(t, { errorCorrectionLevel: "M" }); const n = m.modules.size, d = m.modules.data, r = [];
    for (let i = 0; i < n; i++) { let s = ""; for (let c = 0; c < n; c++) s += d[i*n+c] ? "1" : "0"; r.push(s); } return r; };
  let same = true;
  for (const [s, pw] of [["eventwlan","GeheimesPasswort1"], ["x","12345678"]]) {
    const t = wifi(s, pw), mine = QRCreate(t, "M"), o = orow(t);
    if (!(mine.rows.length === o.length && mine.rows.every((r, i) => r === o[i]))) same = false;
  }
  ok("QR == qrcode-Orakel", same);
} else {
  const q = QRCreate("WIFI:S:x;T:WPA;P:12345678;;", "M");
  ok("QR strukturell gueltig", q.size > 0 && q.rows.length === q.size && q.rows.every(r => /^[01]+$/.test(r) && r.length === q.size));
}
// DataWedge (generische Engine) — Roundtrip; Python-Paritaet optional
if (globalThis.DOMParser) {
  const url = "http://192.168.25.1/profil.zip";
  const text = E.jsTextBauen(E.DW_XML.replace(/TODO/g, url), () => "");
  const parts = E.teile(await E.nutzdaten(text), E.zufallsKennung());
  ok("DataWedge-Pipeline-Roundtrip", (await E.zurueck(parts)) === text);
  try {
    const oracle = JSON.parse(readFileSync(p("oracle_out.json"), "utf8")).datawedge;
    if (oracle) ok("DataWedge == Python-Orakel", E.jsTextBauen(E.DW_XML.replace(/TODO/g, "http://192.168.25.1/dwprofile_pretixEMC.zip"), () => "") === oracle);
  } catch { /* oracle_out.json optional (braucht das stagenow-Projekt) */ }
}

console.log(fehler ? `\n${fehler} Test(s) fehlgeschlagen.` : "\nAlle Tests OK.");
process.exit(fehler ? 1 : 0);
