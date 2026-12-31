export type Sex = 'vrouw' | 'man' | 'anders';
export type ActivityLevel = 'thuis' | 'licht' | 'matig' | 'actief';
export type CyclePattern = 'regelmatig' | 'onregelmatig' | 'anticonceptie' | 'geen_cyclus';
export type Sickness = 'geen' | 'mild' | 'koorts' | 'maagdarm' | 'herstel';

export interface Profile {
  name: string; sex: Sex; age: number; heightCm: number;
  startWeight: number; targetWeight: number;
  activityLevel: ActivityLevel; deficit: number;
  stepGoal: number; waterGoal: number;
  cycleLength: number; cyclePattern: CyclePattern;
}

/** Waarden per 100 gram */
export interface Macros {
  kcal: number; protein: number; carbs: number; sugar: number;
  fat: number; satFat: number; fiber: number; salt: number;
}
export type MicroKey = 'vitA' | 'vitB6' | 'vitB12' | 'vitC' | 'vitD' | 'vitE' | 'folate' | 'calcium' | 'iron' | 'magnesium' | 'potassium' | 'zinc' | 'phosphorus' | 'sodium';
export type Micros = Partial<Record<MicroKey, number>>;

export interface FoodItem {
  name: string; grams: number; per100: Macros;
  microsPer100g?: Micros; brand?: string; source?: string;
}

export type MealType = 'ontbijt' | 'lunch' | 'diner' | 'snack';
export interface MealEffect { energy?: 'dip' | 'rustig' | 'goed'; mind?: 'onrustig' | 'neutraal' | 'fijn'; craving?: 'meer' | 'gelijk' | 'minder' }
export interface Meal {
  id: string; date: string; time: string; type: MealType; name: string;
  items: FoodItem[]; method: 'foto' | 'barcode' | 'zoeken' | 'recept' | 'hand' | 'favoriet';
  effect?: MealEffect;
}

export interface Activity {
  id: string; date: string; time: string; kind: string; intensity: 'licht' | 'matig' | 'intensief';
  minutes: number; distanceKm?: number; heartRate?: number; note?: string;
  kcal: number; stepsAlreadyCounted: boolean; imported?: boolean;
}

export interface DayLog {
  water?: number; steps?: number; sleepHours?: number; sleepQuality?: number; energy?: number;
  mood?: string; signals?: string[]; sickness?: Sickness; temperature?: number; heartRate?: number;
  /** stappendoel zoals het die dag gold */
  stepGoal?: number;
}

export interface Weight { date: string; kg: number }
export interface Reflection { week: string; good: string; hard: string; next: string }
export interface MiniGoal { id: string; title: string; done: boolean }
export interface NotifSettings { water: boolean; meals: boolean; movement: boolean; sleep: boolean; reflection: boolean }

export interface AppData {
  version: 1;
  profile: Profile | null;
  meals: Meal[];
  activities: Activity[];
  days: Record<string, DayLog>;
  weights: Weight[];
  favorites: { id: string; name: string; type: MealType; items: FoodItem[] }[];
  reflections: Reflection[];
  miniGoals: MiniGoal[];
  celebrated: string[];
  periodStarts: string[];
  notif: NotifSettings;
}
