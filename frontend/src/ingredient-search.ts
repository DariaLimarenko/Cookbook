import { demoRecipes, type Ingredient, type Recipe, type Unit } from "./recipes.js";
import { normalizeName, pantryList, type PantryItem } from "./pantry.js";

const dimensions: Record<Unit, [string, number]> = { "г": ["масса", 1], "кг": ["масса", 1000], "мл": ["объём", 1], "л": ["объём", 1000], "шт.": ["штуки", 1] };
export function availability(ingredient: Ingredient, items: PantryItem[]): string {
  const found = items.find((item) => normalizeName(item.name) === normalizeName(ingredient.name));
  if (!found || found.quantity === 0) return `Не хватает: ${ingredient.name} — ${ingredient.quantity} ${ingredient.unit}`;
  const [dimension, scale] = dimensions[ingredient.unit]; const [stockDimension, stockScale] = dimensions[found.unit];
  if (dimension !== stockDimension) return `Проверьте количество: ${ingredient.name} — несовместимые единицы (${found.unit} и ${ingredient.unit}).`;
  const missing = (ingredient.quantity * scale - found.quantity * stockScale) / scale;
  return missing > 1e-9 ? `Не хватает: ${ingredient.name} — ${Number(missing.toFixed(3))} ${ingredient.unit}` : `Достаточно: ${ingredient.name}`;
}
function node<K extends keyof HTMLElementTagNameMap>(tag: K, text = ""): HTMLElementTagNameMap[K] { const n = document.createElement(tag); n.textContent = text; return n; }
export function renderIngredientSearch(target: HTMLElement): void {
  const explanation = node("p", "Демонстрационный расчёт сравнивает названия без учёта регистра и пробелов; кг переводятся в г, л — в мл. Округление до трёх знаков предварительное."); explanation.className = "app-description";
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
      const current = pantryList();
      if (!current.some((item) => item.quantity > 0)) { results.replaceChildren(node("p", "Добавьте хотя бы один имеющийся продукт с количеством больше нуля.")); return; }
      const recipes = await demoRecipes.list();
      if (!results.isConnected) return;
      const matches = recipes.filter((recipe) => recipe.ingredients.some((ingredient) => current.some((item) => item.quantity > 0 && normalizeName(item.name) === normalizeName(ingredient.name)))).map((recipe: Recipe) => ({ recipe, checks: recipe.ingredients.map((ingredient) => availability(ingredient, current)) }));
      matches.sort((a, b) => a.checks.filter((c) => !c.startsWith("Достаточно:")).length - b.checks.filter((c) => !c.startsWith("Достаточно:")).length);
      results.replaceChildren();
      if (!matches.length) results.append(node("p", "Рецептов с этими продуктами не найдено."));
      matches.forEach(({ recipe, checks }) => {
        const card = node("article"); card.className = "recipe-card"; const heading = node("h2"); const recipeLink = node("a", recipe.title); recipeLink.href = `#/recipes/${encodeURIComponent(recipe.id)}`; heading.append(recipeLink);
        const list = node("ul"); checks.forEach((check) => list.append(node("li", check)));
        card.append(heading, node("p", checks.every((check) => check.startsWith("Достаточно:")) ? "Всего достаточно" : "Проверьте недостающие продукты"), list); results.append(card);
      });
    } catch { results.replaceChildren(node("p", "Не удалось выполнить поиск. Попробуйте позже.")); }
    finally { run.disabled = false; }
  });
}
