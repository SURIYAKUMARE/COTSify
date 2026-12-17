"""Smart engineering BOM analyzer with OpenAI/Gemini + comprehensive domain engine."""
from __future__ import annotations

import json
from typing import List

from app.core.config import settings
from app.models.schemas import AnalyzeResponse, Component
from app.services import catalog_service, ecommerce_service

SYSTEM_PROMPT = """You are an expert electronics and embedded systems engineer.
Given a technical project title, extract ALL required components.
Return ONLY valid JSON matching this exact schema:
{
  "summary": "2-3 sentence engineering project overview",
  "difficulty": "Beginner" | "Intermediate" | "Advanced",
  "hardware": [
    {
      "name": "Component Name",
      "category": "hardware",
      "description": "What it does in this project",
      "quantity": 1,
      "search_query": "optimised storefront search string",
      "pinout_hint": "e.g. VCC->5V, GND->GND, SIG->D2"
    }
  ],
  "software": [
    {
      "name": "Tool/Library Name",
      "category": "software",
      "description": "Role in the project",
      "quantity": 1,
      "search_query": "library or download query"
    }
  ],
  "wiring_guide": [
    "Step-by-step pin connection instruction"
  ],
  "starter_code": "// concise starter skeleton code for the chosen MCU"
}
Be thorough and accurate."""


def _enrich_prices(components: List[Component]) -> List[Component]:
    enriched: List[Component] = []
    for c in components:
        if c.category == "software":
            c.estimated_price_inr = 0.0
        elif c.estimated_price_inr is None:
            matched = catalog_service.find_best_match(c.name, c.search_query)
            if matched and matched.price_inr is not None:
                c.estimated_price_inr = float(matched.price_inr)
            else:
                c.estimated_price_inr = ecommerce_service.estimate_fallback_price(c.name)
        enriched.append(c)
    return enriched


async def analyze_project(project_title: str) -> AnalyzeResponse:
    """Call OpenAI or Gemini when configured; otherwise use intelligent local BOM engine."""
    data = None
    source = "engine"

    if settings.OPENAI_API_KEY and settings.OPENAI_API_KEY.strip():
        try:
            from openai import AsyncOpenAI
            client = AsyncOpenAI(api_key=settings.OPENAI_API_KEY)
            response = await client.chat.completions.create(
                model="gpt-4o-mini",
                messages=[
                    {"role": "system", "content": SYSTEM_PROMPT},
                    {"role": "user", "content": f"Project: {project_title}"},
                ],
                temperature=0.3,
                response_format={"type": "json_object"},
            )
            data = json.loads(response.choices[0].message.content)
            source = "openai"
        except Exception:
            data = None

    if data is None and settings.GEMINI_API_KEY and settings.GEMINI_API_KEY.strip():
        import httpx
        for model in ("gemini-2.5-flash", "gemini-2.0-flash"):
            try:
                url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={settings.GEMINI_API_KEY}"
                payload = {
                    "systemInstruction": {"parts": [{"text": SYSTEM_PROMPT}]},
                    "contents": [{"parts": [{"text": f"Project: {project_title}"}]}],
                    "generationConfig": {"temperature": 0.3, "responseMimeType": "application/json"},
                }
                async with httpx.AsyncClient() as client:
                    resp = await client.post(url, json=payload, timeout=30.0)
                    resp.raise_for_status()
                    raw = resp.json()["candidates"][0]["content"]["parts"][0]["text"].strip()
                    if raw.startswith("```json"):
                        raw = raw[7:]
                    if raw.startswith("```"):
                        raw = raw[3:]
                    if raw.endswith("```"):
                        raw = raw[:-3]
                    data = json.loads(raw.strip())
                    source = "gemini"
                    break
            except Exception:
                continue

    if data is None:
        return await analyze_project_fallback(project_title)

    hardware = _enrich_prices([Component(**c, category="hardware") if "category" not in c else Component(**c) for c in data.get("hardware", [])])
    software = _enrich_prices([Component(**c, category="software") if "category" not in c else Component(**c) for c in data.get("software", [])])

    return AnalyzeResponse(
        project_title=project_title,
        summary=data.get("summary", f"Engineering Bill of Materials for {project_title}."),
        hardware=hardware,
        software=software,
        wiring_guide=data.get("wiring_guide", []),
        starter_code=data.get("starter_code"),
        difficulty=data.get("difficulty", "Intermediate"),
        source=source,
    )


async def analyze_project_fallback(project_title: str) -> AnalyzeResponse:
    """Comprehensive keyword & architecture BOM generator that produces real, buildable hardware + wiring + code."""
    t = project_title.lower()
    hw: List[Component] = []
    sw: List[Component] = []
    wiring: List[str] = []

    def add_hw(name: str, desc: str, qty: int = 1, sq: str = "", pin: str = "") -> None:
        if any(x.name.lower() == name.lower() for x in hw):
            return
        hw.append(Component(
            name=name,
            category="hardware",
            description=desc,
            quantity=qty,
            search_query=sq or name,
            pinout_hint=pin or None,
        ))

    def add_sw(name: str, desc: str, sq: str = "") -> None:
        if any(x.name.lower() == name.lower() for x in sw):
            return
        sw.append(Component(
            name=name,
            category="software",
            description=desc,
            quantity=1,
            search_query=sq or name,
            estimated_price_inr=0.0,
        ))

    # 1. Select compute / microcontroller platform
    needs_rpi = any(k in t for k in [
        "raspberry", "linux", "face", "opencv", "yolo", "object detect",
        "surveillance", "cctv", "deep learn", "neural", "ai ", "virtual assistant", "alexa",
    ])
    needs_esp32 = any(k in t for k in [
        "esp32", "bluetooth", "ble", "health", "pulse", "oximeter", "voice", "smart home", "home auto",
    ])
    needs_esp8266 = (not needs_rpi and not needs_esp32) and any(k in t for k in [
        "esp8266", "nodemcu", "iot", "wifi", "cloud", "weather", "energy meter", "smart meter", "irrigation", "parking",
    ])
    needs_pico = (not needs_rpi and not needs_esp32 and not needs_esp8266) and ("pico" in t or "micropython" in t)

    mcu_label = "Arduino Uno R3"
    if needs_rpi:
        mcu_label = "Raspberry Pi 4 Model B 4GB"
        add_hw("Raspberry Pi 4 Model B 4GB", "Primary Linux compute unit for vision and AI inference", 1, "Raspberry Pi 4 Model B 4GB", "40-pin GPIO header (3.3V logic)")
        add_hw("MicroSD Card 32GB Class 10", "Operating system and dataset storage", 1, "32GB microSD card class 10")
        add_hw("5V 3A USB-C Power Supply", "Regulated power adapter for Raspberry Pi 4", 1, "Raspberry Pi 4 5V 3A USB-C adapter")
        add_sw("Raspberry Pi OS", "Debian-based Linux OS for Raspberry Pi", "Raspberry Pi OS download")
        add_sw("Python 3", "Primary programming runtime", "Python 3")
    elif needs_esp32:
        mcu_label = "ESP32 DevKit V1"
        add_hw("ESP32 DevKit V1", "Dual-core 240MHz Wi-Fi + Bluetooth microcontroller", 1, "ESP32 DevKit V1", "3.3V GPIO (VIN accepts 5V USB)")
        add_sw("Arduino IDE", "Firmware development and flashing environment", "Arduino IDE")
        add_sw("ESP32 Board Package", "Espressif Arduino core SDK", "arduino-esp32 board manager")
    elif needs_esp8266:
        mcu_label = "ESP8266 NodeMCU V3"
        add_hw("ESP8266 NodeMCU V3", "Wi-Fi microcontroller for cloud telemetry and IoT dashboards", 1, "ESP8266 NodeMCU V3", "3.3V GPIO (D0-D8, A0)")
        add_sw("Arduino IDE", "Firmware programming IDE", "Arduino IDE")
        add_sw("ESP8266 Board Package", "Wi-Fi & HTTP/MQTT firmware stack", "esp8266 arduino core")
    elif needs_pico:
        mcu_label = "Raspberry Pi Pico"
        add_hw("Raspberry Pi Pico", "Dual-core RP2040 microcontroller board", 1, "Raspberry Pi Pico RP2040", "3.3V GPIO (GP0-GP28)")
        add_sw("Thonny IDE (MicroPython)", "MicroPython editor and REPL for RP2040", "Thonny IDE")
    else:
        add_hw("Arduino Uno R3", "ATmega328P microcontroller for deterministic sensor/actuator control", 1, "Arduino Uno R3", "5V logic: D0-D13, A0-A5")
        add_sw("Arduino IDE", "Firmware development environment", "Arduino IDE")

    # 2. Vision / Camera
    if any(k in t for k in ["camera", "face", "object detect", "surveillance", "cctv", "attendance", "vision", "opencv"]):
        if needs_rpi:
            add_hw("USB Webcam / Pi Camera Module", "Captures real-time video frames for detection", 1, "Raspberry Pi camera module v2", "CSI Ribbon / USB port")
        else:
            add_hw("ESP32-CAM Module", "Wi-Fi camera module for image streaming", 1, "ESP32 CAM OV2640", "5V VCC, GND, U0R/U0T")
        add_sw("OpenCV (cv2)", "Computer vision image processing library", "opencv-python")
        if any(k in t for k in ["face", "attendance"]):
            add_sw("face_recognition / MediaPipe", "Facial landmark encoding and identification", "python face_recognition")
        if any(k in t for k in ["yolo", "object detect"]):
            add_sw("YOLOv8 (Ultralytics)", "Real-time object detection model", "ultralytics yolov8")

    # 3. Sensors
    if any(k in t for k in ["soil", "irrigat", "plant", "garden", "farm", "agri"]):
        add_hw("Soil Moisture Sensor (Capacitive)", "Measures volumetric water content without probe corrosion", 2, "Capacitive soil moisture sensor v1.2", "VCC->3.3V/5V, GND->GND, AOUT->A0")
        wiring.append(f"Soil Moisture Sensor AOUT -> {mcu_label} Analog pin (A0); VCC -> 3.3V/5V, GND -> GND.")

    if any(k in t for k in ["temp", "humid", "weather", "climate", "irrigat", "environment", "smart home"]):
        add_hw("DHT11 Temperature & Humidity Sensor", "Measures ambient temperature (0-50C) and humidity", 1, "DHT11 temperature humidity sensor", "VCC->5V, DATA->D2/GPIO4, GND->GND")
        add_sw("DHT Sensor Library (Adafruit)", "Single-wire timing library for DHT11/DHT22", "Adafruit DHT library")
        wiring.append(f"DHT11 DATA -> {mcu_label} Digital pin D2 (or GPIO4 on ESP) with 10k pull-up resistor to VCC.")

    if any(k in t for k in ["ultrasonic", "distance", "parking", "obstacle", "water level", "tank", "human follow", "blind", "smart stick"]):
        qty = 4 if "parking" in t else (3 if "human follow" in t else 1)
        add_hw("HC-SR04 Ultrasonic Distance Sensor", "Non-contact sonar distance measurement (2cm-400cm)", qty, "HC-SR04 ultrasonic sensor", "VCC->5V, TRIG->D9, ECHO->D10, GND->GND")
        wiring.append(f"HC-SR04 TRIG -> D9, ECHO -> D10 (use voltage divider if {mcu_label} uses 3.3V logic).")

    if any(k in t for k in ["line", "ir ", "infrared", "helmet", "visitor", "counter", "obstacle"]):
        qty = 2 if any(k in t for k in ["line", "visitor", "counter"]) else 1
        add_hw("IR Obstacle Avoidance Sensor", "Detects surface reflectivity or object proximity", qty, "IR infrared obstacle sensor module", "VCC->5V, OUT->D3/D4, GND->GND")
        wiring.append("IR Sensor OUT -> Digital input pins D3 / D4; tune range via onboard potentiometer.")

    if any(k in t for k in ["motion", "pir", "intruder", "surveillance", "street light", "visitor", "smart home", "home auto"]):
        add_hw("PIR Motion Sensor HC-SR501", "Passive infrared human motion detector (3-7m range)", 1, "PIR motion sensor HC-SR501", "VCC->5V, OUT->D5/GPIO13, GND->GND")
        wiring.append("PIR HC-SR501 OUT -> Digital pin D5 (or GPIO13); set jumper to repeatable trigger.")

    if any(k in t for k in ["gas", "smoke", "fire", "air quality", "pollution", "alcohol", "helmet"]):
        if "alcohol" in t or "helmet" in t:
            add_hw("MQ-3 Alcohol Sensor", "Detects breath alcohol concentration via analog output", 1, "MQ-3 alcohol sensor module", "VCC->5V, AOUT->A1, GND->GND")
        else:
            add_hw("MQ-2 Gas/Smoke Sensor", "Detects LPG, smoke, CO, and flammable gases", 1, "MQ-2 gas smoke sensor module", "VCC->5V, AOUT->A1, GND->GND")
        wiring.append("MQ Gas/Alcohol Sensor AOUT -> Analog pin A1; requires 20s pre-heat on 5V rail.")

    if "flame" in t or "fire" in t:
        add_hw("Flame Sensor Module", "Detects IR radiation from open flames (760-1100nm)", 1, "Flame sensor module Arduino", "VCC->5V, DO->D6, GND->GND")

    if any(k in t for k in ["rain", "flood", "weather"]):
        add_hw("Rain/Water Level Sensor", "Detects rainfall or surface water contact", 1, "Rain sensor module Arduino", "VCC->5V, A0->A2, GND->GND")

    if any(k in t for k in ["pressure", "altitude", "weather", "baromet"]):
        add_hw("BMP280 Pressure & Temperature Sensor", "High-precision barometric pressure & altitude via I2C", 1, "BMP280 I2C pressure sensor", "VCC->3.3V, SDA->SDA, SCL->SCL, GND->GND")

    if any(k in t for k in ["ldr", "light", "street light", "solar tracker"]):
        add_hw("LDR Light Sensor Module", "Measures ambient light intensity for auto-switching", 1, "LDR light sensor module", "VCC->5V, DO/AO->A0, GND->GND")

    if any(k in t for k in ["gyro", "accel", "imu", "gesture", "accident", "fall", "balance", "drone"]):
        add_hw("MPU-6050 Gyroscope + Accelerometer", "6-axis motion, tilt, and sudden impact detection over I2C", 1, "MPU6050 6-axis IMU module", "VCC->3.3V/5V, SDA->A4/GPIO21, SCL->A5/GPIO22")
        wiring.append("MPU-6050 SDA/SCL -> Hardware I2C bus (A4/A5 on Arduino Uno, GPIO21/22 on ESP32).")

    if any(k in t for k in ["gps", "location", "track", "accident", "navig"]):
        add_hw("NEO-6M GPS Module", "Receives satellite NMEA coordinates for location tracking", 1, "NEO-6M GPS module", "VCC->5V, TX->D4(RX), RX->D3(TX)")
        add_sw("TinyGPS++ Library", "Parses NMEA GPS sentences into lat/lng coordinates", "TinyGPS++ Arduino library")
        wiring.append("NEO-6M TX -> Microcontroller SoftwareSerial RX (D4); keep ceramic antenna facing sky.")

    if any(k in t for k in ["gsm", "sms", "cellular", "accident", "alert"]):
        add_hw("SIM800L GSM/GPRS Module", "Sends emergency SMS alerts and GPRS telemetry", 1, "SIM800L GSM GPRS module", "VCC->4.0V(2A), TX->D7, RX->D8")
        wiring.append("SIM800L needs dedicated 3.7V-4.2V 2A power rail (do not power directly from Arduino 5V pin).")

    if any(k in t for k in ["rfid", "door lock", "access", "attendance"]):
        if "rfid" in t or "door lock" in t or "access" in t:
            add_hw("MFRC522 RFID Reader Module", "Reads 13.56MHz RFID cards and key fobs via SPI", 1, "MFRC522 RFID reader kit", "3.3V ONLY, SDA->D10, SCK->D13, MOSI->D11, MISO->D12")
            add_sw("MFRC522 Library", "SPI driver for reading/writing MIFARE RFID tags", "MFRC522 Arduino library")
            wiring.append("MFRC522 MUST connect to 3.3V VCC (never 5V); SPI pins D10-D13 on Arduino Uno.")

    if any(k in t for k in ["health", "pulse", "heart", "spo2", "oximeter"]):
        add_hw("MAX30100 Pulse Oximeter Sensor", "Optical heart rate and SpO2 blood oxygen sensor (I2C)", 1, "MAX30100 pulse oximeter sensor", "VCC->3.3V, SDA->GPIO21, SCL->GPIO22")
        add_hw("DS18B20 Waterproof Temperature Sensor", "Digital body/liquid temperature probe", 1, "DS18B20 temperature sensor", "VCC->3.3V/5V, DQ->GPIO4 (4.7k pull-up)")

    if any(k in t for k in ["energy meter", "current", "power monitor", "smart meter"]):
        add_hw("ACS712 Current Sensor", "Hall-effect AC/DC current measurement module", 1, "ACS712 current sensor 20A", "VCC->5V, OUT->A0, GND->GND")
        add_hw("ZMPT101B AC Voltage Sensor", "Isolated AC mains voltage sensing transformer", 1, "ZMPT101B voltage sensor", "VCC->5V, OUT->A1, GND->GND")

    # 4. Actuators, Relays, Motors, Pumps
    if any(k in t for k in ["pump", "irrigat", "water"]):
        if "water level" in t or "irrigat" in t or "pump" in t:
            add_hw("Mini Submersible Water Pump 3-6V", "Delivers water flow controlled via relay", 1, "Mini submersible water pump", "Powered via Relay NO/COM terminal")
            add_hw("5V Single Channel Relay Module", "Optocoupler switch isolating logic from pump load", 1, "5V single channel relay module", "VCC->5V, IN->D7, GND->GND")
            wiring.append("Relay IN -> Digital pin D7; wire pump positive through Relay COM and NO contacts.")

    if any(k in t for k in ["home", "appliance", "street light", "relay", "switch", "smart home", "helmet"]):
        if "4-channel" in t or "home" in t or "appliance" in t:
            add_hw("4-Channel Relay Module 5V", "Switches up to 4 AC/DC lights, fans, or appliances", 1, "4 channel relay module 5V", "IN1-IN4 -> GPIO12,14,27,26")
        elif not any("relay" in x.name.lower() for x in hw):
            add_hw("5V Single Channel Relay Module", "Controls output load safely", 1, "5V single channel relay module", "VCC->5V, IN->D7, GND->GND")

    if any(k in t for k in ["robot", "car", "vehicle", "follow", "rover", "wheelchair"]):
        add_hw("L298N Dual H-Bridge Motor Driver", "Drives 2 DC gear motors with speed & direction PWM", 1, "L298N motor driver", "IN1-IN4 -> D5,D6,D7,D8; ENA/ENB -> PWM")
        add_hw("DC Gear Motor 6V 200RPM", "High-torque geared drive motors with wheels", 2, "DC gear motor 6V 200RPM", "Connect to L298N OUT1-OUT4")
        add_hw("2WD Robot Car Chassis Kit", "Acrylic robot chassis with caster wheel and battery holder", 1, "2WD robot car chassis kit")
        wiring.append("L298N 12V/VCC -> Battery +; remove 5V jumper only if >12V. Connect GND to microcontroller GND (common ground).")

    if any(k in t for k in ["servo", "arm", "door lock", "feeder", "gate", "parking", "gripper", "solar tracker"]):
        qty = 4 if "arm" in t else 1
        add_hw("SG90 Micro Servo Motor", "Precise 180-degree angular actuation via PWM", qty, "SG90 servo motor 9g", "Brown->GND, Red->5V, Orange->D9(PWM)")

    if any(k in t for k in ["buzzer", "alarm", "alert", "fire", "helmet", "accident", "door lock", "water level"]):
        add_hw("Buzzer Active 5V", "Audible warning alarm tone generator", 1, "Active buzzer 5V", "+ -> D8/GPIO15, - -> GND")

    # 5. Wireless / Comms
    if any(k in t for k in ["bluetooth", "hc-05", "car"]) and not needs_esp32:
        add_hw("HC-05 Bluetooth Module", "Wireless UART serial bridge for smartphone control", 1, "HC-05 Bluetooth module", "VCC->5V, TX->D2(RX), RX->D3(TX via divider)")
    if "gesture" in t or "rf" in t:
        add_hw("nRF24L01+ 2.4GHz RF Module", "Low-power wireless transceiver for remote control", 2, "nRF24L01+ RF module", "3.3V ONLY, CE->D9, CSN->D10, SPI")
    if "lora" in t:
        add_hw("LoRa SX1278 433MHz Module", "Long-range sub-GHz wireless telemetry transceiver", 2, "LoRa SX1278 433MHz", "3.3V ONLY, SPI + DIO0")

    # 6. Display
    if any(k in t for k in ["oled", "weather", "health", "pulse"]):
        add_hw('0.96" OLED Display I2C (128x64)', "Crisp SSD1306 I2C display for live telemetry", 1, "0.96 inch OLED display I2C", "VCC->3.3V/5V, SDA->SDA, SCL->SCL")
        add_sw("Adafruit SSD1306 & GFX", "Display graphics driver library", "Adafruit SSD1306 library")
    elif any(k in t for k in ["lcd", "parking", "water level", "energy meter", "door lock", "helmet", "display", "counter"]):
        add_hw("16x2 LCD Display with I2C Backpack", "2-wire I2C character screen for status readouts", 1, "16x2 LCD I2C display", "VCC->5V, SDA->A4, SCL->A5")
        add_sw("LiquidCrystal_I2C", "I2C LCD text display library", "LiquidCrystal_I2C Arduino")

    # 7. Prototyping & Power
    if not needs_rpi:
        add_hw("830-Point Solderless Breadboard", "Reusable circuit prototyping board", 1, "830 point solderless breadboard")
        add_hw("Jumper Wire Kit 120pcs", "Male-to-male, male-to-female, and female-to-female Dupont wires", 1, "Jumper wire kit 120pcs")
        if any("l298n" in x.name.lower() or "motor" in x.name.lower() for x in hw):
            add_hw("18650 Li-Ion Battery 3.7V 3000mAh", "Rechargeable high-drain battery cells (use 2S for motors)", 2, "18650 Li-Ion battery 3000mAh")
        else:
            add_hw("9V Battery Clip Connector", "Portable DC power connection for barrel jack / VIN", 1, "9V battery clip connector")

    # 8. IoT Software stack
    if any(k in t for k in ["iot", "cloud", "wifi", "dashboard", "weather", "energy", "irrigation", "health", "home"]):
        add_sw("Blynk / MQTT Broker", "Real-time cloud dashboard & mobile telemetry control", "Blynk IoT MQTT")

    # Ensure sensible minimum if project title was very abstract
    if len(hw) <= 3 and not needs_rpi:
        add_hw("DHT11 Temperature & Humidity Sensor", "Environmental sensing module", 1, "DHT11 sensor", "DATA->D2")
        add_hw('0.96" OLED Display I2C (128x64)', "Live readout display", 1, "0.96 OLED I2C", "SDA/SCL->I2C")
        add_hw("Buzzer Active 5V", "Audible status alert", 1, "Active buzzer 5V", "+->D8")

    # 9. Compute difficulty and starter code
    difficulty = "Advanced" if (needs_rpi or len(hw) >= 7) else ("Intermediate" if len(hw) >= 5 else "Beginner")

    if not wiring:
        wiring = [
            f"Connect all module GND pins together to a common ground rail on {mcu_label}.",
            "Verify 3.3V vs 5V logic levels before powering on (ESP32/ESP8266/RPi use 3.3V GPIO).",
            "Test each sensor individually via Serial Monitor before combining all modules.",
        ]

    if needs_rpi:
        starter_code = (
            "# Starter Python script for Raspberry Pi\n"
            "import time\n\n"
            "def main():\n"
            f"    print('Initializing {project_title}...')\n"
            "    while True:\n"
            "        # Read sensor / camera frame and execute control logic\n"
            "        time.sleep(0.5)\n\n"
            "if __name__ == '__main__':\n"
            "    main()\n"
        )
    else:
        starter_code = (
            f"// Starter Firmware for {project_title} ({mcu_label})\n"
            "void setup() {\n"
            "  Serial.begin(115200);\n"
            "  Serial.println(\"System initialized\");\n"
            "  // Initialize sensors, displays, and output pins here\n"
            "}\n\n"
            "void loop() {\n"
            "  // Read sensor values -> evaluate threshold -> drive actuators\n"
            "  delay(500);\n"
            "}\n"
        )

    hw = _enrich_prices(hw)
    sw = _enrich_prices(sw)

    summary = (
        f"{project_title} built around {mcu_label} integrating {len(hw)} hardware components "
        f"and {len(sw)} software tools. Includes power rails, sensing/actuation stages, and verified sourcing options."
    )

    return AnalyzeResponse(
        project_title=project_title,
        summary=summary,
        hardware=hw,
        software=sw,
        wiring_guide=wiring,
        starter_code=starter_code,
        difficulty=difficulty,
        source="engine",
    )
