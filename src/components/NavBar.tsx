"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Plus, ArrowLeft, LogOut, Menu, X } from "lucide-react";
import { useState } from "react";
import { PokemonType, TYPE_COLORS, TYPE_LABELS, POKEMON_DATA } from "@/lib/types";
import { Zap, Flame, Droplet, Brain } from "lucide-react";

const TYPE_ICONS: Record<PokemonType, React.ReactNode> = {
  electric: <Zap size={18} />,
  fire: <Flame size={18} />,
  water: <Droplet size={18} />,
  psychic: <Brain size={18} />,
};

const ARTWORK_BASE = "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork";

const AGENT_NAMES = Object.keys(POKEMON_DATA);

interface NavBarProps {
  showBack?: boolean;
  rightContent?: React.ReactNode;
}

export default function NavBar({ showBack, rightContent }: NavBarProps) {
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
  };

  return (
    <nav className="sticky top-0 z-50 glass-card border-b border-white/10 px-4 md:px-6 py-3 flex items-center justify-between">
      <div className="flex items-center gap-4">
        {showBack && (
          <Link href="/">
            <motion.button
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.95 }}
              className="flex items-center gap-1 text-gray-300 hover:text-white transition-colors"
            >
              <ArrowLeft size={20} />
            </motion.button>
          </Link>
        )}
        <Link href="/" className="flex items-center gap-2">
          <motion.div
            animate={{ rotate: [0, 10, -10, 0] }}
            transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
          >
            <img
              src={`${ARTWORK_BASE}/25.png`}
              alt="Pikachu"
              className="w-10 h-10"
            />
          </motion.div>
          <span className="text-lg md:text-xl font-bold bg-gradient-to-r from-yellow-400 via-orange-400 to-pink-400 bg-clip-text text-transparent">
            Agent Hub
          </span>
        </Link>
      </div>

      <div className="flex items-center gap-2 md:gap-3">
        {rightContent}
        <Link href="/create" className="hidden md:block">
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-sm font-semibold transition-all"
          >
            <Plus size={16} />
            New Agent
          </motion.button>
        </Link>
        <button
          onClick={handleLogout}
          className="flex items-center justify-center w-9 h-9 rounded-lg bg-white/5 hover:bg-red-600/20 text-gray-400 hover:text-red-400 transition-colors"
          aria-label="Logout"
        >
          <LogOut size={18} />
        </button>
        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="md:hidden flex items-center justify-center w-9 h-9 rounded-lg bg-white/5 text-gray-400"
        >
          {mobileMenuOpen ? <X size={18} /> : <Menu size={18} />}
        </button>
      </div>

      {/* Mobile menu */}
      {mobileMenuOpen && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          exit={{ opacity: 0, height: 0 }}
          className="absolute top-full left-0 right-0 glass-sidebar border-b border-white/10 md:hidden"
        >
          <div className="flex flex-col gap-2 p-4">
            <Link href="/create" onClick={() => setMobileMenuOpen(false)}>
              <div className="flex items-center gap-2 px-4 py-3 rounded-lg bg-white/5 text-white text-sm font-semibold">
                <Plus size={16} />
                New Agent
              </div>
            </Link>
            {AGENT_NAMES.map((name) => {
              const data = POKEMON_DATA[name];
              return (
                <Link key={name} href={`/chat/${name}`} onClick={() => setMobileMenuOpen(false)}>
                  <div className="flex items-center gap-3 px-4 py-2 rounded-lg hover:bg-white/5 transition-colors">
                    <img src={`${ARTWORK_BASE}/${data.spriteId}.png`} alt={data.displayName} className="w-8 h-8" />
                    <span className="text-gray-300 text-sm">{data.displayName}</span>
                    <span className="ml-auto" style={{ color: TYPE_COLORS[data.type] }}>
                      {TYPE_ICONS[data.type]}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </motion.div>
      )}
    </nav>
  );
}
