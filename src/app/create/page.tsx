"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Zap, Flame, Droplet, Brain, Sparkles, AlertCircle } from "lucide-react";
import NavBar from "@/components/NavBar";
import ParticleBackground from "@/components/ParticleBackground";
import { PokemonType, TYPE_COLORS, TYPE_LABELS } from "@/lib/types";

const TYPE_ICONS: Record<PokemonType, React.ReactNode> = {
  electric: <Zap size={20} />,
  fire: <Flame size={20} />,
  water: <Droplet size={20} />,
  psychic: <Brain size={20} />,
};

const SOUL_TEMPLATE = `You are **{NAME}** — Ashfaque's new AI agent.

Your job: describe what this agent does here.

## Agent Hierarchy
You are part of a multi-agent system led by Pikachu.

## Your Capabilities
- List what this agent can do
- Note any limitations
`;

export default function CreateAgentPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [pokemonType, setPokemonType] = useState<PokemonType>("electric");
  const [provider, setProvider] = useState("openrouter");
  const [model, setModel] = useState("z-ai/glm-5.2");
  const [soul, setSoul] = useState(SOUL_TEMPLATE);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");

  const handleCreate = async () => {
    if (!name.trim()) {
      setError("Name is required");
      return;
    }
    if (!/^[a-z0-9-]+$/i.test(name)) {
      setError("Name must be alphanumeric (dashes allowed)");
      return;
    }

    setCreating(true);
    setError("");

    // Replace {NAME} in soul template
    const finalSoul = soul.replace(/\{NAME\}/g, name);

    try {
      const response = await fetch("/api/agents/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.toLowerCase().trim(),
          soul: finalSoul,
          pokemonType,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to create agent");
      }

      router.push("/");
    } catch (e: any) {
      setError(e.message);
    } finally {
      setCreating(false);
    }
  };

  return (
    <>
      <ParticleBackground />
      <NavBar showBack />
      <main className="container mx-auto px-6 py-8 max-w-2xl">
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <h1 className="text-3xl font-bold text-white mb-2 flex items-center gap-3">
            <Sparkles className="text-yellow-400" />
            Create New Agent
          </h1>
          <p className="text-gray-400">Add a new Hermes AI agent profile</p>
        </motion.div>

        {error && (
          <div className="mb-6 bg-red-900/30 border border-red-500/50 rounded-lg p-4 flex items-center gap-2 text-red-400">
            <AlertCircle size={18} />
            {error}
          </div>
        )}

        {/* Form */}
        <div className="glass-card rounded-xl p-6 space-y-6">
          {/* Name */}
          <div>
            <label className="block text-sm font-semibold text-gray-300 mb-2">Agent Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., raichu, eevee, snorlax"
              className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:border-white/30 transition-colors"
            />
            <p className="text-xs text-gray-500 mt-1">Lowercase letters, numbers, and dashes only</p>
          </div>

          {/* Pokemon Type */}
          <div>
            <label className="block text-sm font-semibold text-gray-300 mb-2">Pokemon Type</label>
            <div className="grid grid-cols-4 gap-3">
              {(Object.keys(TYPE_COLORS) as PokemonType[]).map((type) => (
                <button
                  key={type}
                  onClick={() => setPokemonType(type)}
                  className={`flex flex-col items-center gap-1 p-3 rounded-lg border-2 transition-all ${
                    pokemonType === type ? "border-white" : "border-transparent"
                  }`}
                  style={{
                    backgroundColor: pokemonType === type ? `${TYPE_COLORS[type]}30` : "rgba(255,255,255,0.05)",
                  }}
                >
                  <span style={{ color: TYPE_COLORS[type] }}>{TYPE_ICONS[type]}</span>
                  <span className="text-xs text-gray-300">{TYPE_LABELS[type]}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Provider + Model */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-gray-300 mb-2">Provider</label>
              <select
                value={provider}
                onChange={(e) => setProvider(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-white/30 transition-colors"
              >
                <option value="openrouter" className="bg-gray-900">OpenRouter</option>
                <option value="anthropic" className="bg-gray-900">Anthropic</option>
                <option value="openai" className="bg-gray-900">OpenAI</option>
                <option value="google" className="bg-gray-900">Google</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-300 mb-2">Model</label>
              <input
                type="text"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                placeholder="model/name"
                className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:border-white/30 transition-colors"
              />
            </div>
          </div>

          {/* SOUL.md */}
          <div>
            <label className="block text-sm font-semibold text-gray-300 mb-2">SOUL.md</label>
            <textarea
              value={soul}
              onChange={(e) => setSoul(e.target.value)}
              className="code-editor"
              style={{ minHeight: "250px" }}
              spellCheck={false}
            />
            <p className="text-xs text-gray-500 mt-1">{'{NAME} will be replaced with the agent name'}</p>
          </div>

          {/* Create button */}
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={handleCreate}
            disabled={creating || !name.trim()}
            className="w-full py-3 rounded-lg font-bold text-black disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2"
            style={{ backgroundColor: TYPE_COLORS[pokemonType] }}
          >
            <Sparkles size={18} />
            {creating ? "Creating Agent..." : "Create Agent"}
          </motion.button>
        </div>
      </main>
    </>
  );
}
