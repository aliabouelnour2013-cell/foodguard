# FoodGuard BLE reader protocol

The website connects to an ESP32-S3 over Bluetooth Low Energy (BLE) using Web Bluetooth.

## GATT identifiers
- Service: 7afc0001-9b7d-4e21-b847-9c4f6e0a0001
- Read/notify JSON characteristic: 7afc0002-9b7d-4e21-b847-9c4f6e0a0001

Advertise the device name with the prefix FoodGuard. The JSON characteristic should support Read and Notify. Send UTF-8 JSON whenever a sensor sample is ready.

## JSON payload
The payload should have this shape (numbers below are examples only, not real readings):

{
  "device": "FoodGuard Reader",
  "timestamp": "2026-12-09T17:00:00.000Z",
  "temperatureC": 22.4,
  "humidityPct": 46.2,
  "vocIndex": 82,
  "noxIndex": 4,
  "as7343": {
    "f1": 120, "f2": 134, "f3": 148, "f4": 155, "f5": 166,
    "f6": 175, "f7": 188, "f8": 194, "clear": 410, "nir": 230
  }
}

Firmware must send actual measurements returned by the installed sensor drivers. BLE characteristic payloads are limited by the negotiated MTU; keep each JSON notification compact or implement chunking in both firmware and website.

## Important
This protocol is the communication contract only. The app does not fabricate readings. The ESP32 firmware and sensor drivers must be built, flashed, and tested before real data appears. Web Bluetooth requires HTTPS and a supported browser; support is limited and it does not work in every browser or on every phone.