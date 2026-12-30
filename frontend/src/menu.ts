import { demoRecipes, type Recipe } from "./recipes.js";
import { recipeAvailability } from "./ingredient-search.js";
import { pantryList } from "./pantry.js";

export type Meal = "Завтрак" | "Обед" | "Ужин" | "Перекус";
export interface MenuEntry { id: string; recipeId: string; day: number; meal: Meal; servings: number }
const weeks = new Map<string, MenuEntry[]>();
let weekOffset = 0;
let revision = 0;
export function menuRevision(): number { return revision; }
export function selectedWeek(): string {
  const date = new Date(); date.setHours(12, 0, 0, 0); date.setDate(date.getDate() - (date.getDay() + 6) % 7 + weekOffset * 7);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
export function menuEntries(week = selectedWeek()): MenuEntry[] { return structuredClone(weeks.get(week) ?? []); }
function node<K extends keyof HTMLElementTagNameMap>(tag: K, text = ""): HTMLElementTagNameMap[K] { const n = document.createElement(tag); n.textContent = text; return n; }
function button(text: string): HTMLButtonElement { const b = node("button", text); b.type = "button"; b.className = "secondary"; return b; }

export async function renderMenu(target: HTMLElement): Promise<void> {
  const loading = node("p", "Загружаем меню…"); loading.setAttribute("role", "status"); target.append(loading);
  let recipes: Recipe[];
  try { recipes = await demoRecipes.list(); } catch { loading.textContent = "Не удалось загрузить рецепты для меню."; return; }
  if (!target.isConnected) return;
  const content = node("div"); loading.replaceWith(content);
  function render(focusIndex?: number): void {
    content.replaceChildren(); const week = selectedWeek(); const entries = weeks.get(week) ?? [];
    const toolbar = node("div"); toolbar.className = "recipe-actions";
    const prev = button("← Предыдущая неделя"); const next = button("Следующая неделя →");
    prev.addEventListener("click", () => { weekOffset--; render(); }); next.addEventListener("click", () => { weekOffset++; render(); });
    const shopping = node("a", "Список покупок"); shopping.href = "#/shopping"; shopping.className = "primary link-button";
    toolbar.append(prev, node("strong", `Неделя с ${week}`), next, shopping); content.append(toolbar);
    const grid = node("div"); grid.className = "week-grid";
    const labels = ["Понедельник", "Вторник", "Среда", "Четверг", "Пятница", "Суббота", "Воскресенье"];
    const meals: Meal[] = ["Завтрак", "Обед", "Ужин", "Перекус"];
    labels.forEach((dayLabel, day) => {
      const card = node("section"); card.className = "recipe-card"; const date = new Date(`${week}T12:00:00`); date.setDate(date.getDate() + day); card.append(node("h2", `${dayLabel} · ${date.toLocaleDateString("ru-RU", { day: "numeric", month: "short" })}`));
      meals.forEach((meal) => {
        const section = node("section"); section.append(node("h3", meal)); const current = entries.filter((entry) => entry.day === day && entry.meal === meal);
        current.forEach((entry) => {
          const row = node("div"); row.className = "meal-entry"; const recipe = recipes.find((r) => r.id === entry.recipeId);
          row.append(node("strong", recipe?.title ?? "Рецепт недоступен"));
          const label = node("label", "Порции"); const amount = node("input"); amount.type = "number"; amount.min = "1"; amount.step = "1"; amount.value = String(entry.servings); label.append(amount);
          const feedback = node("p"); feedback.setAttribute("role", "status");
          amount.addEventListener("change", () => { const n = Number(amount.value); if (Number.isSafeInteger(n) && n > 0) { entry.servings = n; revision++; feedback.textContent = "Порции изменены только в демонстрации."; } else { amount.value = String(entry.servings); feedback.textContent = "Укажите целое число порций больше нуля."; } });
          const remove = button("Убрать блюдо"); remove.addEventListener("click", () => { weeks.set(week, entries.filter((item) => item.id !== entry.id)); revision++; render(day * meals.length + meals.indexOf(meal)); });
          const cooked = button("Приготовлено"); const confirmation = node("div"); confirmation.hidden = true;
          cooked.addEventListener("click", () => {
            confirmation.hidden = false; confirmation.replaceChildren();
            confirmation.append(node("p", recipe ? `Ингредиенты для ${entry.servings} порц.: ${recipe.ingredients.map((i) => { const quantity = i.quantity * entry.servings / recipe.servings; const rounded = Number.isFinite(quantity) ? Number(quantity.toFixed(3)) : null; return `${i.name} — ${rounded === null ? "слишком большое количество" : quantity > 0 && rounded === 0 ? "менее 0,001" : rounded} ${i.unit}`; }).join(", ")}` : "Ингредиенты недоступны."));
            if (recipe) { const checks = node("ul"); recipeAvailability(recipe.ingredients.map((ingredient) => ({ ...ingredient, quantity: ingredient.quantity * entry.servings / recipe.servings })), pantryList()).forEach((check) => checks.append(node("li", check))); confirmation.append(checks); }
            const confirm = button("Подтвердить просмотр"); confirm.addEventListener("click", () => { confirmation.replaceChildren(node("p", "Демонстрация: запасы не изменены. Списание будет доступно после подключения сервера.")); cooked.disabled = true; });
            confirmation.append(node("p", "Подтверждение не изменит запасы: сервер ещё не подключён."), confirm); confirm.focus();
          });
          row.append(label, feedback, remove, cooked, confirmation); section.append(row);
        });
        const form = node("form"); form.className = "meal-form"; form.noValidate = true;
        const selectLabel = node("label", `Рецепт: ${dayLabel}, ${meal.toLowerCase()}`); const select = node("select");
        const empty = node("option", "Выберите рецепт"); empty.value = ""; select.append(empty);
        recipes.forEach((recipe) => { const option = node("option", recipe.title); option.value = recipe.id; select.append(option); }); selectLabel.append(select);
        const portionsLabel = node("label", "Порции нового блюда"); const portions = node("input"); portions.type = "number"; portions.min = "1"; portions.step = "1"; portions.value = "1"; portionsLabel.append(portions);
        const add = node("button", "Добавить блюдо"); add.type = "submit"; add.className = "secondary"; const error = node("p"); error.setAttribute("role", "alert");
        form.addEventListener("submit", (event) => { event.preventDefault(); const amount = Number(portions.value); if (!select.value || !Number.isSafeInteger(amount) || amount < 1) { error.textContent = "Выберите рецепт и укажите целое число порций больше нуля."; (!select.value ? select : portions).focus(); return; } entries.push({ id: crypto.randomUUID(), recipeId: select.value, day, meal, servings: amount }); weeks.set(week, entries); revision++; render(day * meals.length + meals.indexOf(meal)); });
        const disclosure = node("details"); const summary = node("summary", "＋ Добавить"); summary.setAttribute("aria-label", `Добавить блюдо: ${dayLabel}, ${meal.toLowerCase()}`);
        form.append(selectLabel, portionsLabel, add, error); disclosure.append(summary, form); section.append(disclosure); card.append(section);
      }); grid.append(card);
    }); content.append(grid);
    if (focusIndex !== undefined) content.querySelectorAll<HTMLElement>("details > summary")[focusIndex]?.focus();
  }
  render();
}
