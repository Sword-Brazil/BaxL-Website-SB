// Enums de domínio da Batalha de Aliança. No banco (SQLite) são String validadas por Zod.

export const MODES = ["BAX", "BAL", "BAI"] as const;
export type Mode = (typeof MODES)[number];

/** Modos que têm dias com restrição (a BAI é um modo à parte). */
export const DAY_MODES = ["BAX", "BAL"] as const;
export type DayMode = (typeof DAY_MODES)[number];

/** Dois papéis: membro comum (USER) e Administrador (ADMIN), que cuida de todo o conteúdo e das contas. */
export const ROLES = ["USER", "ADMIN"] as const;
export type Role = (typeof ROLES)[number];

export const GENDERS = ["MALE", "FEMALE", "NONE"] as const;
export type Gender = (typeof GENDERS)[number];

export const SIDES = ["HERO", "VILLAIN"] as const;
export type Side = (typeof SIDES)[number];

export const SPECIES = ["MUTANT", "INHUMAN", "HUMAN", "ALIEN", "NEO_HUMAN", "OTHER"] as const;
export type Species = (typeof SPECIES)[number];

export const ATTACK_TYPES = ["COMBAT", "BLAST", "SPEED", "UNIVERSAL"] as const;
export type AttackType = (typeof ATTACK_TYPES)[number];

export const CRITERION_ATTRIBUTES = ["GENDER", "SIDE", "SPECIES", "ATTACK_TYPE"] as const;
export type CriterionAttribute = (typeof CRITERION_ATTRIBUTES)[number];

/** Atributo do agente ainda não informado (dados importados incompletos). Não bloqueia restrições. */
export const UNKNOWN = "UNKNOWN" as const;
export type Unknown = typeof UNKNOWN;

/** Valores válidos para cada atributo de critério de restrição. */
export const CRITERION_VALUES = {
  GENDER: GENDERS,
  SIDE: SIDES,
  SPECIES: SPECIES,
  ATTACK_TYPE: ATTACK_TYPES,
} as const satisfies Record<CriterionAttribute, readonly string[]>;

/**
 * Efeito que atordoa o chefe da BA. Cada temporada (um ciclo de 28 dias) tem um efeito na BAX e
 * outro na BAL (ver SEASONS). Trajes com skill desse efeito atordoam o chefe.
 */
export const BAX_EFFECTS = ["SILENCE", "PARALYSIS", "BURN"] as const;
export const BAL_EFFECTS = ["FRACTURE", "SHOCK", "TRAP"] as const;
export type BaxEffect = (typeof BAX_EFFECTS)[number];
export type BalEffect = (typeof BAL_EFFECTS)[number];
export const BOSS_EFFECTS = [...BAX_EFFECTS, ...BAL_EFFECTS] as const;
export type BossEffect = (typeof BOSS_EFFECTS)[number];
export const EFFECTS_BY_MODE: Record<DayMode, readonly BossEffect[]> = { BAX: BAX_EFFECTS, BAL: BAL_EFFECTS };

/**
 * As 3 temporadas do jogo, cada uma com um par fixo de efeitos (o da BAX e o da BAL), na ordem em
 * que se sucedem: a cada ciclo de 28 dias vem a seguinte, e depois da última volta a primeira.
 */
export const SEASONS = ["PARALYSIS_SHOCK", "BURN_FRACTURE", "SILENCE_TRAP"] as const;
export type SeasonId = (typeof SEASONS)[number];
export const SEASON_EFFECTS: Record<SeasonId, { BAX: BaxEffect; BAL: BalEffect }> = {
  PARALYSIS_SHOCK: { BAX: "PARALYSIS", BAL: "SHOCK" },
  SILENCE_TRAP: { BAX: "SILENCE", BAL: "TRAP" },
  BURN_FRACTURE: { BAX: "BURN", BAL: "FRACTURE" },
};
export const DEFAULT_SEASON: SeasonId = "PARALYSIS_SHOCK";

/** A temporada `cycles` ciclos depois (ou antes, se negativo) de `season`. */
export const seasonAfter = (season: SeasonId, cycles: number): SeasonId =>
  SEASONS[(((SEASONS.indexOf(season) + cycles) % SEASONS.length) + SEASONS.length) % SEASONS.length];

/** Temporada a que um efeito pertence (cada efeito está em uma só). */
export const seasonOfEffect = (effect: BossEffect): SeasonId =>
  SEASONS.find((s) => SEASON_EFFECTS[s].BAX === effect || SEASON_EFFECTS[s].BAL === effect)!;

/** Os 6 tipos de CTP do lançamento (o admin cadastra outros na tabela CtpType). */
export const CTP_TYPES = [
  "RAGE", // Fúria
  "LIBERATION", // Liberação
  "INSIGHT", // Percepção
  "COMPETITION", // Competição
  "JUDGEMENT", // Julgamento
  "ASCENT", // Salto
] as const;
/** Código do tipo de CTP: um dos do lançamento ou um cadastrado depois (ex.: "FOCUS"). */
export type CtpType = string;

export const CTP_QUALITIES = ["NORMAL", "MIGHTY", "BRILLIANT"] as const;
export type CtpQuality = (typeof CTP_QUALITIES)[number];

export const SLOTS = ["SOLO", "SUPPORT_1", "SUPPORT_2"] as const;
export type Slot = (typeof SLOTS)[number];

/** Ordem na tela: Esquerda · Líder (no meio, em destaque) · Direita. */
export const DISPLAY_SLOTS = ["SUPPORT_1", "SOLO", "SUPPORT_2"] as const satisfies readonly Slot[];

export const TEAM_SCOPES = ["DAY", "BAL_FREE", "BAI"] as const;
export type TeamScope = (typeof TEAM_SCOPES)[number];

export const PRIORITY_ROLES = ["SOLO", "SUPPORT"] as const;
export type PriorityRole = (typeof PRIORITY_ROLES)[number];

export const CYCLE_LENGTH = 28;
export const WEEK_LENGTH = 7;

/** Dias do ciclo reservados à BAI (3º dia de cada semana). */
export const BAI_DAYS = [3, 10, 17, 24] as const;

/** Dia da semana de cada dia do ciclo: Dia 1 = quinta-feira. */
export const WEEKDAYS = ["QUI", "SEX", "SÁB", "DOM", "SEG", "TER", "QUA"] as const;
export type Weekday = (typeof WEEKDAYS)[number];

export function isBaiDay(dayNumber: number): boolean {
  return (BAI_DAYS as readonly number[]).includes(dayNumber);
}

export function weekdayOf(dayNumber: number): Weekday {
  return WEEKDAYS[(dayNumber - 1) % WEEK_LENGTH];
}

/** Os 24 números de dia válidos para BAX/BAL. */
export const BATTLE_DAY_NUMBERS: readonly number[] = Array.from(
  { length: CYCLE_LENGTH },
  (_, i) => i + 1,
).filter((n) => !isBaiDay(n));
