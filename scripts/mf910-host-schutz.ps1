<#
.SYNOPSIS
  Verhindert, dass DIESER PC sein Internet über den MF910 (LTE) routet und damit das
  Mobilfunk-Volumen verbrennt — während die WLAN-Scanner weiterhin LTE nutzen können.

.BESCHREIBUNG
  Sobald der MF910 per USB (RNDIS) am PC hängt, legt Windows eine Default-Route über das
  Gerät an; Hintergrund-/Cloud-Sync des PCs fließt dann über die SIM. Dieses Skript
  entkoppelt den PC davon, OHNE die Datenverbindung des Geräts anzufassen (Scanner über
  WLAN bleiben online):
    1. Setzt die Interface-Metrik des MF910-Adapters sehr hoch (nie bevorzugt).
    2. Löscht die Default-Route (0.0.0.0/0) über den MF910.
    3. Markiert die Verbindung als "getaktet" (reduziert Windows-Hintergrundverkehr).
  Lokales Management (http://192.168.25.1, adb) bleibt voll nutzbar — das ist On-Link und
  braucht keine Default-Route.

  ALS ADMINISTRATOR ausführen und am besten DIREKT nach dem Einstecken. Mehrfach ausführbar.
#>
$ErrorActionPreference = "Stop"

# Admin-Check
$admin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()
         ).IsInRole([Security.Principal.WindowsBuiltinRole]::Administrator)
if (-not $admin) {
  Write-Warning "Bitte als Administrator ausführen (Metrik/Route setzen braucht erhöhte Rechte)."
  Write-Host "Tipp: PowerShell als Admin öffnen, dann dieses Skript erneut starten."
  exit 1
}

# MF910-RNDIS-Adapter finden (per Beschreibung oder per 192.168.25.x-Adresse)
$ad = Get-NetAdapter | Where-Object {
  $_.Status -eq 'Up' -and ($_.InterfaceDescription -match 'RNDIS|Remote NDIS')
}
if (-not $ad) {
  $ip = Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
        Where-Object { $_.IPAddress -like '192.168.25.*' } | Select-Object -First 1
  if ($ip) { $ad = Get-NetAdapter -InterfaceIndex $ip.InterfaceIndex }
}
if (-not $ad) { Write-Warning "Kein MF910-/RNDIS-Adapter aktiv. Gerät eingesteckt und RNDIS oben?"; exit 2 }
$idx = $ad.InterfaceIndex
Write-Host "MF910-Adapter: $($ad.Name) (ifIndex $idx)" -ForegroundColor Cyan

Write-Host "`nVORHER — Default-Routen:" -ForegroundColor Yellow
Get-NetRoute -DestinationPrefix '0.0.0.0/0' -ErrorAction SilentlyContinue |
  Select-Object InterfaceAlias, NextHop, RouteMetric | Format-Table -AutoSize

# 1) Interface-Metrik hoch
Set-NetIPInterface -InterfaceIndex $idx -AddressFamily IPv4 -InterfaceMetric 9999
# 2) Default-Route(n) über den MF910 entfernen
Get-NetRoute -InterfaceIndex $idx -DestinationPrefix '0.0.0.0/0' -ErrorAction SilentlyContinue |
  Remove-NetRoute -Confirm:$false -ErrorAction SilentlyContinue
# 3) Optional zusätzlich als "getaktet" markieren: Windows-Einstellungen ->
#    Netzwerk -> (MF910-Verbindung) -> "Getaktete Verbindung" EIN. Reduziert
#    Windows-Hintergrundverkehr; manche Sync-Apps (Nextcloud/OneDrive) ignorieren
#    das aber -> die Route-Entkopplung oben ist der eigentliche Schutz.

Start-Sleep 1
Write-Host "NACHHER — Default-Routen (keine über $($ad.Name) mehr erwünscht):" -ForegroundColor Green
Get-NetRoute -DestinationPrefix '0.0.0.0/0' -ErrorAction SilentlyContinue |
  Select-Object InterfaceAlias, NextHop, RouteMetric | Format-Table -AutoSize

# Kontrolle: lokal erreichbar, aber nicht als Internet-Weg
$lokal = Test-Connection -ComputerName 192.168.25.1 -Count 1 -Quiet -ErrorAction SilentlyContinue
Write-Host ("MF910 lokal erreichbar (Management): {0}" -f ($(if($lokal){'ja ✓'}else{'nein'})))
$defViaMf = Get-NetRoute -InterfaceIndex $idx -DestinationPrefix '0.0.0.0/0' -ErrorAction SilentlyContinue
Write-Host ("Internet-Route über MF910 entfernt: {0}" -f ($(if($defViaMf){'NEIN — bitte prüfen!'}else{'ja ✓'}))) -ForegroundColor $(if($defViaMf){'Red'}else{'Green'})
Write-Host "`nFertig. Scanner nutzen LTE über WLAN; dieser PC nicht mehr." -ForegroundColor Cyan
