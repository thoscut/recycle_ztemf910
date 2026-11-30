# Einlass-UI: Funktionen, Anpassen, Build, Deploy

Die Oberfläche (`einlass/einlass.html`) wird vom MF910 selbst ausgeliefert und im Browser eines
Helfer-Geräts geöffnet. **Alle Barcodes/QR werden im Browser erzeugt** — das Gerät liefert nur
statische Dateien. Nichts wird nachgeladen; es werden höchstens Statusdaten vom MF910 abgefragt.

## Funktionen

- **Ablaufhinweis** „in 3 Schritten" (① WLAN → pretixSCAN verbinden → ② DataWedge).
- **Gerätestatus** (einklappbar): Operator-Login mit dem Geräte-Passwort (base64 → goform),
  zeigt Akku/Netz/Signal/Datenverbindung/SSID, Poll alle 5 s. Nach Login je Tab **„📶 Übernehmen"**
  — holt die **aktuellen** WLAN-Daten (Haupt- oder zweites WLAN) vom Gerät und erzeugt den Code.
- **Tab ① WLAN (Scanner):** PDF417-Staging-Barcode. Der Zebra-Staging-Client scannt ihn vom
  Bildschirm → das Gerät übernimmt das WLAN automatisch.
- **Tab ② DataWedge:** generische Profil-Engine; Barcode löscht alte Profile und lädt ein
  DataWedge-Profil per `downloadAndExtract(<ZIP-URL>, autoimport)` — die ZIP liefert der MF910.
- **Tab WLAN-QR:** Standard-`WIFI:`-QR für Helfer-Handys.

## Anpassen (wiederverwendbar für andere Events/Geräte)

- **Standard-SSID** der Eingabefelder: in `einlass.src.html` die beiden `value="…"` der SSID-Felder
  ändern (oder die Felder einfach vor Ort ausfüllen).
- **DataWedge-Profil:** die Konstante `DW_XML` in `einlass.src.html` ersetzen. Jede
  `<wap-provisioningdoc>`-XML im StageNow-Aufbau geht, solange nur die belegten Bereiche genutzt
  werden: `Intent` (Action=Broadcast), `FileMgr` (FileAction 9), `DataWedgeMgr`, `Wi-Fi`.
  Die Engine (`generic_engine.js` / im Build eingebettet) erzeugt daraus den „js"-Barcode-Text —
  **byteidentisch** zum Python-Generator des stagenow-Projekts (per Paritätstest geprüft).
- **ZIP-Adresse:** Default `http://192.168.25.1/dwprofile_pretixEMC.zip` im Feld (editierbar).
  Die ZIP muss vom Scanner erreichbar sein (gleiches WLAN/Subnetz).

## Build

```sh
cd einlass
npm install          # @xmldom/xmldom + qrcode (nur für Build/Tests)
node build.mjs       # erzeugt einlass.html aus einlass.src.html + pdf417_muster.txt + qrcode.bundle.js
```
`build.mjs` testet PDF417-Roundtrip, QR gegen das `qrcode`-Orakel und den DataWedge-Roundtrip.
Die optionale **Python-Parität** (`oracle_out.json`) braucht das separate stagenow-Projekt.

Die QR-Lib neu bündeln (falls nötig): `esbuild entry.mjs --bundle --minify --format=iife
--platform=browser` mit `import { create } from "qrcode/lib/core/qrcode.js"`, der eine
`globalThis.QRCreate`-Funktion setzt (Matrix als Zeilen aus 0/1).

## Deploy auf den MF910

Dateischreiben braucht Root über den ADB-Modus (siehe
[root-und-haertung.md](root-und-haertung.md)):

```sh
# im ADB-Modus (usb_mode=6):
adb push einlass.html                 /usr/zte_web/web/einlass.html
adb push index_redirect.html          /usr/zte_web/web/index.html      # / -> Einlass
adb shell 'cd /usr/zte_web/web; [ -f index_zte.html ] || cp index.html.orig index_zte.html'
adb push <profil>.zip                 /usr/zte_web/web/<profil>.zip    # ZIP-Host
adb shell 'chmod 644 /usr/zte_web/web/einlass.html /usr/zte_web/web/index.html /usr/zte_web/web/*.zip'
adb shell reboot                       # Normalmodus; danach virtuelle CD auswerfen -> RNDIS
```

> Vor dem Ersetzen von `index.html` die Original-Admin-SPA sichern (`cp index.html index_zte.html`).
> `index_redirect.html` verweist auf `/index_zte.html`, damit die ZTE-Admin-UI erreichbar bleibt.
> GoAhead braucht nur einen `Referer`-Header, keinen festen Pfad — die Admin-UI funktioniert
> unter neuem Namen weiter.

## Verifizieren

- **Hash-Vergleich** nach dem Push: ausgelieferte Datei (`curl http://192.168.25.1/einlass.html`)
  gegen die lokale `einlass.html`.
- ZIP: `curl -o - .../profil.zip | sha256` gegen das Original; Content-Type `application/zip`.
- Nach Reboot: Telnet(23) zu, Seite + ZIP erreichbar, Normalmodus.
- **Ehrliche Grenze:** Die Barcode-Erzeugung ist verifiziert; der **End-to-End-Durchlauf auf
  einem echten TC26/27** (ob der StageNow-Client den „js"-`downloadAndExtract`/Autoimport ausführt)
  ist der Gerätetest, den der Nutzer fahren muss.
