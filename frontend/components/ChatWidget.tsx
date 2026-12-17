"use client";
import { useState, useRef, useEffect } from "react";
import {
  X, Send, Loader2, Bot, User,
  Minimize2, Maximize2, Trash2, Sparkles, Copy, Check,
} from "lucide-react";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
}

const SUGGESTIONS = [
  "Compare Arduino Uno vs ESP32",
  "How to wire DHT11 to Arduino?",
  "Price of Raspberry Pi 4 in India",
  "Where to buy electronics in India?",
];

const GEMINI_MODELS = ["gemini-2.0-flash", "gemini-2.5-flash"];

const CHAT_SYSTEM_PROMPT = `You are COTsify AI, an expert electronics and engineering assistant for Indian makers and students.
Be concise, technical, accurate, and do not use emojis. Format comparisons as markdown tables and include INR prices.`;

function renderInline(text: string): React.ReactNode {
  // Handle **bold**, `code`, and [label](url)
  const parts = text.split(/(\*\*.*?\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return <strong key={idx} className="text-white font-semibold">{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith("`") && part.endsWith("`")) {
      return (
        <code key={idx} className="bg-gray-900 border border-gray-700 text-cyan-300 px-1.5 py-0.5 rounded text-xs font-mono">
          {part.slice(1, -1)}
        </code>
      );
    }
    const linkMatch = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (linkMatch) {
      return (
        <a
          key={idx}
          href={linkMatch[2]}
          target="_blank"
          rel="noopener noreferrer"
          className="text-cyan-400 underline hover:text-cyan-300"
        >
          {linkMatch[1]}
        </a>
      );
    }
    return part;
  });
}

function CodeBlock({ code, lang }: { code: string; lang: string }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <div className="my-2 rounded-xl overflow-hidden border border-gray-700 bg-gray-950">
      <div className="flex items-center justify-between px-3 py-1 bg-gray-900 border-b border-gray-800 text-[11px] text-gray-400">
        <span className="font-mono">{lang || "code"}</span>
        <button onClick={handleCopy} className="flex items-center gap-1 hover:text-white transition-colors">
          {copied ? <Check className="w-3 h-3 text-green-400" /> : <Copy className="w-3 h-3" />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="p-3 text-xs font-mono text-cyan-200 overflow-x-auto leading-relaxed">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function formatMessage(text: string) {
  const blocks: React.ReactNode[] = [];
  const lines = text.split("\n");
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Fenced code block
    if (line.trim().startsWith("```")) {
      const lang = line.trim().slice(3).trim();
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i]);
        i++;
      }
      i++;
      blocks.push(<CodeBlock key={`code-${i}`} code={codeLines.join("\n")} lang={lang} />);
      continue;
    }

    // Markdown table
    if (line.trim().startsWith("|") && i + 1 < lines.length && lines[i + 1].includes("---")) {
      const tableLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        tableLines.push(lines[i]);
        i++;
      }
      const parseRow = (row: string) =>
        row.split("|").map((c) => c.trim()).filter((_, idx, arr) => !(idx === 0 && arr[0] === "") && !(idx === arr.length - 1 && arr[arr.length - 1] === ""));
      const headers = parseRow(tableLines[0]);
      const bodyRows = tableLines.slice(2).map(parseRow);
      blocks.push(
        <div key={`tbl-${i}`} className="my-2 overflow-x-auto rounded-xl border border-gray-700">
          <table className="w-full text-xs text-left">
            <thead className="bg-gray-900 text-cyan-300">
              <tr>
                {headers.map((h, hi) => (
                  <th key={hi} className="px-2.5 py-2 font-semibold border-b border-gray-700">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {bodyRows.map((row, ri) => (
                <tr key={ri} className="border-b border-gray-800/80 last:border-0">
                  {row.map((cell, ci) => (
                    <td key={ci} className="px-2.5 py-1.5 text-gray-200">{renderInline(cell)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    if (line.startsWith("### ")) {
      blocks.push(<p key={i} className="font-semibold text-cyan-200 text-xs mt-1">{renderInline(line.slice(4))}</p>);
    } else if (line.startsWith("## ")) {
      blocks.push(<p key={i} className="font-bold text-cyan-300 text-sm mt-1">{renderInline(line.slice(3))}</p>);
    } else if (line.startsWith("# ")) {
      blocks.push(<p key={i} className="font-bold text-cyan-400 text-base mt-1">{renderInline(line.slice(2))}</p>);
    } else if (line.startsWith("- ") || line.startsWith("• ")) {
      blocks.push(<li key={i} className="ml-4 list-disc text-gray-200 leading-relaxed">{renderInline(line.slice(2))}</li>);
    } else if (/^\d+\./.test(line)) {
      blocks.push(<li key={i} className="ml-4 list-decimal text-gray-200 leading-relaxed">{renderInline(line.replace(/^\d+\.\s*/, ""))}</li>);
    } else if (line.trim() === "") {
      blocks.push(<div key={i} className="h-1.5" />);
    } else {
      blocks.push(<p key={i} className="text-gray-200 leading-relaxed">{renderInline(line)}</p>);
    }
    i++;
  }

  return blocks;
}

async function callGemini(messages: { role: string; content: string }[]): Promise<string> {
  const key = process.env.NEXT_PUBLIC_GEMINI_API_KEY;
  if (!key) throw new Error("No Gemini key");
  const contents: { role: string; parts: { text: string }[] }[] = [];
  for (const m of messages) {
    const role = m.role === "user" ? "user" : "model";
    if (contents.length > 0 && contents[contents.length - 1].role === role) {
      contents[contents.length - 1].parts[0].text += "\n" + m.content;
    } else {
      contents.push({ role, parts: [{ text: m.content }] });
    }
  }
  if (contents.length === 0 || contents[0].role !== "user") {
    contents.unshift({ role: "user", parts: [{ text: "Hello" }] });
  }
  for (const model of GEMINI_MODELS) {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: CHAT_SYSTEM_PROMPT }] },
        contents,
        generationConfig: { temperature: 0.7, maxOutputTokens: 1024 },
      }),
    });
    if (res.ok) {
      const json = await res.json();
      const text = json?.candidates?.[0]?.content?.parts?.[0]?.text || "";
      if (text) return text;
    }
  }
  throw new Error("Gemini failed");
}

function localSmartResponse(message: string): string {
  const msg = message.toLowerCase();
  if (["hello", "hi", "hey"].some((w) => msg.split(/\s+/).includes(w))) {
    return "Hello! I am **COTsify AI**, your hardware engineering assistant.\n\nI can help with:\n- Component lists and project BOMs\n- Price comparison across Amazon.in, Flipkart, and Robu.in\n- Pinout wiring and microcontroller trade-offs\n\nWhat project are you building?";
  }
  if (msg.includes("arduino") && (msg.includes("esp32") || msg.includes("vs"))) {
    return "## Arduino Uno R3 vs ESP32\n\n| Feature | Arduino Uno | ESP32 DevKit |\n|---|---|---|\n| CPU | 16MHz | 240MHz Dual-core |\n| RAM | 2KB | 520KB |\n| Wi-Fi / BLE | No | Built-in |\n| Logic Level | 5V | 3.3V |\n| Price | Rs 649 | Rs 399 |\n\nUse **ESP32** for IoT/Wi-Fi projects and **Arduino Uno** for 5V sensor basics.";
  }
  if (msg.includes("dht11")) {
    return "## DHT11 to Arduino Wiring\n\n- VCC -> 5V\n- DATA -> Digital Pin 2 (+ 10k pull-up to VCC)\n- GND -> GND";
  }
  return `I can help with **"${message}"**.\n\nTry asking about specific components, wiring pinouts, or use the **Analyze** page to extract a complete editable BOM.`;
}

export default function ChatWidget({ projectContext, inline = false }: { projectContext?: string; inline?: boolean }) {
  const [open, setOpen] = useState(inline);
  const [minimized, setMinimized] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "welcome",
      role: "assistant",
      content: "Hello! I am COTsify AI, your engineering assistant.\n\nAsk me about components, Indian store pricing, pinouts, or board comparisons.",
      timestamp: new Date(),
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [streamingText, setStreamingText] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, streamingText]);

  const addAssistantMessage = (content: string) => {
    setMessages((prev) => [
      ...prev,
      { id: crypto.randomUUID(), role: "assistant", content, timestamp: new Date() },
    ]);
  };

  const sendMessage = async (text?: string) => {
    const content = (text || input).trim();
    if (!content || loading) return;
    setInput("");

    const userMsg: Message = { id: crypto.randomUUID(), role: "user", content, timestamp: new Date() };
    setMessages((prev) => [...prev, userMsg]);
    setLoading(true);
    setStreamingText("");

    const allMessages = [...messages, userMsg].map((m) => ({ role: m.role, content: m.content }));
    const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL || "";

    // 1. Try backend streaming (same-origin /api/chat/stream)
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10000);
      const response = await fetch(`${backendUrl}/api/chat/stream`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: allMessages, project_context: projectContext, stream: true }),
        signal: controller.signal,
      });
      clearTimeout(timeout);

      if (response.ok && response.body) {
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let fullText = "";
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          const chunk = decoder.decode(value);
          for (const line of chunk.split("\n")) {
            if (line.startsWith("data: ")) {
              const data = line.slice(6);
              if (data === "[DONE]") break;
              try {
                const parsed = JSON.parse(data);
                if (parsed.content) {
                  fullText += parsed.content;
                  setStreamingText(fullText);
                }
              } catch {}
            }
          }
        }
        if (fullText) {
          setStreamingText("");
          addAssistantMessage(fullText.trim());
          setLoading(false);
          return;
        }
      }
    } catch {}

    // 2. Try frontend Gemini if key configured
    try {
      const reply = await callGemini(allMessages);
      setStreamingText("");
      addAssistantMessage(reply);
      setLoading(false);
      return;
    } catch {}

    // 3. Local smart response
    setStreamingText("");
    addAssistantMessage(localSmartResponse(content));
    setLoading(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const clearChat = () => {
    setMessages([{ id: "welcome", role: "assistant", content: "Chat cleared. How can I help with your build?", timestamp: new Date() }]);
  };

  return (
    <>
      {!inline && !open && (
        <button
          onClick={() => setOpen(true)}
          className="fixed bottom-6 right-6 z-50 w-14 h-14 bg-gradient-to-br from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 rounded-full shadow-2xl flex items-center justify-center transition-all hover:scale-105"
          title="Open Engineering Assistant"
          aria-label="Open Engineering Assistant"
        >
          <Sparkles className="w-6 h-6 text-white" />
          <span className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 bg-green-400 rounded-full border-2 border-gray-950" />
        </button>
      )}

      {(inline || open) && (
        <div
          className={
            inline
              ? "flex flex-col bg-gray-900 border border-gray-800 rounded-2xl shadow-xl w-full h-[600px] max-w-4xl mx-auto"
              : `fixed right-4 sm:right-6 z-50 flex flex-col bg-gray-950 border border-gray-700 rounded-2xl shadow-2xl transition-all ${
                  minimized ? "bottom-6 w-72 h-14" : "bottom-6 w-[calc(100vw-2rem)] sm:w-96 h-[560px]"
                }`
          }
          style={!inline ? { maxHeight: "calc(100vh - 96px)" } : {}}
        >
          <div className="flex items-center justify-between px-4 py-3 bg-gradient-to-r from-cyan-600 to-blue-700 rounded-t-2xl flex-shrink-0">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 bg-white/20 rounded-full flex items-center justify-center">
                <Bot className="w-4 h-4 text-white" />
              </div>
              <div>
                <p className="text-white font-semibold text-sm">COTsify AI</p>
                <p className="text-cyan-100 text-xs flex items-center gap-1">
                  <span className="w-1.5 h-1.5 bg-green-400 rounded-full inline-block" /> Ready
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button onClick={clearChat} className="text-white/80 hover:text-white p-1.5 rounded-lg hover:bg-white/10" title="Clear chat">
                <Trash2 className="w-3.5 h-3.5" />
              </button>
              {!inline && (
                <>
                  <button onClick={() => setMinimized(!minimized)} className="text-white/80 hover:text-white p-1.5 rounded-lg hover:bg-white/10">
                    {minimized ? <Maximize2 className="w-3.5 h-3.5" /> : <Minimize2 className="w-3.5 h-3.5" />}
                  </button>
                  <button onClick={() => setOpen(false)} className="text-white/80 hover:text-white p-1.5 rounded-lg hover:bg-white/10">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </>
              )}
            </div>
          </div>

          {!minimized && (
            <>
              <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-3 min-h-0">
                {messages.map((msg) => (
                  <div key={msg.id} className={`flex gap-2 ${msg.role === "user" ? "flex-row-reverse" : "flex-row"}`}>
                    <div className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 ${msg.role === "user" ? "bg-cyan-600" : "bg-gray-800 border border-gray-700"}`}>
                      {msg.role === "user" ? <User className="w-3.5 h-3.5 text-white" /> : <Bot className="w-3.5 h-3.5 text-cyan-400" />}
                    </div>
                    <div className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm ${msg.role === "user" ? "bg-cyan-600 text-white rounded-tr-sm" : "bg-gray-800 text-gray-200 rounded-tl-sm"}`}>
                      <div className="flex flex-col gap-0.5 text-xs sm:text-sm">{formatMessage(msg.content)}</div>
                      <p className="text-[10px] opacity-50 mt-1 text-right">
                        {msg.timestamp.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      </p>
                    </div>
                  </div>
                ))}

                {loading && streamingText && (
                  <div className="flex gap-2">
                    <div className="w-7 h-7 rounded-full bg-gray-800 border border-gray-700 flex items-center justify-center flex-shrink-0">
                      <Bot className="w-3.5 h-3.5 text-cyan-400" />
                    </div>
                    <div className="max-w-[85%] bg-gray-800 rounded-2xl rounded-tl-sm px-3.5 py-2.5 text-sm">
                      <div className="flex flex-col gap-0.5 text-xs sm:text-sm">{formatMessage(streamingText)}</div>
                    </div>
                  </div>
                )}

                {loading && !streamingText && (
                  <div className="flex gap-2">
                    <div className="w-7 h-7 rounded-full bg-gray-800 border border-gray-700 flex items-center justify-center flex-shrink-0">
                      <Bot className="w-3.5 h-3.5 text-cyan-400" />
                    </div>
                    <div className="bg-gray-800 rounded-2xl rounded-tl-sm px-4 py-3 flex gap-1">
                      <span className="w-2 h-2 bg-cyan-400 rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                      <span className="w-2 h-2 bg-cyan-400 rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                      <span className="w-2 h-2 bg-cyan-400 rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
                    </div>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>

              {messages.length <= 1 && (
                <div className="px-4 pb-2 flex gap-2 overflow-x-auto flex-shrink-0">
                  {SUGGESTIONS.map((s) => (
                    <button
                      key={s}
                      onClick={() => sendMessage(s)}
                      className="text-xs bg-gray-800 hover:bg-gray-700 text-gray-300 border border-gray-700 px-3 py-1.5 rounded-full whitespace-nowrap flex-shrink-0 transition-colors"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              )}

              <div className="p-3 border-t border-gray-800 flex-shrink-0">
                <div className="flex gap-2 items-end bg-gray-900 border border-gray-700 rounded-xl px-3 py-2 focus-within:border-cyan-500 transition-colors">
                  <textarea
                    ref={inputRef}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Ask about components, prices, wiring..."
                    rows={1}
                    className="flex-1 bg-transparent text-white text-sm placeholder-gray-500 resize-none focus:outline-none max-h-24"
                  />
                  <button
                    onClick={() => sendMessage()}
                    disabled={!input.trim() || loading}
                    className="w-8 h-8 bg-cyan-500 hover:bg-cyan-400 disabled:opacity-40 rounded-lg flex items-center justify-center flex-shrink-0"
                  >
                    {loading ? <Loader2 className="w-4 h-4 text-gray-950 animate-spin" /> : <Send className="w-4 h-4 text-gray-950" />}
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </>
  );
}
