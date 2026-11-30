# 🧘 ESP32 Smart Yoga Mat — Firebase IoT Setup

This directory contains the ready-to-flash Arduino firmware for connecting your **ESP32 microcontroller** to **Firebase Realtime Database** (`https://smartmat-77b5d-default-rtdb.firebaseio.com/`).

---

## 🔌 1. Hardware & Circuit Wiring

### Components:
* 1x ESP32 Board (NodeMCU / DOIT DevKit V1 / WROOM-32)
* 6x Force Sensitive Resistors (FSR 402 / 406 or pressure pads)
* 6x 10kΩ Resistors (Pull-Down Voltage Divider)
* Breadboard & jumper wires

### Voltage Divider Circuit (per sensor):
```text
3.3V ─── [ FSR Sensor ] ───┬─── [ 10kΩ Resistor ] ─── GND
                           │
                           └───> ESP32 ADC1 GPIO Pin
```

### Pin Assignment Table:
| Sensor Name | Mat Anatomical Region | Recommended ESP32 Pin | Notes |
| :--- | :--- | :--- | :--- |
| **Front FSR 1** | Forefoot / Ball of Left Foot | **GPIO 36** (VP) | ADC1 channel |
| **Front FSR 2** | Forefoot / Ball of Right Foot | **GPIO 39** (VN) | ADC1 channel |
| **Middle FSR 1** | Midfoot / Arch Left | **GPIO 34** | ADC1 channel (Values exchanged with FSR 2) |
| **Middle FSR 2** | Midfoot / Arch Right | **GPIO 35** | ADC1 channel (Values exchanged with FSR 1) |
| **Back FSR 1** | Rearfoot / Heel Left | **GPIO 32** | ADC1 channel |
| **Back FSR 2** | Rearfoot / Heel Right | **GPIO 33** | ADC1 channel |

> **Important**: Always use **ADC1** pins (GPIO 32–39) on the ESP32. ADC2 pins (GPIO 0, 2, 4, 12–15, 25–27) cannot read analog inputs while WiFi is broadcasting.

---

## 🔒 2. Firebase Database Security Rules

In your [Firebase Console](https://console.firebase.google.com/project/smartmat-77b5d/database/smartmat-77b5d-default-rtdb/rules), navigate to **Realtime Database > Rules** and set:

```json
{
  "rules": {
    "pressure": {
      ".read": "auth != null",
      ".write": true
    },
    "sessions": {
      ".read": "auth != null",
      ".write": "auth != null"
    }
  }
}
```

* **Why this works:** Setting `".write": true` under `/pressure` allows your ESP32 to publish sensor telemetry via standard HTTPS PUT/PATCH without requiring a complex OAuth token flow, while `.read: "auth != null"` keeps read access secure for your authenticated web app.

---

## 💻 3. Flashing Firmware via Arduino IDE

1. Open **Arduino IDE** (v2.x recommended).
2. Install the ESP32 board package:
   - **Tools > Board > Boards Manager...**
   - Search for `esp32` by Espressif Systems and click **Install**.
3. Open [`smart_mat_esp32.ino`](./smart_mat_esp32.ino).
4. Update lines 23–24 with your WiFi credentials:
   ```cpp
   const char* WIFI_SSID     = "Your_WiFi_Name";
   const char* WIFI_PASSWORD = "Your_WiFi_Password";
   ```
5. Select your board under **Tools > Board > esp32 > ESP32 Dev Module**.
6. Select your USB port under **Tools > Port**.
7. Click **Upload** (➡️).
8. Open **Serial Monitor** at **115200 baud** to verify WiFi connection and live Firebase transmission:
   ```text
   [Firebase OK] Front: 340/360 | Mid: 120/130 | Back: 410/400
   ```

---

## 📊 4. Verifying in the Web App

1. Start the web application:
   ```bash
   npm --prefix ./pose/frontend run dev
   ```
2. Navigate to `http://localhost:5173/` in your browser.
3. Click on the **"Pressure"** (or **"IoT Mat"**) tab in the top navigation bar.
4. The status badge will turn green:
   `🟢 LIVE SYNC · HH:MM:SS`
5. Press the physical FSR sensors on your mat — the pressure bars, balance percentage, and heatmaps will react in real time!
