# FoodGuard

A student science project that looks at a food four ways and keeps the answers apart:

- **Measured by sensors**: real readings from an ESP32 (infrared light, AS7341 color sensor, BME688 smell sensor)
- **AI prediction**: a photo AI, plus FoodGuard's own AI that learns from foods you teach it
- **Food database**: Open Food Facts, USDA FoodData Central and FDA recalls
- **Checked result**: what you confirm yourself

FoodGuard can't guarantee a food is allergen-free.

## Pages

Dashboard, Food Scanner, Barcode Scanner, Sensor Dashboard, Experiment History, Research and Results, Settings.

## Where things are

| Folder | What is in it |
|---|---|
| `app/` | The pages, and `app/api/` for the server side |
| `components/` | Shared parts of the pages |
| `lib/` | Sensor math, AI matching, storage, Bluetooth and USB |
| `types/` | The shape of the data |
| `supabase/schema.sql` | Database tables and privacy rules |
| `hardware/foodguard_ble/` | The program for the ESP32 |
| `public/` | Barcode reader and photo AI files |

## Load the program on the ESP32

1. In the Arduino IDE, install the **esp32** board package by Espressif, then the libraries **Adafruit BME680 Library** and **Adafruit AS7341** (say yes to "all dependencies").
2. Open `hardware/foodguard_ble/foodguard_ble.ino`.
3. Pick the board **ESP32 Dev Module** and its port, then press Upload.
4. Close the Serial Monitor. On the website, open Sensor Dashboard and connect.

Connecting needs Chrome or Edge on a computer or an Android phone. iPhones don't allow it.

## Not proven yet

The sensor program loads and connects on the real board (Jan 1, 2027), but the sensors aren't wired or tested yet. The mold cut-offs and matching limits in `lib/sensors.ts` and `lib/compare.ts` are starting guesses until there are real measurements.

## Credits

Website and first sensor program written with AI (ChatGPT and Claude). Photo AI starts from MobileNet v1 weights (Google, via fchollet/deep-learning-models, Apache 2.0). Barcode reading uses ZBar (LGPL 2.1). Product data from Open Food Facts (ODbL).
