// Предварительные клиентские модели, не утверждённый серверный контракт.
export type Unit = "г" | "кг" | "мл" | "л" | "шт.";
export interface Ingredient { name: string; quantity: number; unit: Unit }
export interface Recipe { id: string; title: string; category: string; minutes: number; servings: number; source: "common" | "mine"; ingredients: Ingredient[]; steps: string[]; photo?: string }
export interface RecipeSource { list(): Promise<Recipe[]>; get(id: string): Promise<Recipe | null> }

const samples: Recipe[] = [
  { id: "1", title: "Тёплый салат с фасолью", category: "Салаты", minutes: 20, servings: 2, source: "common", ingredients: [{name:"Фасоль",quantity:200,unit:"г"},{name:"Помидор",quantity:2,unit:"шт."},{name:"Масло",quantity:10,unit:"мл"}], steps: ["Нарежьте помидоры.", "Смешайте с фасолью и маслом, слегка прогрейте."] },
  { id: "2", title: "Овсяная каша с яблоком", category: "Завтраки", minutes: 15, servings: 1, source: "common", ingredients: [{name:"Овсяные хлопья",quantity:60,unit:"г"},{name:"Молоко",quantity:200,unit:"мл"},{name:"Яблоко",quantity:1,unit:"шт."}], steps: ["Сварите хлопья в молоке.", "Добавьте нарезанное яблоко."] },
  { id: "3", title: "Овощи с рисом", category: "Основные блюда", minutes: 30, servings: 2, source: "mine", ingredients: [{name:"Рис",quantity:150,unit:"г"},{name:"Морковь",quantity:1,unit:"шт."}], steps: ["Сварите рис.", "Потушите морковь и соедините с рисом."] },
];

const units: Unit[] = ["г", "кг", "мл", "л", "шт."];
function valid(value: unknown): value is Recipe {
  if (!value || typeof value !== "object") return false;
  const r = value as Record<string, unknown>;
  return typeof r.id === "string" && !!r.id && typeof r.title === "string" && !!r.title && typeof r.category === "string" && typeof r.minutes === "number" && Number.isFinite(r.minutes) && r.minutes > 0 && typeof r.servings === "number" && Number.isFinite(r.servings) && r.servings > 0 && (r.source === "common" || r.source === "mine") && Array.isArray(r.steps) && r.steps.length > 0 && r.steps.every((s: unknown) => typeof s === "string" && !!s.trim()) && Array.isArray(r.ingredients) && r.ingredients.length > 0 && r.ingredients.every((item: unknown) => {
    if (!item || typeof item !== "object") return false;
    const i = item as Record<string, unknown>;
    return typeof i.name === "string" && !!i.name.trim() && typeof i.quantity === "number" && Number.isFinite(i.quantity) && i.quantity > 0 && units.includes(i.unit as Unit);
  });
}

export const demoRecipes: RecipeSource = {
  async list() { const data: unknown = structuredClone(samples); if (!Array.isArray(data) || !data.every(valid)) throw new Error("Invalid demo recipes"); return data; },
  async get(id) { return (await this.list()).find((recipe) => recipe.id === id) ?? null; },
};

// Изменения хранятся только в памяти вкладки и не являются серверным сохранением.
export function saveDemoRecipe(recipe: Recipe): void {
  if (!valid(recipe) || recipe.source !== "mine") throw new Error("Invalid recipe");
  const index = samples.findIndex((entry) => entry.id === recipe.id);
  if (index >= 0 && samples[index].source !== "mine") throw new Error("Cannot edit common recipe");
  if (index >= 0) samples[index] = structuredClone(recipe); else samples.push(structuredClone(recipe));
}
export function deleteDemoRecipe(id: string): void {
  const index = samples.findIndex((entry) => entry.id === id && entry.source === "mine");
  if (index >= 0) samples.splice(index, 1);
}
