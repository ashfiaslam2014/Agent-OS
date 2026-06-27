"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { motion } from "framer-motion";
import { Save, RotateCcw, Check, AlertCircle, Cloud } from "lucide-react";
import NavBar from "@/components/NavBar";
import ParticleBackground from "@/components/ParticleBackground";
import { AgentInfo, TYPE_COLORS } from "@/lib/types";
import { toast } from "sonner";
import yaml from "js-yaml";

interface OpenRouterModel {
  id: string;
  name: string;
  context_length?: number;
  pricing?: { prompt: string; completion: string };
}

interface ModelGroup {
  provider: string;
  models: OpenRouterModel[];
}

export default function ConfigPage() {
  const params = useParams();
  const agentName = params.name as string;

  const [agent, setAgent] = useState<AgentInfo | null>(null);
  const [activeTab, setActiveTab] = useState<"form" | "soul" | "raw">("form");
  const [soulContent, setSoulContent] = useState("");
  const [configContent, setConfigContent] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Form fields
  const [model, setModel] = useState("");
  const [provider, setProvider] = useState("");
  const [allowedUsers, setAllowedUsers] = useState("");
  const [allowedChats, setAllowedChats] = useState("");
  const [requireMention, setRequireMention] = useState(true);
  const [exclusiveBotMentions, setExclusiveBotMentions] = useState(true);

  // Model picker
  const [modelGroups, setModelGroups] = useState<ModelGroup[]>([]);
  const [modelsLoading, setModelsLoading] = useState(false);
  const [modelSearch, setModelSearch] = useState("");

  useEffect(() => {
    Promise.all([
      fetch("/api/agents").then((r) => r.json()),
      fetch(`/api/agents/${agentName}/config`).then((r) => r.json()),
    ]).then(([agentsData, configData]) => {
      if (Array.isArray(agentsData)) {
        const found = (agentsData as AgentInfo[]).find((a) => a.name === agentName);
        if (found) setAgent(found);
      }
      if (configData.soul !== undefined) setSoulContent(configData.soul);
      if (configData.config !== undefined) {
        setConfigContent(configData.config);
        try {
          const parsed = yaml.load(configData.config) as Record<string, unknown>;
          const modelCfg = parsed.model as Record<string, string> | undefined;
          const tgCfg = parsed.telegram as Record<string, unknown> | undefined;
          setModel(modelCfg?.default || "");
          setProvider(modelCfg?.provider || "");
          if (tgCfg) {
            setAllowedUsers(String(tgCfg.allowed_users || ""));
            setAllowedChats(String(tgCfg.allowed_chats || ""));
            setRequireMention(tgCfg.require_mention !== false);
            setExclusiveBotMentions(tgCfg.exclusive_bot_mentions !== false);
          }
        } catch {
          // config parse error — keep raw tab
        }
      }
    }).finally(() => setLoading(false));
  }, [agentName]);

  // Fetch OpenRouter models
  useEffect(() => {
    setModelsLoading(true);
    fetch("https://openrouter.ai/api/v1/models")
      .then((r) => r.json())
      .then((data: { data: OpenRouterModel[] }) => {
        const models = data.data || [];
        const groups: Record<string, OpenRouterModel[]> = {};
        for (const m of models) {
          const prov = m.id.split("/")[0] || "other";
          if (!groups[prov]) groups[prov] = [];
          groups[prov].push(m);
        }
        const grouped = Object.entries(groups)
          .map(([provider, models]) => ({ provider, models }))
          .sort((a, b) => a.provider.localeCompare(b.provider));
        setModelGroups(grouped);
      })
      .catch(() => {
        // offline — model picker will be empty
      })
      .finally(() => setModelsLoading(false));
  }, []);

  const buildConfigYaml = (): string => {
    const config: Record<string, unknown> = {
      model: { default: model, provider },
      telegram: {
        require_mention: requireMention,
        exclusive_bot_mentions: exclusiveBotMentions,
      },
    };
    if (allowedUsers) {
      (config.telegram as Record<string, unknown>).allowed_users = allowedUsers;
    }
    if (allowedChats) {
      (config.telegram as Record<string, unknown>).allowed_chats = allowedChats;
    }
    return yaml.dump(config, { indent: 2 });
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const configToSave = activeTab === "raw" ? configContent : buildConfigYaml();
      const response = await fetch(`/api/agents/${agentName}/config`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          soul: activeTab === "soul" ? soulContent : undefined,
          config: activeTab === "soul" ? undefined : configToSave,
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Save failed");
      }

      toast.success("Saved successfully!");
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Save failed";
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleRestart = async () => {
    toast.info("Restarting gateway...");
    try {
      const res = await fetch(`/api/agents/${agentName}/config`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ config: buildConfigYaml() }),
      });
      if (res.ok) {
        toast.success("Config saved. Gateway will restart on next message.");
      }
    } catch {
      toast.error("Restart failed");
    }
  };

  const typeColor = agent ? TYPE_COLORS[agent.type] : "#666";

  const filteredGroups = modelGroups.map((g) => ({
    ...g,
    models: g.models.filter((m) =>
      m.id.toLowerCase().includes(modelSearch.toLowerCase()) ||
      m.name.toLowerCase().includes(modelSearch.toLowerCase())
    ),
  })).filter((g) => g.models.length > 0);

  return (
    <>
      <ParticleBackground />
      <NavBar showBack />
      <main className="container mx-auto px-4 md:px-6 py-8 max-w-6xl">
        {loading ? (
          <div className="flex flex-col items-center py-20">
            <div className="pokemon-spinner" style={{ color: typeColor }} />
            <p className="mt-4 text-gray-400">Loading config...</p>
          </div>
        ) : (
          <>
            {/* Header */}
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex items-center gap-4 mb-6"
            >
              {agent && (
                <img src={agent.spriteUrl} alt={agent.displayName} className="w-12 h-12 md:w-16 md:h-16" />
              )}
              <div>
                <h1 className="text-xl md:text-2xl font-bold text-white">{agent?.displayName} — Config</h1>
                <p className="text-gray-400 text-sm">Edit agent settings</p>
              </div>
            </motion.div>

            {/* Tabs */}
            <div className="flex gap-2 mb-6 flex-wrap">
              {(["form", "soul", "raw"] as const).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={`px-4 py-2 rounded-lg font-semibold text-sm transition-all ${
                    activeTab === tab
                      ? "text-black"
                      : "bg-white/5 text-gray-400 hover:text-white hover:bg-white/10"
                  }`}
                  style={activeTab === tab ? { backgroundColor: typeColor } : {}}
                >
                  {tab === "form" ? "Settings" : tab === "soul" ? "SOUL.md" : "Raw YAML"}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Left: Editor */}
              <div>
                {activeTab === "form" && (
                  <div className="glass-card rounded-xl p-6 space-y-5">
                    {/* Model Picker */}
                    <div>
                      <label className="block text-sm font-semibold text-gray-300 mb-2 flex items-center gap-2">
                        <Cloud size={16} />
                        Model
                      </label>
                      <input
                        type="text"
                        value={modelSearch}
                        onChange={(e) => setModelSearch(e.target.value)}
                        placeholder="Search models..."
                        className="w-full mb-2 bg-white/5 border border-white/10 rounded-lg px-4 py-2 text-white text-sm placeholder-gray-500 focus:outline-none focus:border-white/30"
                      />
                      <select
                        value={model}
                        onChange={(e) => {
                          setModel(e.target.value);
                          const prov = e.target.value.split("/")[0];
                          if (prov) setProvider(prov);
                        }}
                        className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-white text-sm focus:outline-none focus:border-white/30"
                      >
                        <option value="" className="bg-gray-900">Select a model...</option>
                        {modelsLoading && <option disabled className="bg-gray-900">Loading models...</option>}
                        {filteredGroups.map((group) => (
                          <optgroup key={group.provider} label={group.provider} className="bg-gray-900">
                            {group.models.slice(0, 50).map((m) => (
                              <option key={m.id} value={m.id} className="bg-gray-900">
                                {m.id} {m.context_length ? `(${Math.round(m.context_length / 1000)}k ctx)` : ""}
                              </option>
                            ))}
                          </optgroup>
                        ))}
                      </select>
                      {model && (
                        <p className="text-xs text-gray-500 mt-1">
                          Provider: <span className="text-gray-300">{provider}</span>
                        </p>
                      )}
                    </div>

                    {/* Provider */}
                    <div>
                      <label className="block text-sm font-semibold text-gray-300 mb-2">Provider</label>
                      <input
                        type="text"
                        value={provider}
                        onChange={(e) => setProvider(e.target.value)}
                        className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-white text-sm focus:outline-none focus:border-white/30"
                      />
                    </div>

                    {/* Telegram Settings */}
                    <div className="border-t border-white/10 pt-4">
                      <h3 className="text-sm font-bold text-gray-300 mb-3">Telegram Settings</h3>

                      <div className="space-y-3">
                        <div>
                          <label className="block text-xs text-gray-400 mb-1">Allowed Users (comma-separated)</label>
                          <input
                            type="text"
                            value={allowedUsers}
                            onChange={(e) => setAllowedUsers(e.target.value)}
                            placeholder="8799499046"
                            className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-2 text-white text-sm placeholder-gray-500 focus:outline-none focus:border-white/30"
                          />
                        </div>
                        <div>
                          <label className="block text-xs text-gray-400 mb-1">Allowed Chats (comma-separated)</label>
                          <input
                            type="text"
                            value={allowedChats}
                            onChange={(e) => setAllowedChats(e.target.value)}
                            placeholder="-1001234567890"
                            className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-2 text-white text-sm placeholder-gray-500 focus:outline-none focus:border-white/30"
                          />
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => setRequireMention(!requireMention)}
                            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${requireMention ? "bg-green-500" : "bg-gray-600"}`}
                          >
                            <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition ${requireMention ? "translate-x-6" : "translate-x-1"}`} />
                          </button>
                          <span className="text-sm text-gray-300">Require @mention</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => setExclusiveBotMentions(!exclusiveBotMentions)}
                            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${exclusiveBotMentions ? "bg-green-500" : "bg-gray-600"}`}
                          >
                            <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition ${exclusiveBotMentions ? "translate-x-6" : "translate-x-1"}`} />
                          </button>
                          <span className="text-sm text-gray-300">Exclusive bot mentions</span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {activeTab === "soul" && (
                  <textarea
                    value={soulContent}
                    onChange={(e) => setSoulContent(e.target.value)}
                    className="code-editor"
                    style={{ minHeight: "500px", height: "70vh" }}
                    spellCheck={false}
                  />
                )}

                {activeTab === "raw" && (
                  <textarea
                    value={configContent}
                    onChange={(e) => setConfigContent(e.target.value)}
                    className="code-editor"
                    style={{ minHeight: "500px", height: "70vh" }}
                    spellCheck={false}
                  />
                )}
              </div>

              {/* Right: Live Preview */}
              <div>
                {activeTab === "soul" ? (
                  <div className="glass-card rounded-xl p-6">
                    <h3 className="text-sm font-bold text-gray-300 mb-3">SOUL.md Preview</h3>
                    <div className="bg-black/30 rounded-lg p-4 max-h-[70vh] overflow-y-auto">
                      <pre className="text-sm text-gray-300 whitespace-pre-wrap font-mono">{soulContent}</pre>
                    </div>
                  </div>
                ) : (
                  <div className="glass-card rounded-xl p-6">
                    <h3 className="text-sm font-bold text-gray-300 mb-3">Config Preview</h3>
                    <div className="bg-black/30 rounded-lg p-4 max-h-[70vh] overflow-y-auto">
                      <pre className="text-sm text-gray-300 whitespace-pre-wrap font-mono">
                        {activeTab === "raw" ? configContent : buildConfigYaml()}
                      </pre>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Save bar */}
            <div className="flex items-center gap-4 mt-6 mb-8">
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={handleSave}
                disabled={saving}
                className="flex items-center gap-2 px-6 py-2.5 rounded-lg font-semibold text-black disabled:opacity-50 transition-all"
                style={{ backgroundColor: typeColor }}
              >
                <Save size={16} />
                {saving ? "Saving..." : "Save Changes"}
              </motion.button>
            </div>

            {/* Danger Zone */}
            <div className="border border-red-500/20 rounded-lg p-6 bg-red-900/10">
              <h3 className="text-red-400 font-bold mb-2 flex items-center gap-2">
                <AlertCircle size={18} />
                Danger Zone
              </h3>
              <p className="text-gray-400 text-sm mb-4">
                Restart this agent&apos;s gateway. This will interrupt any active conversations.
              </p>
              <button
                onClick={handleRestart}
                className="flex items-center gap-2 px-4 py-2 rounded-lg bg-red-600/30 hover:bg-red-600/50 text-red-300 text-sm font-semibold border border-red-500/30 transition-all"
              >
                <RotateCcw size={14} />
                Restart Gateway
              </button>
            </div>
          </>
        )}
      </main>
    </>
  );
}
