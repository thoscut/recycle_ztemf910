# Learnings (selbstlernend)

Dieses Dokument wächst mit jedem Lauf. Format: wiederverwendbare Techniken (geräteübergreifend)
oben, dann ein Block je Gerät/Chipsatz. **Keine Secrets** (Passwörter/Hashes/Keys) – nur Fakten
und Methoden. Auch **Sackgassen** festhalten: „X probiert, ging nicht, weil …".

---

## Wiederverwendbare Techniken (geräteübergreifend)

- **⚠️ VORSICHT MOBILFUNK-VOLUMEN: Ein MiFi/Hotspot am PC zu betreiben kann das Datenvolumen
  verbrennen.** Sobald man die Netzwerkschnittstelle des Geräts hochbringt (RNDIS/USB-Tethering
  oder WLAN) UND das Gerät eine aktive Mobilfunk-Datenverbindung hat (oft per Auto-Dial), bekommt
  der Host eine Internet-Route über das Gerät. Hintergrundverkehr des Hosts (Cloud-Sync wie
  Nextcloud/OneDrive, OS-Updates, Telemetrie) fließt dann über die SIM. Beispiel aus diesem Repo:
  ~72 MiB in wenigen Minuten verbrannt, nur durch das Hochbringen von RNDIS zu Analysezwecken.
  **Regeln:** (1) Vor dem Verbinden prüfen, ob das Gerät Mobilfunk-Daten hat (`network_type`,
  `ppp_status`) und ob eine Volumengrenze besteht. (2) Direkt nach dem Hochbringen die
  Host-Route über das Gerät neutralisieren (hohe InterfaceMetric, Gateway entfernen, als
  „getaktet/metered" markieren) ODER am Gerät **Auto-Dial aus / Daten getrennt** setzen.
  (3) Nur über die **lokale** Management-IP arbeiten und den Verbrauchszähler im Blick behalten.
  (4) NIE behaupten „das war nur lokaler Verkehr", ohne den Zähler vorher/nachher zu vergleichen.
- **Chipsatz zuerst bestimmen.** Er entscheidet fast alles (OpenWrt-Target? Treiber-Blobs?
  Boot-Kette?). Aufdruck, FCC-ID, `/proc/cpuinfo`, Kernel-Banner, USB-VID/PID.
- **Signierte Boot-Kette = kein Fremd-Kernel.** Qualcomm-MDM/Snapdragon mit `tz`/`sbl`-Partitionen
  booten keine unsignierten Images → OpenWrt/pmOS meist unmöglich, egal wie viel RAM/Flash.
- **ADB über USB-Komposition.** Viele Android-/Qualcomm-basierte Geräte lassen sich per
  Hersteller-Kommando in eine USB-Komposition mit ADB schalten; `adb shell` ist dann oft direkt
  root (kein Passwort). Sauberer als Telnet-Passwörter zu raten.
- **Hersteller-Web-APIs (GoAhead/`goform` o. ä.).** Alte Router-WebUIs sind dünne Frontends über
  einer CGI-API. Login-/Set-/Get-Endpunkte aus dem mitgelieferten JS ablesen (Passwort-Kodierung,
  Feldnamen, Param-Codes). Häufig nötig: ein `Referer`-Header.
- **Config-Speicher vs. Laufzeit-Datei.** Bei vielen Geräten regeneriert ein Daemon die echten
  Configs (z. B. `hostapd.conf`) aus einem NVRAM/Config-Store. Direktes Editieren der sichtbaren
  Datei verpufft – über die Hersteller-API/den Store gehen, Änderung greift oft erst nach Reload.
- **Rechenlast in den Browser verlagern.** Statt auf dem schwachen Gerät zu rechnen: eine
  statische Seite aus dem Web-Root ausliefern, die alles (Barcode, QR, Krypto, Rendering) im
  Browser des Betrachters macht. Gerät = reiner Dateiserver. Offline-/air-gap-tauglich.
- **Deploy verifizieren per Hash.** Nach dem Kopieren die ausgelieferte Datei abrufen und per
  SHA256 gegen die lokale prüfen. Billiger Beweis, dass genau das Richtige live ist.
- **Persistenz über Reboot testen.** yaffs2/jffs2-Rootfs ist oft rw, aber manche Pfade sind
  tmpfs/volatile. Änderung machen → Reboot → nachprüfen, dass sie noch da ist.
- **Härtungs-Standardverdacht bei EOL-Firmware:** hartkodierte/Default-Root-Passwörter, offenes
  Telnet, WPA/TKIP (statt WPA2-AES), Remote-Mgmt/UPnP/DMZ an. Immer prüfen und schließen.
- **busybox `chpasswd` ohne `--md5`** speichert schwaches DES-crypt (nur 8 Zeichen wirksam).
  `--md5` (oder stärker) verwenden.

---

## Geräte

### ZTE MF910 (Qualcomm MDM9625, OpenEmbedded, Kernel 3.4) — ausführlich bearbeitet

- **Was es ist:** Akku-LTE-Hotspot, „4G Hostless Modem". WLAN Atheros AR6004 (USB, ath6kl),
  2,4 GHz single-stream, ~10 Clients. GoAhead-WebUI + `goform`-API. EOL.
- **Zugang:** WebUI-Login = Passwort **base64** an `goform LOGIN` (Referer-Header nötig).
  Root: `goform … goformId=USB_MODE_SWITCH&usb_mode=6` → ADB-Modus (RNDIS bleibt) → `adb shell`
  = root ohne Passwort. Zurück: `reboot` + virtuelle CD auswerfen für RNDIS. Reset-Knopf = Recovery.
- **Härtung:** `/etc/rcS-zte` setzte bei jedem Boot `root:zte9x15` (hartkodierte Backdoor) und
  startete `telnetd` → beide Zeilen auskommentiert, starkes Root-PW als MD5. yaffs2 ist rw,
  `/etc` persistent. Über Reboot verifiziert.
- **WLAN setzen (Falle):** `SET_WIFI_SSID2_SETTINGS` erwartet `cipher`/`m_EncrypType` als
  **Zahlencode** (TKIP=0, AES=1, mix=2), nicht als String „CCMP" → mit String kam `failure`.
  Passwort base64 in `m_WPAPSK1`. Greift erst nach WLAN-Reload/Reboot; `/etc/hostapd-wlanX.conf`
  ist nur Vorlage, live ist `/usr/zte/zte_conf/config/hostapd-wlanX.conf`.
- **Status-Felder (nach Login):** `battery_vol_percent`, `battery_charging`, `network_type`
  (`LIMITED_SERVICE_GSM` = kein Datennetz), `signalbar`, `SSID1`/`WPAPSK1`, `m_SSID`/`m_WPAPSK1`,
  `ppp_status`. Ohne Login liefert die API leer.
- **GoAhead-Eigenheiten:** altes HTTP/1.0, an dem strikte Parser (.NET) scheitern – `curl`/
  Browser-`fetch` gehen. `/` → 302 auf `/index.html`. Prüft Referer nur auf Host, nicht Pfad →
  Admin-SPA kann unter neuem Namen (`index_zte.html`) weiterlaufen, `/index.html` wird Redirect.
  Liefert `.zip` als `application/zip` (taugt als Datei-Host).
- **Sackgassen (nicht nochmal probieren):**
  - OpenWrt/postmarketOS: **kein** Target/Port, signierte Boot-Kette (tz/sbl), ath6kl-Blobs.
  - MPSK/VLAN/Gast-Isolierung: **unmöglich** – wlan0+wlan1+usb0 in einer Bridge, ein Subnetz
    192.168.25.0/24; AR6004 kann nur 2 SSIDs.
  - Passkey/WebAuthn: **unmöglich** – nur HTTP (kein Secure Context), bare IP als RP-ID unzulässig,
    kein WebAuthn-Backend.
  - 40 gleichzeitige Clients: unrealistisch (single-stream 2,4 GHz, ~10 Spec) → echter Dual-Band-AP.
  - Telnet-Standardpasswörter (leer/root/admin/zte): griffen nicht – es war die hartkodierte
    `zte9x15` aus `/etc/rcS-zte` (über ADB-Root gefunden, nicht per Brute-Force).
- **Gebaut:** Einlass-Oberfläche (PDF417-Staging-Barcode, DataWedge über generische XML-Engine,
  WLAN-QR, Live-Status), MF910 als ZIP-Host. Siehe Repo-Doku. Offen: End-to-End-Test auf echtem
  Zebra TC26/TC27.
