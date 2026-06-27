export interface AgentInfo {
  name: string;
  displayName: string;
  type: PokemonType;
  model: string;
  provider: string;
  status: string;
  spriteUrl: string;
  soulExcerpt: string;
}

export type PokemonType = "electric" | "fire" | "water" | "psychic";

export interface AgentConfig {
  soul: string;
  config: string;
}

export const POKEMON_DATA: Record<string, { type: PokemonType; spriteId: number; displayName: string }> = {
  pikachu: { type: "electric", spriteId: 25, displayName: "Pikachu" },
  charizard: { type: "fire", spriteId: 6, displayName: "Charizard" },
  greninja: { type: "water", spriteId: 658, displayName: "Greninja" },
  psyduck: { type: "psychic", spriteId: 54, displayName: "Psyduck" },
};

export const TYPE_COLORS: Record<PokemonType, string> = {
  electric: "#F7D02C",
  fire: "#EE8130",
  water: "#6390F0",
  psychic: "#F95587",
};

export const TYPE_LABELS: Record<PokemonType, string> = {
  electric: "Electric",
  fire: "Fire",
  water: "Water",
  psychic: "Psychic",
};

const ARTWORK_BASE = "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork";

export function getSpriteUrl(name: string): string {
  const data = POKEMON_DATA[name.toLowerCase()];
  if (data) return `${ARTWORK_BASE}/${data.spriteId}.png`;
  return `${ARTWORK_BASE}/132.png`;
}

export function getType(name: string): PokemonType {
  return POKEMON_DATA[name.toLowerCase()]?.type || "electric";
}

export function getDisplayName(name: string): string {
  return POKEMON_DATA[name.toLowerCase()]?.displayName || name.charAt(0).toUpperCase() + name.slice(1);
}
