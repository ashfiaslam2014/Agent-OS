"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import Link from "next/link";
import { Settings as SettingsIcon, MessageCircle, Zap, Flame, Droplet, Brain, Wifi, WifiOff } from "lucide-react";
import NavBar from "@/components/NavBar";
import ParticleBackground from "@/components/ParticleBackground";
import { AgentInfo, PokemonType, TYPE_COLORS, TYPE_LABELS, POKEMON_DATA } from "@/lib/types";

const TYPE_ICONS: Record<PokemonType, React.ReactNode> = {
  electric: <Zap size={14} />,
  fire: <Flame size={14} />,
  water: <Droplet size={14} />,
  psychic: <Brain size={14} />,
};

const GLOW_CLASS: Record<PokemonType, string> = {
  electric: "glow-electric glow-electric-hover",
  fire: "glow-fire glow-fire-hover",
  water: "glow-water glow-water-hover",
  psychic: "glow-psychic glow-psychic-hover",
};

const ARTWORK_BASE = "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork";

export default function Home() {
  const [agents, setAgents] = useState<AgentInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/agents")
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setAgents(data);
        } else {
          setError(data.error || "Failed to load agents");
        }
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : "Failed to load"))
      .finally(() => setLoading(false));
  }, []);

  return (
    <>
      <ParticleBackground />
      <NavBar />
      <div className="flex h-[calc(100vh-64px)]">
        {/* Sidebar */}
        <aside className="glass-sidebar w-64 sidebar-mobile-hidden flex-col border-r border-white/5">
          <div className="p-4">
            <h2 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3">Agents</h2>
            <div className="space-y-1">
              {agents.map((agent) => (
                <Link key={agent.name} href={`/chat/${agent.name}`}>
                  <div className="flex items-center gap-3 p-2 rounded-lg hover:bg-white/5 transition-colors cursor-pointer">
                    <img
                      src={`${ARTWORK_BASE}/${POKEMON_DATA[agent.name]?.spriteId || 132}.png`}
                      alt={agent.displayName}
                      className="w-10 h-10"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-semibold text-gray-200 truncate">{agent.displayName}</div>
                      <div className="flex items-center gap-1.5">
                        {agent.status === "online" ? (
                          <div className="status-online" style={{ width: 6, height: 6 }} />
                        ) : (
                          <div className="w-1.5 h-1.5 rounded-full bg-gray-600" />
                        )}
                        <span className="text-xs text-gray-500 truncate">{agent.model}</span>
                      </div>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </aside>

        {/* Main content */}
        <main className="flex-1 overflow-y-auto px-4 md:px-6 py-8 md:py-12">
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="text-center mb-10 md:mb-12"
          >
            <h1 className="text-3xl md:text-5xl font-bold mb-3 bg-gradient-to-r from-yellow-400 via-orange-400 via-blue-400 to-pink-400 bg-clip-text text-transparent">
              Agent Hub
            </h1>
            <p className="text-gray-400 text-base md:text-lg">Chat with and manage your Hermes AI agents</p>
          </motion.div>

          {loading && (
            <div className="flex flex-col items-center justify-center py-20">
              <div className="pokemon-spinner text-yellow-400" />
              <p className="mt-4 text-gray-400">Loading agents...</p>
            </div>
          )}

          {error && (
            <div className="max-w-md mx-auto bg-red-900/30 border border-red-500/50 rounded-lg p-4 text-center">
              <p className="text-red-400">{error}</p>
            </div>
          )}

          {!loading && !error && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6 max-w-6xl mx-auto">
              {agents.map((agent, idx) => (
                <motion.div
                  key={agent.name}
                  initial={{ opacity: 0, y: 30 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4, delay: idx * 0.1 }}
                  whileHover={{ rotateY: 5, rotateX: -5, scale: 1.05 }}
                  style={{ transformStyle: "preserve-3d", perspective: 1000 }}
                >
                  <div className={`glass-card rounded-2xl overflow-hidden ${GLOW_CLASS[agent.type]} transition-all duration-300`}>
                    <div
                      className="h-1.5"
                      style={{ backgroundColor: TYPE_COLORS[agent.type] }}
                    />

                    <Link href={`/chat/${agent.name}`}>
                      <div className="p-4 md:p-6 flex flex-col items-center">
                        <motion.div
                          whileHover={{ y: -8, scale: 1.1 }}
                          transition={{ type: "spring", stiffness: 300 }}
                          className="mb-3 md:mb-4"
                        >
                          <img
                            src={agent.spriteUrl}
                            alt={agent.displayName}
                            className="w-20 h-20 md:w-24 md:h-24"
                          />
                        </motion.div>

                        <h3 className="text-lg md:text-xl font-bold text-white mb-2">{agent.displayName}</h3>

                        <div
                          className="type-badge mb-3 flex items-center gap-1"
                          style={{ backgroundColor: TYPE_COLORS[agent.type], color: "#000" }}
                        >
                          {TYPE_ICONS[agent.type]}
                          {TYPE_LABELS[agent.type]}
                        </div>

                        <p className="text-xs text-gray-400 mb-1">Model: <span className="text-gray-300">{agent.model}</span></p>

                        <div className="flex items-center gap-2 mb-4">
                          {agent.status === "online" ? (
                            <>
                              <div className="status-online" />
                              <span className="text-green-400 text-xs flex items-center gap-1">
                                <Wifi size={10} />
                                Online
                              </span>
                            </>
                          ) : (
                            <>
                              <div className="w-2.5 h-2.5 rounded-full bg-gray-600" />
                              <span className="text-gray-500 text-xs flex items-center gap-1">
                                <WifiOff size={10} />
                                Offline
                              </span>
                            </>
                          )}
                        </div>

                        <p className="text-xs text-gray-500 text-center mb-4 line-clamp-2">{agent.soulExcerpt}</p>

                        <div className="flex gap-2 w-full">
                          <div className="flex-1 flex items-center justify-center gap-1 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-gray-300 text-sm font-medium transition-colors">
                            <MessageCircle size={14} />
                            Chat
                          </div>
                        </div>
                      </div>
                    </Link>

                    <Link href={`/config/${agent.name}`} className="block">
                      <div className="px-4 md:px-6 py-3 border-t border-white/5 flex items-center justify-center gap-1 text-gray-400 hover:text-white hover:bg-white/5 text-xs transition-colors">
                        <SettingsIcon size={12} />
                        Edit Config
                      </div>
                    </Link>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </main>
      </div>
    </>
  );
}
