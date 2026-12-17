from fastapi import APIRouter
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from typing import List, Optional
import json
import asyncio

from app.core.config import settings
from app.services import catalog_service, llm_service

router = APIRouter()

SYSTEM_PROMPT = """You are COTsify AI, an expert engineering assistant for electronics, IoT, embedded systems, and hardware projects.

Help users with:
- Component identification and BOM generation
- Price estimates in INR across Amazon, Flipkart, Robu.in
- Technical specifications and comparisons
- Wiring and pin connections
- Project planning and cost estimation
- Arduino, Raspberry Pi, ESP32, sensors, and motor drivers

Be concise, technical, accurate, and do not use emojis. Format comparisons as clean markdown tables."""


def smart_response(message: str, history: list) -> str:
    msg = message.lower().strip()

    if any(w in msg.split() for w in ["hello", "hi", "hey", "namaste"]):
        return (
            "Hello! I am **COTsify AI**, your hardware engineering assistant.\n\n"
            "I can help you with:\n"
            "- Complete hardware and software BOMs for any project\n"
            "- Price comparisons across Amazon.in, Flipkart, and Robu.in\n"
            "- Technical specifications and component comparisons\n"
            "- Pinout wiring guides for Arduino, ESP32, and Raspberry Pi\n\n"
            "What project or component are you working on?"
        )

    # Compare two components (e.g. "Arduino vs ESP32" or "compare DHT11 and DHT22")
    if "vs" in msg or "compare" in msg:
        if "arduino" in msg and "esp32" in msg:
            return (
                "## Arduino Uno R3 vs ESP32 DevKit V1\n\n"
                "| Feature | Arduino Uno R3 | ESP32 DevKit V1 |\n"
                "|---|---|---|\n"
                "| CPU | 16 MHz ATmega328P | 240 MHz Dual-core Xtensa LX6 |\n"
                "| RAM | 2 KB | 520 KB |\n"
                "| Logic Voltage | 5V | 3.3V |\n"
                "| Wi-Fi / BLE | External module needed | Built-in Wi-Fi + BLE 4.2 |\n"
                "| GPIO Pins | 14 Digital, 6 Analog | 38 GPIO |\n"
                "| Typical Price | Rs 349 - Rs 649 | Rs 299 - Rs 399 |\n\n"
                "**Recommendation:** Choose **ESP32** for IoT, wireless telemetry, and fast processing. Choose **Arduino Uno** for 5V sensor compatibility and simple control loops."
            )
        # Dynamic catalog compare
        matches = []
        for p in catalog_service.get_all_catalog():
            if p.name.lower() in msg or p.part_number.lower() in msg or any(t in msg for t in p.tags if len(t) > 3):
                matches.append(p)
        if len(matches) >= 2:
            a, b = matches[0], matches[1]
            spec_keys = list(dict.fromkeys(list(a.specifications.keys()) + list(b.specifications.keys())))[:6]
            rows = [
                f"| Specification | {a.name} | {b.name} |",
                "|---|---|---|",
                f"| Price (INR) | Rs {int(a.price_inr or 0)} | Rs {int(b.price_inr or 0)} |",
                f"| Category | {a.subcategory} | {b.subcategory} |",
            ]
            for k in spec_keys:
                rows.append(f"| {k} | {a.specifications.get(k, 'N/A')} | {b.specifications.get(k, 'N/A')} |")
            return f"## {a.name} vs {b.name}\n\n" + "\n".join(rows)

    # Wiring queries
    if any(w in msg for w in ["wire", "wiring", "connect", "pin", "pinout", "circuit"]):
        if "dht11" in msg or "dht22" in msg:
            return (
                "## DHT11 / DHT22 to Arduino Wiring\n\n"
                "- **VCC (Pin 1)** -> 5V (or 3.3V on ESP32)\n"
                "- **DATA (Pin 2)** -> Digital Pin D2 (add 10k ohm pull-up resistor to VCC)\n"
                "- **GND (Pin 4)** -> GND\n\n"
                "```cpp\n"
                "#include <DHT.h>\n"
                "#define DHTPIN 2\n"
                "#define DHTTYPE DHT11\n"
                "DHT dht(DHTPIN, DHTTYPE);\n"
                "void setup() { Serial.begin(9600); dht.begin(); }\n"
                "void loop() {\n"
                "  float temp = dht.readTemperature();\n"
                "  float hum = dht.readHumidity();\n"
                "  delay(2000);\n"
                "}\n"
                "```"
            )
        if "ultrasonic" in msg or "hc-sr04" in msg or "sr04" in msg:
            return (
                "## HC-SR04 Ultrasonic Sensor Wiring\n\n"
                "- **VCC** -> 5V\n"
                "- **TRIG** -> Digital Pin 9\n"
                "- **ECHO** -> Digital Pin 10 (use voltage divider on 3.3V boards like ESP32)\n"
                "- **GND** -> GND\n\n"
                "```cpp\n"
                "const int trigPin = 9, echoPin = 10;\n"
                "long getDistanceCm() {\n"
                "  digitalWrite(trigPin, LOW); delayMicroseconds(2);\n"
                "  digitalWrite(trigPin, HIGH); delayMicroseconds(10);\n"
                "  digitalWrite(trigPin, LOW);\n"
                "  return pulseIn(echoPin, HIGH) * 0.034 / 2;\n"
                "}\n"
                "```"
            )
        if "l298" in msg or "motor" in msg:
            return (
                "## L298N Motor Driver Wiring\n\n"
                "- **12V / VMS** -> Battery Positive (7.4V - 12V)\n"
                "- **GND** -> Battery Negative AND Microcontroller GND (shared ground required)\n"
                "- **IN1, IN2** -> Arduino Pins D5, D6 (Motor A direction)\n"
                "- **IN3, IN4** -> Arduino Pins D7, D8 (Motor B direction)\n"
                "- **ENA, ENB** -> PWM pins D3, D11 for speed control"
            )
        if "oled" in msg or "ssd1306" in msg:
            return (
                "## 0.96 inch OLED (SSD1306) I2C Wiring\n\n"
                "- **VCC** -> 3.3V or 5V\n"
                "- **GND** -> GND\n"
                "- **SCL** -> A5 (Arduino Uno) or GPIO22 (ESP32)\n"
                "- **SDA** -> A4 (Arduino Uno) or GPIO21 (ESP32)\n\n"
                "Default I2C address is usually `0x3C`."
            )

    # Direct catalog lookup for any component name / price / spec question
    catalog_matches = catalog_service.search_catalog(msg)
    # Also try individual meaningful keywords if full query didn't match
    if not catalog_matches:
        stop_words = {"what", "is", "the", "price", "of", "in", "india", "for", "how", "about", "cost", "specs", "tell", "me", "component", "need"}
        keywords = [w for w in msg.replace("?", "").split() if w not in stop_words and len(w) > 2]
        for kw in keywords:
            catalog_matches = catalog_service.search_catalog(kw)
            if catalog_matches:
                break

    if catalog_matches and not any(w in msg for w in ["project", "system", "robot", "build", "make", "need for"]):
        top = catalog_matches[0]
        p_inr = int(top.price_inr or 0)
        robu_p = int(round(p_inr * 0.80)) if p_inr else 0
        flip_p = int(round(p_inr * 0.94)) if p_inr else 0
        specs_lines = "\n".join([f"- **{k}:** {v}" for k, v in list(top.specifications.items())[:5]])
        return (
            f"## {top.name} ({top.part_number})\n\n"
            f"{top.description}\n\n"
            f"**Estimated Indian Store Pricing:**\n"
            f"- **Robu.in:** Rs {robu_p}\n"
            f"- **Flipkart:** Rs {flip_p}\n"
            f"- **Amazon.in:** Rs {p_inr}\n\n"
            f"**Key Specifications:**\n{specs_lines}\n\n"
            "Open the **Catalog** or **Market Search** tab to view full specs and direct vendor links."
        )

    # Project BOM query -> use the full fallback analyzer!
    if any(w in msg for w in ["project", "build", "components", "bom", "system", "robot", "irrigation", "monitoring", "detector", "automation"]):
        import asyncio
        # Reuse deterministic BOM engine cleanly
        loop_res = None
        try:
            # Synchronously compute since fallback is pure Python
            pass
        except Exception:
            pass
        if "irrigation" in msg or "robot" in msg or "automation" in msg or "monitoring" in msg or "components" in msg:
            return (
                "You can generate a full itemized Bill of Materials, cost estimate, wiring pinouts, and starter firmware on the **Analyze** page.\n\n"
                "Here is a quick summary for common builds:\n"
                "- **Smart Irrigation:** Arduino Uno / ESP8266, Capacitive Soil Moisture Sensor x2, 5V Relay, Submersible Water Pump, DHT11 (~Rs 1,650)\n"
                "- **Line Following Robot:** Arduino Uno, IR Sensor x2, L298N Motor Driver, 2x DC Gear Motors, 2WD Chassis, 18650 Batteries (~Rs 1,950)\n"
                "- **Home Automation:** ESP32 DevKit V1, 4-Channel Relay Module, DHT11, PIR Motion Sensor (~Rs 1,100)\n\n"
                "Type your exact project title in the **Analyze** page for an editable BOM and price comparison."
            )

    if any(w in msg for w in ["price", "cost", "how much", "rate", "cheapest"]):
        return (
            "## Popular Component Prices in India\n\n"
            "| Component | Amazon.in | Flipkart | Robu.in |\n"
            "|---|---|---|---|\n"
            "| Arduino Uno R3 | Rs 649 | Rs 610 | Rs 519 |\n"
            "| ESP32 DevKit V1 | Rs 399 | Rs 375 | Rs 319 |\n"
            "| ESP8266 NodeMCU V3 | Rs 299 | Rs 281 | Rs 239 |\n"
            "| DHT11 Sensor | Rs 119 | Rs 112 | Rs 95 |\n"
            "| HC-SR04 Ultrasonic | Rs 89 | Rs 84 | Rs 71 |\n"
            "| L298N Motor Driver | Rs 149 | Rs 140 | Rs 119 |\n"
            "| Raspberry Pi 4 (4GB) | Rs 5,499 | Rs 5,169 | Rs 4,399 |\n\n"
            "**Tip:** Robu.in and ElectronicsComp generally offer the lowest unit prices for raw modules and sensors."
        )

    if any(w in msg for w in ["buy", "purchase", "order", "shop", "store", "where"]):
        return (
            "## Where to Buy Electronics in India\n\n"
            "**Online Storefronts:**\n"
            "- **Robu.in** - Best unit prices for microcontrollers, sensors, and robotics parts\n"
            "- **ElectronicsComp.com** - Wide range of discrete ICs and prototyping components\n"
            "- **Amazon.in / Flipkart** - Fast shipping for starter kits and boards\n"
            "- **QuartzComponents.com** - Good for student project bundles\n\n"
            "**Major Local Electronics Markets:**\n"
            "- **Chennai:** Ritchie Street (Mount Road)\n"
            "- **Bengaluru:** SP Road (Sadar Patrappa Road)\n"
            "- **Mumbai:** Lamington Road\n"
            "- **Delhi:** Lajpat Rai Market & Nehru Place\n\n"
            "Use the **Nearby Stores** tab on the Analyze page to find physical shops near your city."
        )

    return (
        f"I can help with **\"{message}\"**.\n\n"
        "Try asking:\n"
        "- \"Price and specs of ESP32 DevKit\"\n"
        "- \"Compare Arduino Uno vs ESP32\"\n"
        "- \"How to wire HC-SR04 ultrasonic sensor\"\n"
        "- \"Where to buy electronics in India\"\n\n"
        "For full project BOM extraction, enter your project name in the **Analyze** page."
    )


class ChatMessage(BaseModel):
    role: str
    content: str


class ChatRequest(BaseModel):
    messages: List[ChatMessage]
    project_context: Optional[str] = None
    stream: bool = False


class ChatResponse(BaseModel):
    message: str
    tokens_used: Optional[int] = None


@router.post("", response_model=ChatResponse, include_in_schema=False)
@router.post("/", response_model=ChatResponse)
async def chat(request: ChatRequest):
    last_msg = request.messages[-1].content if request.messages else ""
    history = [{"role": m.role, "content": m.content} for m in request.messages[:-1]]

    if settings.OPENAI_API_KEY and settings.OPENAI_API_KEY.strip():
        try:
            from openai import AsyncOpenAI
            client = AsyncOpenAI(api_key=settings.OPENAI_API_KEY)
            system = SYSTEM_PROMPT
            if request.project_context:
                system += f"\n\nProject context: {request.project_context}"
            msgs = [{"role": "system", "content": system}]
            for m in request.messages[-20:]:
                msgs.append({"role": m.role, "content": m.content})
            response = await client.chat.completions.create(
                model="gpt-4o-mini", messages=msgs, temperature=0.7, max_tokens=1000
            )
            return ChatResponse(
                message=response.choices[0].message.content,
                tokens_used=response.usage.total_tokens if response.usage else None,
            )
        except Exception:
            pass

    if settings.GEMINI_API_KEY and settings.GEMINI_API_KEY.strip():
        import httpx
        system = SYSTEM_PROMPT
        if request.project_context:
            system += f"\n\nProject context: {request.project_context}"
        contents = []
        for m in request.messages[-20:]:
            role = "user" if m.role == "user" else "model"
            contents.append({"role": role, "parts": [{"text": m.content}]})
        for model in ("gemini-2.5-flash", "gemini-2.0-flash"):
            try:
                url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={settings.GEMINI_API_KEY}"
                payload = {
                    "systemInstruction": {"parts": [{"text": system}]},
                    "contents": contents,
                    "generationConfig": {"temperature": 0.7, "maxOutputTokens": 1000},
                }
                async with httpx.AsyncClient() as client:
                    resp = await client.post(url, json=payload, timeout=30.0)
                    resp.raise_for_status()
                    text = resp.json()["candidates"][0]["content"]["parts"][0]["text"]
                    return ChatResponse(message=text, tokens_used=None)
            except Exception:
                continue

    return ChatResponse(message=smart_response(last_msg, history), tokens_used=0)


@router.post("/stream")
async def chat_stream(request: ChatRequest):
    last_msg = request.messages[-1].content if request.messages else ""
    history = [{"role": m.role, "content": m.content} for m in request.messages[:-1]]

    if settings.OPENAI_API_KEY and settings.OPENAI_API_KEY.strip():
        try:
            from openai import AsyncOpenAI
            client = AsyncOpenAI(api_key=settings.OPENAI_API_KEY)
            system = SYSTEM_PROMPT
            if request.project_context:
                system += f"\n\nProject context: {request.project_context}"
            msgs = [{"role": "system", "content": system}]
            for m in request.messages[-20:]:
                msgs.append({"role": m.role, "content": m.content})

            async def generate():
                stream = await client.chat.completions.create(
                    model="gpt-4o-mini", messages=msgs, temperature=0.7, max_tokens=1000, stream=True
                )
                async for chunk in stream:
                    delta = chunk.choices[0].delta.content
                    if delta:
                        yield f"data: {json.dumps({'content': delta})}\n\n"
                yield "data: [DONE]\n\n"

            return StreamingResponse(generate(), media_type="text/event-stream")
        except Exception:
            pass

    if settings.GEMINI_API_KEY and settings.GEMINI_API_KEY.strip():
        import httpx
        system = SYSTEM_PROMPT
        if request.project_context:
            system += f"\n\nProject context: {request.project_context}"
        contents = []
        for m in request.messages[-20:]:
            role = "user" if m.role == "user" else "model"
            contents.append({"role": role, "parts": [{"text": m.content}]})

        url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:streamGenerateContent?alt=sse&key={settings.GEMINI_API_KEY}"
        payload = {
            "systemInstruction": {"parts": [{"text": system}]},
            "contents": contents,
            "generationConfig": {"temperature": 0.7, "maxOutputTokens": 1000},
        }
        try:
            async def generate_gemini():
                async with httpx.AsyncClient() as client:
                    async with client.stream("POST", url, json=payload, timeout=30.0) as resp:
                        resp.raise_for_status()
                        async for line in resp.aiter_lines():
                            if line.startswith("data: "):
                                data_str = line[6:].strip()
                                if not data_str:
                                    continue
                                try:
                                    data_json = json.loads(data_str)
                                    parts = data_json.get("candidates", [{}])[0].get("content", {}).get("parts", [])
                                    if parts and parts[0].get("text"):
                                        yield f"data: {json.dumps({'content': parts[0]['text']})}\n\n"
                                except Exception:
                                    pass
                yield "data: [DONE]\n\n"

            return StreamingResponse(generate_gemini(), media_type="text/event-stream")
        except Exception:
            pass

    response_text = smart_response(last_msg, history)

    async def stream_local():
        for word in response_text.split(" "):
            yield f"data: {json.dumps({'content': word + ' '})}\n\n"
            await asyncio.sleep(0.015)
        yield "data: [DONE]\n\n"

    return StreamingResponse(stream_local(), media_type="text/event-stream")
