"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { useParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Send, Settings as SettingsIcon, Plus, MessageCircle, Download, Zap, Flame, Droplet, Brain } from "lucide-react";
import Link from "next/link";
import NavBar from "@/components/NavBar";
import ParticleBackground from "@/components/ParticleBackground";
import { AgentInfo, PokemonType, TYPE_COLORS, TYPE_LABELS } from "@/lib/types";
import { toast } from "sonner";

const TYPE_ICONS: Record<PokemonType, React.ReactNode> = {
  electric: <Zap size={16} />,
  fire: <Flame size={16} />,
  water: <Droplet size={16} />,
  psychic: <Brain size={16} />,
};

interface Message {
  role: "user" | "agent";
  content: string;
  streaming?: boolean;
}

interface Session {
  id: string;
  title: string;
  source: string;
  created_at: string;
  updated_at: string;
}

export default function ChatPage() {
  const params = useParams();
  const agentName = params.name as string;

  const [agent, setAgent] = useState<AgentInfo | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [loadingSessions, setLoadingSessions] = useState(true);
  const [importing, setImporting] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  useEffect(() => {
    fetch("/api/agents")
      .then((r) => r.json())
      .then((data: AgentInfo[]) => {
        if (Array.isArray(data)) {
          const found = data.find((a) => a.name === agentName);
          if (found) setAgent(found);
        }
      });
  }, [agentName]);

  const fetchSessions = useCallback(() => {
    fetch(`/api/agents/${agentName}/sessions`)
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setSessions(data);
        }
      })
      .finally(() => setLoadingSessions(false));
  }, [agentName]);

  useEffect(() => {
    fetchSessions();
  }, [fetchSessions]);

  const loadSession = async (sessionId: string) => {
    setCurrentSessionId(sessionId);
    try {
      const res = await fetch(`/api/agents/${agentName}/sessions/${sessionId}`);
      const data = await res.json();
      if (Array.isArray(data)) {
        setMessages(
          data.map((m: { role: string; content: string }) => ({
            role: m.role === "user" ? "user" : "agent",
            content: m.content,
          }))
        );
      }
    } catch {
      toast.error("Failed to load session");
    }
  };

  const startNewChat = () => {
    setMessages([]);
    setCurrentSessionId(null);
    setInput("");
  };

  const handleImportTelegram = async () => {
    setImporting(true);
    try {
      const res = await fetch(`/api/agents/${agentName}/import-telegram`, { method: "POST" });
      const data = await res.json();
      if (res.ok) {
        toast.success(`Imported ${data.imported} Telegram session${data.imported !== 1 ? "s" : ""}`);
        fetchSessions();
      } else {
        toast.error(data.error || "Import failed");
      }
    } catch {
      toast.error("Connection error");
    } finally {
      setImporting(false);
    }
  };

  const sendMessage = async () => {
    if (!input.trim() || isStreaming) return;

    const userMessage = input.trim();
    setInput("");

    setMessages((prev) => [...prev, { role: "user", content: userMessage }]);
    setMessages((prev) => [...prev, { role: "agent", content: "", streaming: true }]);
    setIsStreaming(true);

    try {
      const response = await fetch(`/api/agents/${agentName}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: userMessage,
          session_id: currentSessionId ?? undefined,
        }),
      });

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();

      if (!reader) return;

      let fullContent = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const text = decoder.decode(value, { stream: true });
        const lines = text.split("\n");

        for (const line of lines) {
          if (line.startsWith("data: ")) {
            try {
              const data = JSON.parse(line.slice(6));
              if (data.content !== undefined) {
                fullContent += data.content;
                setMessages((prev) => {
                  const updated = [...prev];
                  const lastAgent = updated[updated.length - 1];
                  if (lastAgent && lastAgent.role === "agent") {
                    lastAgent.content = fullContent;
                  }
                  return [...updated];
                });
              }
              if (data.sessionId) {
                setCurrentSessionId(data.sessionId);
              }
              if (data.done) {
                setMessages((prev) => {
                  const updated = [...prev];
                  const lastAgent = updated[updated.length - 1];
                  if (lastAgent && lastAgent.role === "agent") {
                    lastAgent.streaming = false;
                  }
                  return [...updated];
                });
                fetchSessions();
              }
              if (data.error) {
                setMessages((prev) => {
                  const updated = [...prev];
                  const lastAgent = updated[updated.length - 1];
                  if (lastAgent && lastAgent.role === "agent") {
                    lastAgent.content = `⚠️ Error: ${data.error}`;
                    lastAgent.streaming = false;
                  }
                  return [...updated];
                });
              }
            } catch {
              // partial JSON, ignore
            }
          }
        }
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Unknown error";
      setMessages((prev) => {
        const updated = [...prev];
        const lastAgent = updated[updated.length - 1];
        if (lastAgent && lastAgent.role === "agent") {
          lastAgent.content = `⚠️ Connection error: ${msg}`;
          lastAgent.streaming = false;
        }
        return [...updated];
      });
    } finally {
      setIsStreaming(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const typeColor = agent ? TYPE_COLORS[agent.type] : "#666";
  const typeLabel = agent ? TYPE_LABELS[agent.type] : "Unknown";
  const isOffline = agent ? agent.status !== "online" : false;

  return (
    <>
      <ParticleBackground />
      <NavBar showBack rightContent={
        agent && (
          <Link href={`/config/${agent.name}`}>
            <button className="flex items-center gap-1 px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-gray-300 text-sm transition-colors">
              <SettingsIcon size={16} />
              <span className="hidden md:inline">Config</span>
            </button>
          </Link>
        )
      } />
      <div className="flex h-[calc(100vh-64px)]">
        {/* Session sidebar */}
        <aside className="glass-sidebar w-72 sidebar-mobile-hidden flex-col border-r border-white/5">
          <div className="p-3 border-b border-white/5">
            <button
              onClick={startNewChat}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg font-semibold text-sm transition-all"
              style={{ backgroundColor: typeColor, color: "#000" }}
            >
              <Plus size={16} />
              New Chat
            </button>
          </div>
          <div className="p-3 border-b border-white/5">
            <button
              onClick={handleImportTelegram}
              disabled={importing}
              className="w-full flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-gray-300 text-sm font-medium transition-colors disabled:opacity-50"
            >
              <Download size={14} />
              {importing ? "Importing..." : "Import Telegram History"}
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-2">
            {loadingSessions ? (
              <p className="text-xs text-gray-500 p-2">Loading sessions...</p>
            ) : sessions.length === 0 ? (
              <p className="text-xs text-gray-500 p-2">No saved sessions yet.</p>
            ) : (
              <div className="space-y-1">
                {sessions.map((s) => (
                  <div
                    key={s.id}
                    onClick={() => loadSession(s.id)}
                    className={`session-item ${currentSessionId === s.id ? "active" : ""}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm text-gray-200 truncate flex-1">{s.title}</span>
                      {s.source === "telegram" ? (
                        <span className="badge badge-telegram">TG</span>
                      ) : (
                        <span className="badge badge-web">Web</span>
                      )}
                    </div>
                    <div className="text-xs text-gray-500 mt-0.5">
                      {new Date(s.updated_at).toLocaleDateString()}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>

        {/* Chat area */}
        <main className="flex-1 flex flex-col h-full max-w-4xl mx-auto w-full">
          {/* Agent header */}
          {agent && (
            <div
              className="flex-none flex items-center gap-3 px-4 md:px-6 py-3 border-b border-white/10"
              style={{ background: `linear-gradient(90deg, ${typeColor}15, transparent)` }}
            >
              <div className="avatar-ring" style={{ ["--ring-color" as string]: typeColor }}>
                <img
                  src={agent.spriteUrl}
                  alt={agent.displayName}
                  className="w-10 h-10 md:w-12 md:h-12 rounded-full"
                />
              </div>
              <div>
                <h2 className="text-base md:text-lg font-bold text-white">{agent.displayName}</h2>
                <div className="flex items-center gap-2 text-xs text-gray-400">
                  <span className="flex items-center gap-1" style={{ color: typeColor }}>
                    {TYPE_ICONS[agent.type]}
                    {typeLabel}
                  </span>
                  <span>•</span>
                  <span>{agent.model}</span>
                  {isOffline && (
                    <>
                      <span>•</span>
                      <span className="text-red-400">Disconnected</span>
                    </>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Messages */}
          <div className="flex-1 overflow-y-auto px-4 py-6 space-y-4">
            {messages.length === 0 && (
              <div className="flex flex-col items-center justify-center h-full text-center">
                <motion.img
                  src={agent?.spriteUrl || ""}
                  alt={agent?.displayName || ""}
                  className="w-24 h-24 md:w-32 md:h-32 mb-4"
                  animate={{ y: [0, -10, 0] }}
                  transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
                />
                <h3 className="text-lg md:text-xl font-bold text-white mb-2">Chat with {agent?.displayName}</h3>
                <p className="text-gray-400">Send a message to start the conversation!</p>
              </div>
            )}

            <AnimatePresence>
              {messages.map((msg, idx) => (
                <motion.div
                  key={idx}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.3 }}
                  className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  <div className={`chat-bubble ${msg.role === "user" ? "chat-bubble-user" : "chat-bubble-agent"}`}>
                    {msg.streaming && !msg.content ? (
                      <div className="typing-indicator" style={{ color: typeColor }}>
                        <span />
                        <span />
                        <span />
                      </div>
                    ) : (
                      <div className="whitespace-pre-wrap">
                        {msg.content}
                        {msg.streaming && <span className="inline-block w-2 h-4 bg-current ml-1 animate-pulse" />}
                      </div>
                    )}
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
            <div ref={messagesEndRef} />
          </div>

          {/* Input */}
          <div className="flex-none px-4 py-4 border-t border-white/10 glass-card">
            <div className="flex gap-2">
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={isOffline ? "Agent is offline..." : `Message ${agent?.displayName || "agent"}...`}
                rows={1}
                className="flex-1 bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:border-white/30 resize-none disabled:opacity-50"
                style={{ minHeight: "48px", maxHeight: "120px" }}
                disabled={isStreaming || isOffline}
              />
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={sendMessage}
                disabled={!input.trim() || isStreaming || isOffline}
                className="flex-none px-5 py-3 rounded-lg font-semibold text-black disabled:opacity-30 disabled:cursor-not-allowed transition-all"
                style={{ backgroundColor: typeColor }}
              >
                <Send size={18} />
              </motion.button>
            </div>
          </div>
        </main>
      </div>
    </>
  );
}
