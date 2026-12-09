# ZTE MF910 — Erkenntnisse & Einlass-Toolkit

Wiederverwendbares Wissens- und Werkzeug-Repo rund um den **ZTE MF910** LTE-Hotspot
(und verwandte ZTE/MDM9x25-MiFis):

1. **Geräte-Erkenntnisse** — Hardware, Firmware, Root-Zugang und Sicherheits-Härtung als
   nachvollziehbare Referenz und Playbook (nicht an ein einzelnes Gerät gebunden).
2. **Einlass-Toolkit** — eine anpassbare Web-Oberfläche, die Zebra **TC26/TC27**-Scanner per
   Barcode einrichtet (WLAN + DataWedge) und als lokaler Datei-Host dient. Gedacht für
   Ticket-Einlass mit pretixSCAN, aber auf beliebige SSID/Profile umstellbar.

Die Barcode- und QR-Erzeugung läuft vollständig im Browser; die Seite lädt nichts nach und
fragt höchstens das Gerät selbst ab. Alles ist offline- und air-gap-tauglich.

Stand: 2026-11-30.

## Schnellnavigation

- **[docs/geraet-befunde.md](docs/geraet-befunde.md)** — Hardware/Firmware/Netz/Flash, der
  `goform`-API-Spickzettel und alles Nicht-Offensichtliche (zum Nachschlagen).
- **[docs/root-und-haertung.md](docs/root-und-haertung.md)** — Root-Zugang (ADB über
  `usb_mode=6`) und die Härtungs-Schritte als reproduzierbares Playbook.
- **[docs/einlass-ui.md](docs/einlass-ui.md)** — die Einlass-Oberfläche: Funktionen, **Anpassen**
  (eigene SSID/DataWedge-Profile), Build und Deploy.

## Gerät auf einen Blick

| | |
|---|---|
| Modell / HW | ZTE MF910, HW `MF910-1.0.0`, Qualcomm **MDM9625** („4G Hostless Modem") |
| Firmware | `BD_MF910V1.0.0B03` / `WEB_O2DEUMF910V1.0.0B03` (O2 DE), **End-of-Life** |
| OS | OpenEmbedded Linux, Kernel **3.4.0** (2014), BusyBox 1.18.5, ARMv7 |
| WLAN | Atheros **AR6004** (USB, `ath6kl`), hostapd 2.0-devel, 2,4 GHz single-stream 802.11n |
| Web | GoAhead-Webs 2.5.0 + `goform`-API + `zte_topsw`-Daemon |
| RAM / Flash | ~153 MB RAM (~99 frei) · NAND ~512 MB (yaffs2; `/usr/zte_web` ~11,5 MB frei) |

## Einlass-Toolkit (`einlass/`)

| Datei | Zweck |
|---|---|
| `einlass.html` | Fertige, selbst-enthaltene Oberfläche (deploy nach `/usr/zte_web/web/`). |
| `einlass.src.html` | Quelle mit Platzhaltern `__MUSTER__` (PDF417-Tabelle) und `__QRBUNDLE__`. |
| `generic_engine.js` | Generische StageNow-Profil-Engine (XML → „js"-Barcode-Text), **byteidentisch gegen Python verifiziert**. |
| `build.mjs` | Baut `einlass.html` aus der Quelle und testet PDF417/QR/DataWedge gegen Orakel (Node). |
| `oracle_profiles.py` | Erzeugt den Python-Referenztext (Parität). |
| `qrcode.bundle.js` | Gebündelte QR-Lib (`qrcode` 1.5.4, MIT). |
| `index_redirect.html` | Leitet `/` auf `einlass.html`; die ZTE-Admin-UI bleibt unter `/index_zte.html`. |

Die Oberfläche bietet: Ablaufhinweis, Live-Gerätestatus (Operator-Login) mit „aktuelle
WLAN-Daten übernehmen", **① WLAN** (PDF417-Staging-Barcode), **② DataWedge** (lädt ein Profil
vom Gerät), **WLAN-QR** (Beitritts-QR). Anpassen und Deployen: [docs/einlass-ui.md](docs/einlass-ui.md).

## Was gemacht wurde (an unserem Gerät)

- Root-Backdoor (`root:zte9x15`, bei jedem Boot gesetzt) entschärft, **Telnet dauerhaft aus**,
  starkes Root-Passwort, Gäste-WLAN auf **WPA2-AES** gehärtet — über Reboots verifiziert.
- Einlass-UI + DataWedge-Engine gebaut, Gerät als ZIP-Host eingerichtet.

## Wichtige Einschränkungen (geklärt — gilt für dieses Geräte-/Chip-Niveau)

- **Kein OpenWrt / postmarketOS**: MDM9625 ist kein Target, signierte Boot-Kette lehnt
  unsignierte Kernel ab, WLAN hängt an ath6kl-Blobs — kein Community-Port.
- **Kein MPSK / VLAN**: wlan0 + wlan1 + usb0 in **einer** Bridge / **einem** Subnetz
  (192.168.25.0/24); AR6004 kann nur 2 SSIDs, keine Isolierung.
- **~10 Clients** zuverlässig (2,4 GHz single-stream). Mehr (z. B. 40) → echter Dual-Band-AP.
- **Kein Passkey/WebAuthn** auf dem Gerät (nur HTTP, bare IP als RP-ID unzulässig, kein Backend).

## Sicherheitshinweise

- EOL-Gerät — keine Hersteller-Fixes mehr. WebUI **nie** aus dem Internet erreichbar machen
  (kein Portforwarding/DMZ auf 80/23).
- Passwörter, `/etc/shadow`-Backups, Cookies gehören **nicht** ins Repo (siehe `.gitignore`).
- Root-Eingriffe am eigenen Gerät; der Reset-Knopf (neben dem SIM-Slot) stellt den
  Auslieferungszustand wieder her.

## Lizenz / Herkunft

- Eigener Code dieses Repos: **MIT** (siehe `LICENSE`).
- `qrcode.bundle.js`: qrcode 1.5.4 (MIT).
- Die PDF417-Mustertabelle (im Build eingesetzt) stammt aus zxing-cpp (Apache-2.0).
- Die Staging-Engine ist aus dem separaten `stagenow`-Projekt portiert; das konkrete
  DataWedge-Profil-ZIP gehört dorthin und ist hier bewusst nicht enthalten.
