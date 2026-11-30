# Root-Zugang & Härtung (Playbook)

Reproduzierbare Schritte für ein ZTE MF910 dieser Firmware-Familie. **Nur am eigenen Gerät.**
Der Reset-Knopf neben dem SIM-Slot stellt den Auslieferungszustand wieder her.

## 1. Root-Shell holen (ADB über USB-Modus 6)

Der dokumentierte, passwortfreie Weg (kein Telnet-Passwort nötig):

1. Gerät per USB anschließen. Es meldet sich erst als CD-ROM; **virtuelles CD-Laufwerk
   auswerfen** → es schaltet auf RNDIS-Netzwerk (`192.168.25.1`).
2. An der WebUI anmelden (siehe goform-Login in [geraet-befunde.md](geraet-befunde.md)).
3. USB-Komposition auf ADB umschalten:
   ```
   GET http://192.168.25.1/goform/goform_set_cmd_process?goformId=USB_MODE_SWITCH&usb_mode=6
       (Header: Referer: http://192.168.25.1/index.html)      → {"result":"success"}
   ```
   Das RNDIS-Interface **bleibt** erhalten (Composite PID_1404), zusätzlich erscheint ADB.
4. `adb devices` → Gerät sichtbar; `adb shell` landet direkt als **root** (uid 0, kein Passwort).

**Zurück in den Normalmodus:** `adb shell reboot`. Nach dem Boot das virtuelle CD-Laufwerk
wieder auswerfen, um RNDIS/WebUI zu bekommen. Im Normalmodus ist der Debug-SSH (Port 22) zu.

> Hinweis: Jede Web-Datei-Änderung (z. B. Deploy der Einlass-Seite) braucht diesen ADB-Modus,
> da nur so in `/usr/zte_web/web/` geschrieben werden kann (GoAhead läuft als root, liest die Dateien).

## 2. Gefundene Schwachstellen

- **Hartkodierte Root-Backdoor:** `/etc/rcS-zte` enthält eine Funktion, die bei **jedem Boot**
  `root:zte9x15` setzt (`chpasswd`). Dieses Passwort ist für diese ZTE-9x15-Generation öffentlich.
- **Telnet (Port 23):** wird in `/etc/rcS-zte` unmittelbar danach unbedingt gestartet (`telnetd`),
  unverschlüsselt, über alle Interfaces. Zusammen mit `zte9x15` = Root-Login für jeden im WLAN.

## 3. Härtung (persistent, yaffs2 ist beschreibbar)

Immer zuerst sichern und auf den PC ziehen:
```sh
cp -a /etc/rcS-zte /etc/rcS-zte.bak
cp -a /etc/shadow  /etc/shadow.bak
# adb pull /etc/rcS-zte ... ; adb pull /etc/shadow ...   (lokal, NICHT ins Repo)
```

Backdoor-Reset und Telnet-Autostart abschalten (zeilengenau, Anker auf ganze Zeilen):
```sh
sed -i 's/^telnetd$/#telnetd  # disabled (insecure cleartext)/' /etc/rcS-zte
sed -i 's/^set_passwd$/#set_passwd  # disabled: stop resetting root to hardcoded zte9x15/' /etc/rcS-zte
```

Starkes Root-Passwort als **MD5** (`$1$`) setzen (busybox: `--md5`; sonst speichert es schwaches
DES-crypt, das nur 8 Zeichen auswertet):
```sh
echo 'root:<STARKES-PASSWORT>' | chpasswd --md5
```

Laufenden telnetd sofort beenden (ohne Reboot):
```sh
killall telnetd
```

Kontrolle: `netstat -ltn` — Port 23 darf nicht mehr lauschen. Nach einem Reboot erneut prüfen
(die Änderungen überleben den Boot, weil `/etc` persistent ist).

## 4. WLAN härten

- Haupt- und zweites WLAN auf **WPA2-AES** stellen (kein gemischtes WPA/WPA2 → kein schwaches
  TKIP). Über die WebUI oder goform `SET_WIFI_SSID2_SETTINGS` (Zahlencode-Falle beachten, siehe
  [geraet-befunde.md](geraet-befunde.md)). Greift erst nach WLAN-Reload/Reboot.
- WPS, Remote-Management, UPnP, Portweiterleitung und DMZ aus (beim Testgerät waren sie bereits aus).

## 5. Restrisiko

- EOL-Gerät: keine weiteren Hersteller-Fixes. WebUI nie ins Internet exponieren.
- Mit starkem WLAN-Passwort + WPS aus ist der Debug-/Root-Weg von außen nicht trivial erreichbar;
  Telnet-Abschaltung und starkes Root-Passwort sind Defense-in-Depth.
