// Generische StageNow-Profil-Engine (JS-Format), portiert aus make_barcodes.py
// (js_text_bauen / _js_objekt / _js_wert). Nutzt globales DOMParser
// (Browser nativ; im Node-Test via @xmldom gesetzt).
"use strict";
class ProfilFehler extends Error {}

const JS_WIFI_PARM = {
  UseRegulatory:"1", UseDiagnosticOptions:"19", UseAdvancedOptions:"11",
  NetworkAction:"48", UseHotspotOptions:"125",
  WiFiAction:"8", WifiVerbose:"9", WifiWakeup:"10",
  SSID:"49", SecurityMode:"50", WPAModePersonal:"53",
  UseDHCP:"97", UseProxy:"104",
  KeyType:"82", ProtectKey:"83", PassphraseWPAEncrypted:"89",
};
const JS_WIFI_GRUPPE = { "System":"24", "network-profile":"0", "key-details":"176" };
const GEHEIM = new Set(["PassphraseWPAEncrypted"]);
const VERSCHLUESSELT = "&#1272&#127";

function kinderElemente(knoten){
  const aus = [];
  for (const k of knoten.childNodes || []) if (k.nodeType === 1) aus.push(k);
  return aus;
}
function alleParm(knoten){
  // Nachfahren-<parm> in Dokumentreihenfolge (wie ElementTree.iter("parm"))
  return Array.from(knoten.getElementsByTagName("parm"));
}

function jsWert(typ, parm, geheim){
  const name = parm.getAttribute("name");
  let wert = parm.getAttribute("value"); if (wert == null) wert = "";
  if (wert.includes("TODO")) throw new ProfilFehler(`${typ}.${name}: Wert enthält noch 'TODO'.`);
  if (GEHEIM.has(name) || wert.startsWith(VERSCHLUESSELT)) wert = geheim(typ, name);
  const asciiOk = /^[\x00-\x7f]*$/.test(wert);
  const strafe = /["'\\]/.test(wert) || Array.from(wert).some(z => z.charCodeAt(0) < 0x20);
  if (!wert || !asciiOk || strafe)
    throw new ProfilFehler(`${typ}.${name}: leer oder mit Zeichen, deren Schreibweise im JS-Format nicht belegt ist (Anführungszeichen, Apostroph, Rückstrich, Nicht-ASCII).`);
  return wert;
}

function jsObjekt(knoten, typ, geheim){
  const teile = [];
  for (const kind of kinderElemente(knoten)) {
    if (kind.tagName !== "parm") continue;
    const name = kind.getAttribute("name");
    if (!(name in JS_WIFI_PARM)) throw new ProfilFehler(`${typ}: Parameter '${name}' ist für JS nicht belegt.`);
    teile.push(`"${JS_WIFI_PARM[name]}":"${jsWert(typ, kind, geheim)}"`);
  }
  for (const kind of kinderElemente(knoten)) {
    if (kind.tagName !== "characteristic") continue;
    const gruppe = kind.getAttribute("type");
    if (!(gruppe in JS_WIFI_GRUPPE)) throw new ProfilFehler(`${typ}: Gruppe '${gruppe}' ist für JS nicht belegt.`);
    teile.push(`"${JS_WIFI_GRUPPE[gruppe]}":${jsObjekt(kind, typ, geheim)}`);
  }
  return "{" + teile.join(",") + "}";
}

function gleicheMenge(a, b){
  if (a.size !== b.size) return false;
  for (const x of a) if (!b.has(x)) return false;
  return true;
}

function jsTextBauen(xmlText, geheim){
  const doc = new DOMParser().parseFromString(xmlText.replace(/^\uFEFF/, ""), "application/xml");
  const wurzel = doc.documentElement;
  if (!wurzel || wurzel.tagName !== "wap-provisioningdoc")
    throw new ProfilFehler("Wurzelelement muss <wap-provisioningdoc> sein (oder XML ungültig).");
  const aus = [];
  for (const bereich of kinderElemente(wurzel)) {
    if (bereich.tagName !== "characteristic")
      throw new ProfilFehler("Unterhalb der Wurzel sind nur <characteristic> erlaubt.");
    const typ = bereich.getAttribute("type");
    if (typ === "Wi-Fi") {
      aus.push(`zh("${typ}",'{"zd":${jsObjekt(bereich, typ, geheim)}}');`);
      continue;
    }
    const werte = alleParm(bereich).map(p => [p.getAttribute("name"), jsWert(typ, p, geheim)]);
    const w = Object.fromEntries(werte);
    if (typ === "DataWedgeMgr") {
      const erlaubt = new Set(["ConfigurationFile","AutoImporting","ApiImport"]);
      const fremd = Object.keys(w).filter(n => !erlaubt.has(n));
      if (fremd.length) throw new ProfilFehler(`DataWedgeMgr: ${fremd.join(", ")} für JS nicht belegt.`);
      const daten = werte.map(([n,v]) => `"${n}":"${v}"`).join(",");
      aus.push(`zvahandler('{"metainfo":{"package":"com.symbol.datawedge","tlc":"DataWedgeMgr"},"zvadata":{${daten}}}');`);
    } else if (typ === "FileMgr") {
      const keys = new Set(Object.keys(w));
      const need = new Set(["FileAction","ArchiveTargetPathAndFolderName","ArchiveSourceURI"]);
      if (!gleicheMenge(keys, need) || w.FileAction !== "9")
        throw new ProfilFehler("FileMgr: für JS ist nur FileAction 9 mit Archiv-Quelle und -Zielordner belegt.");
      aus.push(`downloadAndExtract("${w.ArchiveSourceURI}","${w.ArchiveTargetPathAndFolderName}");`);
    } else if (typ === "Intent") {
      if (w.Action !== "Broadcast") throw new ProfilFehler("Intent: für JS ist nur Action=Broadcast belegt.");
      const zeilen = ["var jsi=createIntent();"];
      for (const n of ["ActionName","Package","Class","Category"]) if (n in w) zeilen.push(`jsi.${n}="${w[n]}";`);
      for (const vorsilbe of ["Extra","Extra1"]) {
        if (!((vorsilbe+"Name") in w)) continue;
        const art = {string:"putExtraString", boolean:"putExtraBoolean"}[w[vorsilbe+"Type"]];
        if (!art || !((vorsilbe+"Value") in w))
          throw new ProfilFehler(`Intent: ${vorsilbe} braucht Typ string oder boolean und einen Wert (anderes ist für JS nicht belegt).`);
        zeilen.push(`jsi.${art}("${w[vorsilbe+"Name"]}","${w[vorsilbe+"Value"]}");`);
      }
      const bekannt = new Set(["Action","ActionName","Package","Class","Category",
        "ExtraName","ExtraType","ExtraValue","Extra1Name","Extra1Type","Extra1Value"]);
      const unbek = Object.keys(w).filter(n => !bekannt.has(n));
      if (unbek.length) throw new ProfilFehler(`Intent: ${unbek.join(", ")} für JS nicht belegt.`);
      aus.push("(function(){" + zeilen.join("") + "sendBroadcast(jsi)})();");
    } else {
      throw new ProfilFehler(`Bereich '${typ}' ist für JS nicht belegt.`);
    }
  }
  return aus.join("");
}

if (typeof module !== "undefined") module.exports = { jsTextBauen, ProfilFehler };
