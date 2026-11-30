/*
 * 🧘 SmartYoga AI — ESP32 Smart Pressure Mat Firmware
 * 
 * Hardware:
 *   - ESP32 Development Board (NodeMCU / WROOM-32)
 *   - 6x FSR (Force Sensitive Resistor) 402/406 or Piezoelectric sensors
 *   - 6x 10k Ohm pull-down resistors (Voltage Divider Circuit)
 *
 * Firebase RTDB Destination:
 *   https://smartmat-77b5d-default-rtdb.firebaseio.com/pressure.json
 *
 * Expected Data Schema in Firebase:
 *   /pressure: {
 *     "front":  { "fsr1": <0-1023>, "fsr2": <0-1023> },
 *     "middle": { "fsr1": <0-1023>, "fsr2": <0-1023> },
 *     "back":   { "fsr1": <0-1023>, "fsr2": <0-1023> }
 *   }
 */

#include <WiFi.h>
#include <HTTPClient.h>
#include <WiFiClientSecure.h>

// ─── 1. WiFi & Firebase Configuration ──────────────────────────────────────────
const char* WIFI_SSID     = "YOUR_WIFI_SSID";         // Replace with your WiFi SSID
const char* WIFI_PASSWORD = "YOUR_WIFI_PASSWORD";     // Replace with your WiFi Password

// Firebase Realtime Database URL
const char* FIREBASE_HOST = "https://smartmat-77b5d-default-rtdb.firebaseio.com/pressure.json";

// Optional: If your Firebase Database has rules requiring Database Secret / Auth Token:
// e.g., "https://smartmat-77b5d-default-rtdb.firebaseio.com/pressure.json?auth=YOUR_DATABASE_SECRET"
const char* FIREBASE_AUTH = ""; // Leave empty if rules permit write on /pressure

// ─── 2. Pin Mappings (ESP32 ADC1 Pins Recommended) ───────────────────────────
// ADC1 pins work reliably alongside WiFi (ADC2 cannot be used while WiFi is active)
#define PIN_FRONT_FSR1   36  // VP - Forefoot Left (Ball of foot)
#define PIN_FRONT_FSR2   39  // VN - Forefoot Right
#define PIN_MIDDLE_FSR1  34  // Midfoot Left (Arch)
#define PIN_MIDDLE_FSR2  35  // Midfoot Right
#define PIN_BACK_FSR1    32  // Rearfoot Left (Heel)
#define PIN_BACK_FSR2    33  // Rearfoot Right

// Update rate in milliseconds (100ms - 200ms recommended for smooth UI sync)
const unsigned long UPDATE_INTERVAL_MS = 150;
unsigned long lastUpdate = 0;

// ─── 3. Helper: Read & Scale to 0-1023 ─────────────────────────────────────────
// ESP32 ADC reads 12-bit (0-4095). The frontend UI expects 10-bit (0-1023).
int readScaledADC(int pin) {
  // Read 4 samples and average to filter electrical noise
  long sum = 0;
  for (int i = 0; i < 4; i++) {
    sum += analogRead(pin);
    delayMicroseconds(250);
  }
  int raw12Bit = sum / 4;
  
  // Scale down 12-bit (0-4095) to 10-bit (0-1023)
  int val10Bit = map(raw12Bit, 0, 4095, 0, 1023);
  if (val10Bit < 0) val10Bit = 0;
  if (val10Bit > 1023) val10Bit = 1023;
  return val10Bit;
}

void setup() {
  Serial.begin(115200);
  delay(1000);
  Serial.println("\n==========================================");
  Serial.println("  🧘 SmartYoga AI — ESP32 Pressure Mat  ");
  Serial.println("==========================================");

  // Configure ADC resolution
  analogReadResolution(12);

  // Connect to WiFi
  Serial.print("Connecting to WiFi: ");
  Serial.println(WIFI_SSID);
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }

  Serial.println("\nWiFi connected successfully!");
  Serial.print("ESP32 IP Address: ");
  Serial.println(WiFi.localIP());
}

void loop() {
  if (millis() - lastUpdate >= UPDATE_INTERVAL_MS) {
    lastUpdate = millis();

    if (WiFi.status() != WL_CONNECTED) {
      Serial.println("[WiFi] Disconnected! Reconnecting...");
      WiFi.reconnect();
      return;
    }

    // Read all 6 FSR sensors
    int front_fsr1  = readScaledADC(PIN_FRONT_FSR1);
    int front_fsr2  = readScaledADC(PIN_FRONT_FSR2);
    int middle_fsr1 = readScaledADC(PIN_MIDDLE_FSR1);
    int middle_fsr2 = readScaledADC(PIN_MIDDLE_FSR2);
    int back_fsr1   = readScaledADC(PIN_BACK_FSR1);
    int back_fsr2   = readScaledADC(PIN_BACK_FSR2);

    // Construct JSON Payload matching pressureService.ts schema
    String jsonPayload = "{";
    jsonPayload += "\"front\":{\"fsr1\":" + String(front_fsr1) + ",\"fsr2\":" + String(front_fsr2) + "},";
    // Note: Middle FSR1/FSR2 pins are physically swapped on the mat — write them reversed
    // so the frontend receives the correct anatomical left/right mapping.
    jsonPayload += "\"middle\":{\"fsr1\":" + String(middle_fsr2) + ",\"fsr2\":" + String(middle_fsr1) + "},";
    jsonPayload += "\"back\":{\"fsr1\":" + String(back_fsr1) + ",\"fsr2\":" + String(back_fsr2) + "}";
    jsonPayload += "}";

    // Send HTTP PUT/PATCH to Firebase
    WiFiClientSecure client;
    client.setInsecure(); // Skip certificate verification for fast lightweight SSL

    HTTPClient http;
    String targetUrl = String(FIREBASE_HOST);
    if (strlen(FIREBASE_AUTH) > 0) {
      targetUrl += "?auth=" + String(FIREBASE_AUTH);
    }

    if (http.begin(client, targetUrl)) {
      http.addHeader("Content-Type", "application/json");
      
      // Use PUT to overwrite the /pressure root object cleanly
      int httpCode = http.PUT(jsonPayload);

      if (httpCode == HTTP_CODE_OK || httpCode == 200) {
        Serial.printf("[Firebase OK] Front: %d/%d | Mid: %d/%d | Back: %d/%d\n",
                      front_fsr1, front_fsr2, middle_fsr1, middle_fsr2, back_fsr1, back_fsr2);
      } else {
        Serial.printf("[Firebase Error] HTTP %d: %s\n", httpCode, http.errorToString(httpCode).c_str());
        if (httpCode == 401 || httpCode == 403) {
          Serial.println("  -> Tip: Check Firebase Realtime Database Security Rules for /pressure!");
        }
      }
      http.end();
    }
  }
}
