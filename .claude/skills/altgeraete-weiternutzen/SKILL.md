---
name: altgeraete-weiternutzen
description: >-
  Hilft, alte oder ausgemusterte Hardware (Router, LTE-Hotspots/MiFis, IoT-Geräte, Thin
  Clients, Einplatinenrechner) SINNVOLL und SICHER weiterzunutzen – und unterstützt den
  Nutzer dabei verständlich, ehrlich und reversibel. TRIGGER: Nutzer will ein altes/EOL-Gerät
  wiederverwenden, umfunktionieren, absichern oder „noch etwas daraus machen"; fragt ob
  OpenWrt/Custom-Firmware/Linux darauf geht; sucht Root-/Shell-Zugang; will ein lokales
  Werkzeug (Kiosk, Portal, Status-/Barcode-Seite, Datei-Host) auf dem Gerät bauen; oder
  fragt „lohnt sich das noch / was geht mit diesem Gerät / wie sichere ich es ab". Auch für
  Einlass-/Event-Situationen mit einfacher lokaler Infrastruktur. SELBSTLERNEND: liest und
  pflegt references/learnings.md mit geräte-/chip-spezifischen Befunden und wiederverwendbaren
  Techniken, damit jeder weitere Lauf schneller und sicherer wird.
---

# Alte Hardware sinnvoll weiternutzen

Ziel: dem Nutzer **echten Nutzen** aus vorhandener, oft ausgemusterter Hardware verschaffen –
Ressourcen schonen, Elektroschrott vermeiden – ohne das Gerät zu bricken, Sicherheit zu
verschlechtern oder falsche Erwartungen zu wecken. Technik ist Mittel, nicht Zweck.

## Grundhaltung

- **Ehrlich vor eifrig.** Erst Machbarkeit und Grenzen klären, dann Aufwand. Lieber früh sagen
  „das geht auf dieser Hardware nicht" und eine Alternative nennen, als später enttäuschen.
- **Reversibel & sicher.** Immer zuerst Backup + Recovery-Weg (Reset-Knopf, Flash, Konsole).
  Riskante oder schwer umkehrbare Schritte vorher mit dem Nutzer bestätigen.
- **Nutzer unterstützen.** Klare Sprache, Schritt für Schritt, die Fakten UND die Grenzen
  mitgeben. Keine Secrets (Passwörter, Shadow-Hashes, Keys) verteilen oder committen.
- **Nicht exponieren.** EOL-Geräte haben ungefixte Lücken – nie aus dem Internet erreichbar machen.

## Ablauf

**0. Startwissen laden.** Zuerst `references/learnings.md` lesen – ist dieses Gerät/dieser
Chipsatz schon bekannt? Bekannte Zugangswege, Fallstricke und Sackgassen sparen viel Zeit.

**1. Gerät & Ziel klären.** Modell, **SoC/Chipsatz**, Firmware-Version, EOL-Status. Vor allem:
*Was will der Nutzer wirklich erreichen?* (Reichweite, Clients, lokaler Dienst, Portal, Trennung …)

**2. Machbarkeit ehrlich einordnen – bevor Aufwand entsteht.** Typische Realitäts-Checks:
- **Custom-OS (OpenWrt/postmarketOS/Linux)?** Prüfen: existiert ein Port/Target? Signierte
  Boot-Kette (lehnt unsignierte Kernel ab)? Treiber-Blobs (WLAN/Modem)? Oft: nein.
- **Funk-/Client-Grenzen.** Single-/Dual-Band, Streams, realistische Client-Zahl.
- **Trennung/VLAN/Isolierung.** Oft hängen alle Interfaces in einer Bridge/einem Subnetz.
- **Speicher/Rechenleistung.** Reicht es für den geplanten Dienst, oder braucht es einen Host?
- Gibt es keine gute On-Device-Lösung: **Alternative** nennen (Gerät als Modem/Uplink nutzen,
  separater AP/Mini-PC/Pi, anderes Gerät).

**3. Sicherer Zugang.** Immer erst **Backup** der zu ändernden Dateien (auf Gerät + lokal, nicht
ins Repo). Zugangswege prüfen: Web-/Hersteller-API, Telnet/SSH, **ADB über USB-Modus-Umschaltung**,
serielle Konsole/UART, Recovery/Flash. Reversibel vorgehen; Recovery-Weg kennen.

**4. Härtung.** Alte Firmware hat oft: hartkodierte/Standard-Root-Passwörter, offenes Telnet,
schwache WLAN-Krypto (TKIP), aktives Remote-Management/UPnP/DMZ. Schließen, **über Reboot
verifizieren** (greift die Änderung persistent?).

**5. Nützliche lokale Werkzeuge bauen.** Prinzip: **Rechenlast in den Browser des Betrachters**,
nicht auf das schwache Gerät. Statische, offline-fähige Seiten aus dem Web-Root ausliefern
(Status, Portal, Barcode/QR, Datei-Host). Streng (CSP), kein Nachladen, nur lokale Abfragen.

**6. Verifizieren.** Deploy per **Hash-Vergleich** prüfen (ausgeliefert == lokal). End-to-End
testen – und wenn etwas noch ungetestet ist (z. B. ein fremder Client), das **ehrlich** sagen.

**7. Dokumentieren & übergeben.** Dem Nutzer die Fakten, die Grenzen und die nächsten Schritte
geben. Ein knappes, wiederverwendbares Dokument schlägt eine lange Chat-Historie.

## Selbstverbesserung (Pflicht am Ende jedes Laufs)

`references/learnings.md` ergänzen:
- **Pro Gerät/Chipsatz** ein kurzer Block: was es ist, was geht, was NICHT geht, der
  funktionierende Zugangsweg, die Fallstricke und **die Sackgassen** (was probiert wurde und
  scheiterte – spart dem nächsten Lauf die Zeit).
- **Wiederverwendbare Techniken** (geräteübergreifend) separat festhalten.
- Keine Secrets. Nur Fakten/Methoden, die beim nächsten Mal helfen.

## Worked Example

Dieses Repo ist ein durchgearbeitetes Beispiel (ZTE MF910): Analyse, Root über ADB, Härtung
(Telnet aus, Backdoor entschärft), und eine Einlass-Oberfläche (Barcode/QR/Status) plus
Datei-Host – siehe `docs/geraet-befunde.md`, `docs/root-und-haertung.md`, `docs/einlass-ui.md`.
