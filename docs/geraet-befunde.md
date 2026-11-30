# Geräte-Befunde: ZTE MF910

Nachschlagewerk zu Hardware, Firmware, Netz, Flash und der `goform`-Web-API. Alle Werte stammen
aus der direkten Analyse per ADB-Root und der Web-API (Firmware `BD_MF910V1.0.0B03`, O2 DE).
Verwandte ZTE/MDM9x15-MiFis verhalten sich oft ähnlich, aber nicht identisch.

## Hardware & OS

- **SoC:** Qualcomm **MDM9625** — ein LTE-*Modem*-Chip, kein Router-SoC. Vermarktung: „4G Hostless Modem".
- **OS:** OpenEmbedded Linux, Qualcomm-Release `AU_LINUX_BASE_KIWI_TARGET_ALL.03.02.495`.
- **Kernel:** 3.4.0 (2014-05-30), ARMv7. **Userland:** BusyBox 1.18.5 + Qualcomm-Daemons
  (`qmuxd`, `netmgrd`, `QCMAP_ConnectionManager`, `diag`). **Kein Paketmanager** (kein opkg/ipkg).
- **WLAN:** Atheros **AR6004** über USB (`ath6kl_usb`/`ath6kl_core`, cfg80211), **hostapd v2.0-devel**.
  Single-Stream **2,4 GHz**, 802.11n. Hersteller-Angabe: „bis zu 10 Nutzer".
- **Web-Stack:** `zte_topsw_goahead` (GoAhead-Webs 2.5.0) auf Port 80, `goform`-CGI-API,
  `dnsmasq` (Port 53). Zusätzliche Kernelmodule: `turbo_nat`, `http_redirect`, `zte_check_privateip`.

## Speicher

- **RAM:** ~153 MB gesamt (~99 MB frei).
- **NAND:** ~512 MB gesamt (`/proc/mtd`), Großteil Modem/System/Recovery/Cache.
- **Nutzbare yaffs2-Partitionen (rw):**

  | Mount | Größe | frei |
  |---|---|---|
  | `/` (Root-FS) | 38 MB | ~16 MB |
  | `/usr` | 81 MB | ~15 MB |
  | `/usr/zte_web` (Web-Root) | 21 MB | ~11,5 MB |
  | `/cache` | 44 MB | ~41 MB |

  `/etc` liegt auf `/` (persistent, **nicht** tmpfs). Boot-Einstieg: `/etc/inittab` →
  `sh /etc/rcS-zte`.

## Netz-Topologie (wichtig)

Alle Zugänge hängen in **einer** Layer-2-Bridge auf **einem** Subnetz:

```
bridge0  (192.168.25.1, 255.255.255.0, DHCP .100–.200)
 ├─ wlan0   Haupt-WLAN  (SSID1)
 ├─ wlan1   zweites WLAN (m_SSID / „Gast")
 └─ usb0    USB-Tethering (RNDIS)
```

Folgen:
- **Keine Isolierung** zwischen Haupt-WLAN, zweitem WLAN und USB — alle sehen sich gegenseitig.
- Nur **2 SSIDs** möglich (AR6004). **Kein VLAN, kein MPSK.**
- Dienste binden auf `0.0.0.0` → über alle Interfaces erreichbar.

## Flash-Layout (`/proc/mtd`, Auszug)

Signierte Boot-Kette `sbl`/`mibib`/`tz`/`rpm`/`mba`, Modem `qdsp`/`adsp`, dann
`apps`/`system`/`userdata`/`recovery` (yaffs2) sowie FOTA-Partitionen (`fota`, `bspfota`).
Die signierte Kette ist der Grund, warum **unsignierte Kernel/Fremd-OS nicht booten**.

## Dienste / offene Ports (Normalbetrieb)

| Port | Dienst | Hinweis |
|---|---|---|
| 80 | GoAhead (`zte_topsw_goahead`) | WebUI + goform-API, läuft als **root** |
| 53 | dnsmasq | DNS-Weiterleiter |
| 23 | telnetd | **war offen** → abgeschaltet (siehe Härtung) |
| 22 | dropbear (SSH) | nur im **Debug/ADB-Modus** offen, im Normalmodus zu |

## `goform`-API-Spickzettel

Basis: `http://192.168.25.1/goform/`. Lesen: `goform_get_cmd_process`, Schreiben:
`goform_set_cmd_process`. **Jede Anfrage braucht einen `Referer`-Header** auf denselben Host
(beliebiger Pfad); ohne Referer liefert die API leere Werte. Der Server spricht ein altes
HTTP/1.0, an dem strikte Parser (z. B. .NET) scheitern — `curl`/Browser-`fetch` funktionieren.

**Login** (Passwort **base64**-kodiert, Feld `PASSWORD_ENCODE` ist zur Laufzeit aktiv):
```
POST goform_set_cmd_process   isTest=false&goformId=LOGIN&password=<base64(pw)>
# result "0"/"4" = ok, "1" = fail, "3" = falsches Passwort
```

**Mehrere Felder lesen:**
```
GET goform_get_cmd_process?isTest=false&multi_data=1&cmd=SSID1,battery_vol_percent,network_type,...
```

**Nützliche Felder** (Auswahl): `wa_inner_version`, `web_version`, `hardware_version`,
`network_type` (`LIMITED_SERVICE_GSM` = kein Datennetz), `network_provider`, `signalbar`,
`battery_vol_percent`, `battery_charging`, `ppp_status`, `SSID1`/`WPAPSK1` (Haupt-WLAN,
Passwort im Klartext nach Login), `m_SSID`/`m_WPAPSK1` (zweites WLAN), `m_ssid_enable`,
`AuthMode`/`EncrypType`, `RemoteManagement`, `upnpEnabled`, `PortForwardEnable`.

**Zweites WLAN setzen** (`SET_WIFI_SSID2_SETTINGS`): Stolperfalle — `cipher` und `m_EncrypType`
sind **Zahlencodes** (TKIP=`0`, **AES=`1`**, gemischt=`2`), *nicht* Strings wie „CCMP". Passwort
als base64 in `m_WPAPSK1`.
```
isTest=false&goformId=SET_WIFI_SSID2_SETTINGS
 &m_SSID=<ssid>&m_HideSSID=0&m_MAX_Access_num=10
 &m_AuthMode=WPA2PSK&cipher=1&m_EncrypType=1&m_WPAPSK1=<base64(pw)>
```
Änderung landet im persistenten Config-Speicher, greift am Funk aber **erst nach
WLAN-Reload/Reboot** (der Daemon regeneriert dann `/usr/zte/zte_conf/config/hostapd-wlanX.conf`;
`/etc/hostapd-wlanX.conf` ist nur eine **Vorlage**).

**USB-Modus / ADB** (post-auth): `goformId=USB_MODE_SWITCH&usb_mode=6` → siehe
[root-und-haertung.md](root-und-haertung.md).

## Firmware-Update / Alternativen — kurz

- **Stock-FOTA** nur über signierte ZTE-`.bin`; Gerät ist EOL, braucht aktive Datenverbindung
  für den Check. Fremd-/Regionalfirmware = Brick-Gefahr.
- **OpenWrt/postmarketOS:** nicht machbar (kein Target, signierte Boot-Kette, ath6kl-Blobs).
- **Vorhandene Firmware anpassen:** geht (yaffs2 rw) — Skripte/Configs/Web-Dateien.
