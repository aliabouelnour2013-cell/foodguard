/*
  FoodGuard sensor box - ESP32 program for the FoodGuard website
  --------------------------------------------------------------
  Board:      "ESP32 Dev Module" (ESP32-DevKitC-32E)
  Libraries:  Adafruit BME680 Library, Adafruit AS7341 (install both, with "all dependencies")

  What it does: waits for the website to connect by Bluetooth or USB cable, runs the sensors
  when the website asks, and sends back the real readings. It never makes up a number.

  The website sends one short line:        The box answers with one line:
    hello                                    {"type":"hello", ...}   name and which parts answer
    scan 5     (5 = color gain, -1 = auto)   {"type":"scan", ...}    infrared + color light
    led 1      (0 = all off)                 {"type":"led", ...}     one light on, for checking
    smell                                    {"type":"smell", ...}   newest smell numbers
    base 60    (seconds)                     {"type":"ok"}           record the empty jar
    sample 120                               {"type":"ok"}           record the food
    stop                                     {"type":"ok"}

  Want another sensor? Send a line like this whenever it has a reading, and the website shows it:
    {"type":"values","sensor":"sht40","values":[{"key":"Temperature","value":22.4,"unit":"C"}]}

  This first version was written by an AI (Claude). It loads and connects on the real
  board (Jan 1, 2027). The sensors have not been tested yet. FoodGuard can't tell you if food is safe for someone with an allergy.
*/

#include <BLEDevice.h>
#include <BLE2902.h>
#include <SPI.h>
#include <Wire.h>
#include <Preferences.h>
#include <Adafruit_BME680.h>
#include <Adafruit_AS7341.h>

// ---------- Settings you can change ----------
const int PIN_CS = 5, PIN_CLK = 18, PIN_MISO = 19, PIN_MOSI = 23;   // MCP3202 chip
const int PIN_SDA = 21, PIN_SCL = 22;                               // color + smell sensors
const int LED_PIN[3] = {25, 26, 32};                                // 1200, 1450, 1650 nm

const int LED_WAIT_MS = 50;                // let the LED settle before reading
const int MIN_READS = 200;                 // readings averaged each time
const int READ_MS = 50;                    // 3 full cycles of 60 Hz mains, cancels lamp flicker
const int CLIP_COUNTS = 3950;              // near the top of the 0-4095 range = too bright

const int STEPS = 5;                       // smell sensor hot-plate steps
const int HEAT_C[STEPS] = {300, 325, 350, 375, 400};
const int HEAT_MS = 200;
const unsigned long AVG_MS = 30000;        // a recording's result = average of its last 30 s
// ---------------------------------------------

Preferences prefs;
Adafruit_BME680 bme(&Wire);
Adafruit_AS7341 as7341;
SPISettings adcSpeed(800000, MSBFIRST, SPI_MODE0);

bool haveSmell = false, haveColour = false;
struct Command { char text[40]; bool fromUsb; };

// ---------- Infrared sensor ----------

int readAdc(int channel) {
  SPI.beginTransaction(adcSpeed);
  digitalWrite(PIN_CS, LOW);
  SPI.transfer(0x01);                                   // start bit
  int hi = SPI.transfer(channel ? 0xE0 : 0xA0);         // single-ended, pick the channel
  int lo = SPI.transfer(0x00);
  digitalWrite(PIN_CS, HIGH);
  SPI.endTransaction();
  return ((hi & 0x0F) << 8) | lo;                       // 0 to 4095
}

float lastBias = 0;      // millivolts on the bias point, for the device check
int peakCounts = 0;      // highest raw reading, to spot clipping

// Average of (signal - bias), in millivolts
float readLight() {
  double sum = 0, bias = 0;
  long n = 0;
  unsigned long t0 = millis();
  while (n < MIN_READS || millis() - t0 < (unsigned long)READ_MS) {
    int s = readAdc(0), b = readAdc(1);
    sum += s - b;
    bias += b;
    if (s > peakCounts) peakCounts = s;
    n++;
  }
  lastBias = bias / n * 3300.0 / 4096.0;
  return sum / n * 3300.0 / 4096.0;
}

void ledsOff() {
  for (int i = 0; i < 3; i++) digitalWrite(LED_PIN[i], LOW);
}

// ---------- Smell sensor (runs in the background all the time) ----------

int stepNow = 0;
bool stepRunning = false;
float cycleNow[STEPS] = {0};               // newest resistance at each step, in ohms
float tempC = 0, humidity = 0;

char recMode = 'i';                        // i = idle, b = empty jar, s = sample
unsigned long recStart = 0, recLength = 0;
double recSum[STEPS];
int recCount[STEPS];
float baseOhm[STEPS], sampleOhm[STEPS];
bool baseDone = false, sampleDone = false;

unsigned long smellMinutes = 0, lastMinuteMark = 0;   // total running time, for the 48 h burn-in

void startRecording(char mode, int seconds) {
  recMode = mode;
  recLength = seconds * 1000UL;
  recStart = millis();
  for (int i = 0; i < STEPS; i++) { recSum[i] = 0; recCount[i] = 0; }
  if (mode == 'b') { baseDone = false; sampleDone = false; }
  if (mode == 's') sampleDone = false;
}

void smellTick() {
  if (!haveSmell) return;

  if (!stepRunning) {
    bme.setGasHeater(HEAT_C[stepNow], HEAT_MS);
    stepRunning = bme.beginReading() != 0;
  } else if (bme.remainingReadingMillis() <= 0) {
    if (bme.endReading()) {
      tempC = bme.temperature;
      humidity = bme.humidity;
      float r = bme.gas_resistance;
      if (r > 0) {
        cycleNow[stepNow] = r;
        unsigned long t = millis() - recStart;
        if (recMode != 'i' && t + AVG_MS >= recLength && t <= recLength) {
          recSum[stepNow] += log(r);       // average the logs: resistance changes by ratios
          recCount[stepNow]++;
        }
      }
    }
    stepRunning = false;
    stepNow = (stepNow + 1) % STEPS;
  }

  if (recMode != 'i' && millis() - recStart > recLength) {
    bool ok = true;
    float *out = recMode == 'b' ? baseOhm : sampleOhm;
    for (int i = 0; i < STEPS; i++) {
      if (recCount[i] == 0) ok = false;
      else out[i] = exp(recSum[i] / recCount[i]);
    }
    if (recMode == 'b') baseDone = ok; else sampleDone = ok;
    recMode = 'i';
  }

  if (millis() - lastMinuteMark >= 60000UL) {
    lastMinuteMark += 60000UL;
    smellMinutes++;
    if (smellMinutes % 10 == 0) prefs.putUInt("smellMin", smellMinutes);
  }
}

// ---------- Talking to the website ----------

const char *SERVICE_ID = "7afc0001-9b7d-4e21-b847-9c4f6e0a0001";
const char *COMMAND_ID = "7afc0003-9b7d-4e21-b847-9c4f6e0a0001";   // website -> box
const char *ANSWER_ID  = "7afc0002-9b7d-4e21-b847-9c4f6e0a0001";   // box -> website

BLEServer *bleServer = nullptr;
BLECharacteristic *answerChar = nullptr;
QueueHandle_t inbox;                       // commands wait here until loop() runs them
volatile bool bleOn = false, bleLeft = false;
bool toUsb = false;                        // answer the one who asked

void answer(const String &line) {
  if (toUsb) { Serial.println(line); return; }
  if (!bleOn) return;
  String all = line + "\n";
  int piece = constrain((int)bleServer->getPeerMTU(bleServer->getConnId()) - 3, 20, 180);
  for (unsigned int at = 0; at < all.length() && bleOn; at += piece) {   // Bluetooth sends small pieces
    String part = all.substring(at, at + piece);
    answerChar->setValue((uint8_t *)part.c_str(), part.length());
    answerChar->notify();
    delay(12);                             // give the radio time, or pieces get lost
  }
}

void fail(const char *why) { answer(String("{\"type\":\"error\",\"error\":\"") + why + "\"}"); }
void ok() { answer("{\"type\":\"ok\"}"); }

void takeIn(const char *text, size_t n, bool fromUsb) {
  Command c;
  n = min(n, sizeof(c.text) - 1);
  memcpy(c.text, text, n);
  c.text[n] = 0;
  c.fromUsb = fromUsb;
  xQueueSend(inbox, &c, 0);
}

class OnCommand : public BLECharacteristicCallbacks {
  void onWrite(BLECharacteristic *c) override { takeIn((const char *)c->getData(), c->getLength(), false); }
};
class OnLink : public BLEServerCallbacks {
  void onConnect(BLEServer *) override { bleOn = true; }
  void onDisconnect(BLEServer *) override { bleOn = false; bleLeft = true; }
};

String listOf(const float *v, int n, int decimals) {
  String s = "[";
  for (int i = 0; i < n; i++) { if (i) s += ","; s += String(v[i], decimals); }
  return s + "]";
}

// ---------- What the website can ask for ----------

bool haveLight() { readLight(); return lastBias > 30 && lastBias < 3000; }   // the bias point sits near 0.3 V

void onHello() {
  ledsOff();
  String s = "{\"type\":\"hello\",\"name\":\"FoodGuard sensor box\",\"version\":\"1.0\",\"parts\":[";
  s += String("{\"id\":\"ir\",\"ok\":") + (haveLight() ? "true" : "false") + "},";
  s += String("{\"id\":\"as7341\",\"ok\":") + (haveColour ? "true" : "false") + "},";
  s += String("{\"id\":\"bme688\",\"ok\":") + (haveSmell ? "true" : "false") + "}]";
  s += ",\"upMin\":" + String(millis() / 60000.0, 1) + ",\"smellHours\":" + String(smellMinutes / 60.0, 1);
  answer(s + "}");
}

// Infrared + color, about 2 seconds. gain -1 lets the color sensor pick its own gain,
// which the website uses only for the white target. Food must be read at the same gain.
void onScan(int gain) {
  float ir[3], dark[3];
  bool clip[3];
  ledsOff();
  if (haveColour) as7341.enableLED(false);
  for (int i = 0; i < 3; i++) {
    dark[i] = readLight();
    digitalWrite(LED_PIN[i], HIGH);
    delay(LED_WAIT_MS);
    peakCounts = 0;
    float on = readLight();
    clip[i] = peakCounts > CLIP_COUNTS;
    digitalWrite(LED_PIN[i], LOW);
    delay(10);
    ir[i] = on - dark[i];
  }

  String s = "{\"type\":\"scan\",\"ir\":" + listOf(ir, 3, 2) + ",\"dark\":" + listOf(dark, 3, 2);
  s += ",\"bias\":" + String(lastBias, 1) + ",\"clip\":[";
  for (int i = 0; i < 3; i++) { if (i) s += ","; s += clip[i] ? "true" : "false"; }
  s += "]";

  if (haveColour) {
    bool autoGain = gain < 0;
    if (autoGain) gain = AS7341_GAIN_512X;
    gain = constrain(gain, 0, (int)AS7341_GAIN_512X);
    uint16_t off[12], on[12];
    bool ok = false, full = false;
    while (true) {
      as7341.setGain((as7341_gain_t)gain);
      as7341.enableLED(true);
      delay(30);
      ok = as7341.readAllChannels(on);
      as7341.enableLED(false);
      uint16_t top = 0;
      for (int i = 0; i < 12; i++) if (on[i] > top) top = on[i];
      full = top > 45000;                              // the counter tops out at 65535
      if (!ok || !autoGain || !full || gain == 0) break;
      gain = max(0, gain - (top > 65000 ? 2 : 1));
    }
    delay(30);
    ok = ok && as7341.readAllChannels(off);
    if (ok) {
      const int pick[8] = {0, 1, 2, 3, 6, 7, 8, 9};     // the 8 colors; skips clear and near-infrared
      float c[8];
      for (int i = 0; i < 8; i++) c[i] = (float)on[pick[i]] - (float)off[pick[i]];
      float room = 0;                                   // light seen with its own light off = room light
      for (int i = 0; i < 8; i++) room += off[pick[i]];
      s += ",\"col\":" + listOf(c, 8, 0) + ",\"gain\":" + String(gain) + ",\"colOff\":" + String(room, 0);
      s += ",\"colFull\":";
      s += full ? "true" : "false";
    }
  }
  answer(s + "}");
}

void onSmell() {
  if (!haveSmell) return fail("The smell sensor was not found. Check its cable.");
  const char *m = recMode == 'b' ? "base" : recMode == 's' ? "sample" : "idle";
  String s = String("{\"type\":\"smell\",\"mode\":\"") + m + "\"";
  if (recMode != 'i') {
    s += ",\"t\":" + String((millis() - recStart) / 1000.0, 1);
    s += ",\"len\":" + String(recLength / 1000.0, 0);
  }
  s += ",\"now\":" + listOf(cycleNow, STEPS, 0);
  if (baseDone) s += ",\"base\":" + listOf(baseOhm, STEPS, 0);
  if (sampleDone) s += ",\"sample\":" + listOf(sampleOhm, STEPS, 0);
  answer(s + ",\"temp\":" + String(tempC, 1) + ",\"hum\":" + String(humidity, 1) + "}");
}

unsigned long ledOffAt = 0;                // a light left on turns itself off after 10 seconds
void onLed(int n) {
  ledsOff();
  if (n >= 1 && n <= 3) { digitalWrite(LED_PIN[n - 1], HIGH); ledOffAt = millis() + 10000; delay(LED_WAIT_MS); }
  float mv = readLight();
  answer("{\"type\":\"led\",\"n\":" + String(n) + ",\"mv\":" + String(mv, 2) + ",\"bias\":" + String(lastBias, 1) + "}");
}

void runCommand(const Command &c) {
  toUsb = c.fromUsb;
  String t = c.text;
  t.trim();
  if (t.length() == 0) return;
  int cut = t.indexOf(' ');
  String what = cut < 0 ? t : t.substring(0, cut);
  int number = cut < 0 ? 0 : t.substring(cut + 1).toInt();
  if (what == "hello") onHello();
  else if (what == "scan") onScan(number);
  else if (what == "led") onLed(number);
  else if (what == "smell") onSmell();
  else if (what == "base" || what == "sample") {
    if (!haveSmell) return fail("The smell sensor was not found. Check its cable.");
    if (what == "sample" && !baseDone) return fail("Record the empty jar first.");
    startRecording(what == "base" ? 'b' : 's', constrain(number, 10, 600));
    ok();
  }
  else if (what == "stop") { recMode = 'i'; ok(); }
  else fail("The box does not know that command.");
}

// ---------- Start ----------

void setup() {
  Serial.begin(115200);
  inbox = xQueueCreate(8, sizeof(Command));

  for (int i = 0; i < 3; i++) { pinMode(LED_PIN[i], OUTPUT); digitalWrite(LED_PIN[i], LOW); }
  pinMode(PIN_CS, OUTPUT);
  digitalWrite(PIN_CS, HIGH);
  SPI.begin(PIN_CLK, PIN_MISO, PIN_MOSI, PIN_CS);
  Wire.begin(PIN_SDA, PIN_SCL);
  Wire.setClock(100000);

  haveColour = as7341.begin();
  if (haveColour) {
    as7341.setATIME(100);
    as7341.setASTEP(999);
    as7341.setLEDCurrent(20);
    as7341.enableLED(false);
  }
  haveSmell = bme.begin();
  if (haveSmell) {
    bme.setTemperatureOversampling(BME680_OS_2X);
    bme.setHumidityOversampling(BME680_OS_2X);
    bme.setPressureOversampling(BME680_OS_NONE);
    bme.setIIRFilterSize(BME680_FILTER_SIZE_0);
  }
  prefs.begin("foodguard", false);
  smellMinutes = prefs.getUInt("smellMin", 0);
  lastMinuteMark = millis();

  BLEDevice::init("FoodGuard");
  BLEDevice::setMTU(247);
  bleServer = BLEDevice::createServer();
  bleServer->setCallbacks(new OnLink());
  BLEService *service = bleServer->createService(SERVICE_ID);
  answerChar = service->createCharacteristic(ANSWER_ID, BLECharacteristic::PROPERTY_NOTIFY);
  answerChar->addDescriptor(new BLE2902());
  service->createCharacteristic(COMMAND_ID, BLECharacteristic::PROPERTY_WRITE)->setCallbacks(new OnCommand());
  service->start();
  BLEDevice::getAdvertising()->addServiceUUID(SERVICE_ID);
  BLEDevice::getAdvertising()->setScanResponse(true);
  BLEDevice::startAdvertising();
  Serial.println("FoodGuard is ready. Open the website and press Connect.");
}

void readUsb() {
  static char line[40];
  static size_t n = 0;
  while (Serial.available()) {
    char c = Serial.read();
    if (c == '\n') { takeIn(line, n, true); n = 0; }
    else if (n < sizeof(line) - 1) line[n++] = c;
  }
}

void loop() {
  readUsb();
  Command c;
  if (xQueueReceive(inbox, &c, 0)) runCommand(c);
  smellTick();
  if (ledOffAt && millis() > ledOffAt) { ledsOff(); ledOffAt = 0; }
  if (bleLeft) { bleLeft = false; delay(300); BLEDevice::startAdvertising(); }   // let it connect again
  delay(1);
}
