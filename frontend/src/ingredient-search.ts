import { demoRecipes, type Ingredient, type Recipe, type Unit } from "./recipes.js";
import { normalizeName, pantryList, type PantryItem } from "./pantry.js";
import { designPhoto } from "./design-photo.js";
import { expiryStatus, localCalendarDate } from "./expiry.js";

const dimensions: Record<Unit, [string, number]> = { "г": ["масса", 1], "кг": ["масса", 1000], "мл": ["объём", 1], "л": ["объём", 1000], "шт.": ["штуки", 1] };
export function availability(ingredient: Ingredient, items: PantryItem[]): string {
  const [dimension, scale] = dimensions[ingredient.unit];
  const needed = ingredient.quantity * scale;
  if (!Number.isFinite(needed)) return `Проверьте количество: ${ingredient.name} — значение слишком велико для расчёта.`;
  const found = items.find((item) => normalizeName(item.name) === normalizeName(ingredient.name));
  if (!found || found.quantity === 0) return `Не хватает: ${ingredient.name} — ${ingredient.quantity} ${ingredient.unit}`;
  const [stockDimension, stockScale] = dimensions[found.unit];
  if (dimension !== stockDimension) return `Проверьте количество: ${ingredient.name} — несовместимые единицы (${found.unit} и ${ingredient.unit}).`;
  const available = found.quantity * stockScale;
  if (!Number.isFinite(available)) return `Проверьте количество: ${ingredient.name} — значение слишком велико для расчёта.`;
  const difference = needed - available;
  const tolerance = Number.EPSILON * 8 * Math.max(Math.abs(needed), Math.abs(available));
  if (difference <= tolerance) return `Достаточно: ${ingredient.name}`;
  const missing = difference / scale;
  const displayed = Number(missing.toFixed(3));
  return `Не хватает: ${ingredient.name} — ${displayed === 0 ? "менее 0,001" : displayed} ${ingredient.unit}`;
}

// Одинаковые продукты в совместимых единицах нужно сравнивать с запасом суммарно.
export function usableForRecipeSearch(items: PantryItem[], today = localCalendarDate()): PantryItem[] {
  return items.filter((item) => item.quantity > 0 && !["expired", "invalid"].includes(expiryStatus(item.expires, today)));
}

// В поиске партии с одинаковым названием и совместимыми единицами суммируются.
export function searchAvailability(ingredient: Ingredient, items: PantryItem[], today = localCalendarDate()): string {
  const [dimension, scale] = dimensions[ingredient.unit]; const needed = ingredient.quantity * scale;
  if (!Number.isFinite(needed)) return `Проверьте количество: ${ingredient.name} — значение слишком велико для расчёта.`;
  const matching = usableForRecipeSearch(items, today).filter((item) => normalizeName(item.name) === normalizeName(ingredient.name));
  const compatible = matching.filter((item) => dimensions[item.unit][0] === dimension);
  const incompatible = matching.filter((item) => dimensions[item.unit][0] !== dimension);
  const available = compatible.reduce((sum, item) => sum + item.quantity * dimensions[item.unit][1], 0);
  if (!Number.isFinite(available)) return `Проверьте количество: ${ingredient.name} — значение слишком велико для расчёта.`;
  const difference = needed - available;
  const tolerance = Number.EPSILON * 8 * Math.max(Math.abs(needed), Math.abs(available));
  if (compatible.length && difference <= tolerance) return `Достаточно: ${ingredient.name}`;
  const missing = difference / scale; const displayed = Number(missing.toFixed(3));
  const shortage = `Не хватает: ${ingredient.name} — ${displayed === 0 ? "менее 0,001" : displayed} ${ingredient.unit}`;
  if (incompatible.length) return `${shortage}; проверьте несовместимые единицы (${Array.from(new Set(incompatible.map((item) => item.unit))).join(", ")} и ${ingredient.unit}).`;
  return shortage;
}

export function recipeAvailability(ingredients: Ingredient[], items: PantryItem[], today?: string): string[] {
  const groups = new Map<string, Ingredient>();
  for (const ingredient of ingredients) {
    const [dimension, scale] = dimensions[ingredient.unit];
    const base: Unit = dimension === "масса" ? "г" : dimension === "объём" ? "мл" : "шт.";
    const key = `${normalizeName(ingredient.name)}|${dimension}`;
    const existing = groups.get(key);
    if (existing) existing.quantity += ingredient.quantity * scale;
    else groups.set(key, { name: ingredient.name, quantity: ingredient.quantity * scale, unit: base });
  }
  return Array.from(groups.values(), (ingredient) => today === undefined ? availability(ingredient, items) : searchAvailability(ingredient, items, today));
}

export function findRecipeMatches(recipes: Recipe[], items: PantryItem[], today = localCalendarDate()): { recipe: Recipe; checks: string[] }[] {
  const usable = usableForRecipeSearch(items, today);
  const matches = recipes.filter((recipe) => recipe.ingredients.some((ingredient) => usable.some((item) => normalizeName(item.name) === normalizeName(ingredient.name))))
    .map((recipe) => ({ recipe, checks: recipeAvailability(recipe.ingredients, usable, today) }));
  return matches.sort((a, b) => a.checks.filter((c) => !c.startsWith("Достаточно:")).length - b.checks.filter((c) => !c.startsWith("Достаточно:")).length);
}
function node<K extends keyof HTMLElementTagNameMap>(tag: K, text = ""): HTMLElementTagNameMap[K] { const n = document.createElement(tag); n.textContent = text; return n; }
export function renderIngredientSearch(target: HTMLElement): void {
  const explanation = node("p", "Демонстрация: просроченные продукты не учитываются. Срок действует до конца указанного местного дня; правило сервера ещё согласуется. Названия сравниваются без учёта регистра и пробелов; кг переводятся в г, л — в мл. Округление до трёх знаков предварительное."); explanation.className = "app-description";
  const stock = pantryList();
  const summary = node("p", stock.length ? `Продуктов в демонстрационных запасах: ${stock.length}` : "Добавьте продукты в разделе «Мои продукты», затем вернитесь к поиску.");
  const link = node("a", "Перейти к продуктам"); link.href = "#/pantry"; link.className = "app-link";
  const controls = node("div"); controls.className = "recipe-actions";
  const run = node("button", "Найти рецепты"); run.type = "button"; run.className = "secondary";
  const clear = node("button", "Очистить результаты"); clear.type = "button"; clear.className = "secondary";
  const results = node("div"); results.setAttribute("aria-live", "polite");
  controls.append(run, clear); target.append(explanation, summary, link, controls, results);
  clear.addEventListener("click", () => { results.replaceChildren(); });
  run.addEventListener("click", async () => {
    run.disabled = true; results.replaceChildren(node("p", "Ищем рецепты…"));
    try {
      const current = pantryList(); const today = localCalendarDate();
      if (!usableForRecipeSearch(current, today).length) { results.replaceChildren(node("p", "Добавьте хотя бы один непросроченный продукт с количеством больше нуля.")); return; }
      const recipes = await demoRecipes.list();
      if (!results.isConnected) return;
      const matches = findRecipeMatches(recipes, current, today);
      results.replaceChildren(); results.className = "recipe-grid ingredient-results";
      if (!matches.length) results.append(node("p", "Рецептов с этими продуктами не найдено."));
      matches.forEach(({ recipe, checks }) => {
        const card = node("article"); card.className = "recipe-card"; const heading = node("h2"); const recipeLink = node("a", recipe.title); recipeLink.href = `#/recipes/${encodeURIComponent(recipe.id)}`; heading.append(recipeLink);
        const image = node("img"); image.src = recipe.photo ?? designPhoto; image.alt = recipe.photo ? `Фотография: ${recipe.title}` : ""; image.className = "recipe-image";
        const list = node("ul"); checks.forEach((check) => list.append(node("li", check)));
        const origin = node("p", recipe.source === "common" ? "Общий каталог" : "Мой рецепт"); origin.className = "recipe-badge";
        const open = node("a", "Открыть рецепт"); open.href = recipeLink.href; open.className = "secondary link-button";
        card.append(image, origin, heading, node("p", checks.every((check) => check.startsWith("Достаточно:")) ? "Всего достаточно" : "Проверьте недостающие продукты"), list, open); results.append(card);
      });
    } catch { results.replaceChildren(node("p", "Не удалось выполнить поиск. Попробуйте позже.")); }
    finally { run.disabled = false; }
  });
}
