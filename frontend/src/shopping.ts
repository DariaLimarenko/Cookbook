import { demoRecipes, type Recipe, type Unit } from "./recipes.js";
import { menuEntries, selectedWeek, type MenuEntry } from "./menu.js";
import { addDemoPurchase, normalizeName, pantryList, type PantryItem } from "./pantry.js";

export interface ShoppingItem { id: string; name: string; quantity: number; unit: Unit; manual: boolean; bought: boolean }
const dimensions: Record<Unit, [Unit, number]> = { "г": ["г", 1], "кг": ["г", 1000], "мл": ["мл", 1], "л": ["мл", 1000], "шт.": ["шт.", 1] };
const lists = new Map<string, ShoppingItem[]>();
const snapshots = new Map<string, string>();
const calculationWarnings = new Map<string, string[]>();
const transferred = new Set<string>();
function node<K extends keyof HTMLElementTagNameMap>(tag: K, text = ""): HTMLElementTagNameMap[K] { const n = document.createElement(tag); n.textContent = text; return n; }
function button(text: string): HTMLButtonElement { const b = node("button", text); b.type = "button"; b.className = "secondary"; return b; }

// Демонстрационное предложение: точное нормализованное имя и базовые единицы.
export function calculateShopping(entries: MenuEntry[], recipes: Recipe[], pantry: PantryItem[], old: ShoppingItem[]): { items: ShoppingItem[]; warnings: string[] } {
  const grouped = new Map<string, ShoppingItem>(); const warnings = new Set<string>();
  for (const entry of entries) {
    const recipe = recipes.find((r) => r.id === entry.recipeId);
    if (!recipe) throw new Error("Missing recipe");
    for (const ingredient of recipe.ingredients) {
      const [unit, scale] = dimensions[ingredient.unit]; const key = `${normalizeName(ingredient.name)}|${unit}`;
      const existing = grouped.get(key) ?? { id: key, name: ingredient.name, quantity: 0, unit, manual: false, bought: false };
      existing.quantity += ingredient.quantity * scale * entry.servings / recipe.servings; grouped.set(key, existing);
      if (!Number.isFinite(existing.quantity)) throw new Error("Quantity exceeds calculation range");
    }
  }
  for (const [key, item] of grouped) {
    const stock = pantry.find((p) => normalizeName(p.name) === normalizeName(item.name));
    if (stock) {
      const [unit, scale] = dimensions[stock.unit];
      if (unit === item.unit) {
        const available = stock.quantity * scale;
        if (!Number.isFinite(available)) throw new Error("Quantity exceeds calculation range");
        const difference = item.quantity - available;
        const tolerance = Number.EPSILON * 8 * Math.max(Math.abs(item.quantity), Math.abs(available));
        item.quantity = difference <= tolerance ? 0 : difference;
      }
      else warnings.add(`Проверьте единицы для «${item.name}»: ${stock.unit} и ${item.unit} несовместимы.`);
    }
    // Не скрывать положительную нехватку из-за округления до нуля.
    const rounded = Number(item.quantity.toFixed(3));
    item.quantity = item.quantity > 0 && rounded === 0 ? 0.001 : rounded;
    item.bought = old.find((previous) => !previous.manual && previous.id === key)?.bought ?? false;
  }
  return { items: [...old.filter((item) => item.manual), ...Array.from(grouped.values()).filter((item) => item.quantity > 0)], warnings: Array.from(warnings) };
}

export async function renderShopping(target: HTMLElement): Promise<void> {
  const loading = node("p", "Загружаем список…"); loading.setAttribute("role", "status"); target.append(loading);
  let recipes: Recipe[];
  try { recipes = await demoRecipes.list(); } catch { loading.textContent = "Не удалось загрузить рецепты для списка."; return; }
  if (!target.isConnected) return;
  const week = selectedWeek(); const wrapper = node("div"); loading.replaceWith(wrapper);
  function snapshot(): string { return JSON.stringify([menuEntries(week), pantryList(), recipes]); }
  function render(focusTarget?: "update" | "name"): void {
    wrapper.replaceChildren(); let entries = lists.get(week) ?? [];
    wrapper.append(node("p", `Неделя с ${week}. Чтобы выбрать другую неделю, откройте меню.`));
    const stale = snapshots.get(week) !== snapshot();
    const status = node("p", stale ? "Список может быть неактуален. Обновите его после проверки меню и запасов." : "Список соответствует последнему демонстрационному расчёту."); status.setAttribute("role", "status"); wrapper.append(status);
    const warnings = calculationWarnings.get(week) ?? [];
    if (warnings.length) wrapper.append(node("p", warnings.join(" ")));
    const period = node("section"); period.className = "shopping-period"; period.append(node("h2", "Сформировать список"));
    const weekButton = button("Вся неделя"); weekButton.setAttribute("aria-pressed", "true");
    const daysButton = button("Выбранные дни"); daysButton.disabled = true; daysButton.setAttribute("aria-describedby", "shopping-days-hint");
    const daysHint = node("p", "Выбор отдельных дней требует согласования и пока недоступен."); daysHint.id = "shopping-days-hint"; daysHint.className = "app-description";
    period.append(weekButton, daysButton, daysHint); wrapper.append(period);
    const update = button("Обновить список"); const confirmation = node("div"); confirmation.hidden = true;
    const yes = button("Подтвердить пересчёт"); const no = button("Отмена");
    update.addEventListener("click", () => { confirmation.hidden = false; yes.focus(); });
    no.addEventListener("click", () => { confirmation.hidden = true; update.focus(); });
    yes.addEventListener("click", () => {
      try {
        const result = calculateShopping(menuEntries(week), recipes, pantryList(), entries);
        lists.set(week, result.items); snapshots.set(week, snapshot()); calculationWarnings.set(week, result.warnings); render("update");
      } catch { confirmation.append(node("p", "Не удалось пересчитать список. Проверьте рецепты и количества; текущий список сохранён.")); }
    });
    confirmation.append(node("p", "Рассчитанные количества будут заменены новым расчётом. Добавленные вручную позиции останутся."), yes, no); wrapper.append(update, confirmation);
    const form = node("form"); form.className = "editor"; form.noValidate = true; const nameLabel = node("label", "Название продукта"); const name = node("input"); name.maxLength = 100; name.required = true; nameLabel.append(name);
    const amountLabel = node("label", "Количество"); const amount = node("input"); amount.type = "number"; amount.min = "0.001"; amount.step = "any"; amount.required = true; amountLabel.append(amount);
    const unitLabel = node("label", "Единица"); const unit = node("select"); (["г", "кг", "мл", "л", "шт."] as Unit[]).forEach((value) => { const option = node("option", value); option.value = value; unit.append(option); }); unitLabel.append(unit);
    const error = node("p"); error.setAttribute("role", "alert"); const add = node("button", "Добавить вручную в демонстрации"); add.className = "primary"; add.type = "submit";
    form.append(nameLabel, amountLabel, unitLabel, error, add);
    form.addEventListener("submit", (event) => { event.preventDefault(); const value = Number(amount.value); if (!name.value.trim() || !Number.isFinite(value) || value < 0.001) { error.textContent = "Введите название и количество не меньше 0,001."; (!name.value.trim() ? name : amount).focus(); return; } entries.push({ id: crypto.randomUUID(), name: name.value.trim(), quantity: value, unit: unit.value as Unit, manual: true, bought: false }); lists.set(week, entries); render("name"); });
    const disclosure = node("details"); disclosure.className = "shopping-editor"; const summary = node("summary", "Добавить вручную"); summary.className = "secondary link-button"; disclosure.append(summary, form); wrapper.append(disclosure);
    if (!entries.length) wrapper.append(node("p", "Список пуст. Добавьте продукт вручную или подтвердите расчёт по меню."));
    const list = node("ul"); list.className = "pantry-list";
    entries.forEach((entry) => {
      const li = node("li"); const label = node("label", `${entry.name} (${entry.manual ? "добавлено вручную" : "из меню"})`); label.className = entry.bought ? "purchase-label bought" : "purchase-label"; const check = node("input"); check.type = "checkbox"; check.checked = entry.bought; label.prepend(check); li.append(label);
      const amountLabel = node("label", `Количество, ${entry.unit}`); const amount = node("input"); amount.type = "number"; amount.min = "0.001"; amount.step = "any"; amount.value = String(entry.quantity); amountLabel.append(amount); li.append(amountLabel);
      const feedback = node("span"); feedback.setAttribute("role", "status");
      amount.addEventListener("change", () => { const value = Number(amount.value); if (Number.isFinite(value) && value >= 0.001) { entry.quantity = value; lists.set(week, entries); feedback.textContent = entry.manual ? "Изменено в демонстрации." : "При пересчёте это количество будет заменено."; if (check.checked) check.dispatchEvent(new Event("change")); } else { amount.value = String(entry.quantity); feedback.textContent = "Укажите количество не меньше 0,001."; } });
      const remove = button(`Удалить: ${entry.name}`); remove.addEventListener("click", () => { entries = entries.filter((item) => item !== entry); lists.set(week, entries); render("update"); });
      const offer = node("div"); offer.hidden = true; const confirm = button("Добавить в демонстрационные запасы");
      const purchaseId = `${week}|${entry.id}`;
      if (transferred.has(purchaseId)) { check.disabled = true; amount.disabled = true; remove.disabled = true; const hint = node("p", "Перенос уже выполнен в демонстрации. Изменение и отмена потребуют согласования с сервером."); hint.className = "app-description"; li.append(hint); }
      check.addEventListener("change", () => {
        entry.bought = check.checked; label.classList.toggle("bought", entry.bought); lists.set(week, entries); offer.hidden = !check.checked;
        if (check.checked) {
          if (transferred.has(purchaseId)) offer.replaceChildren(node("p", "Эта покупка уже учтена в демонстрационных запасах."));
          else offer.replaceChildren(node("p", `Добавить ${entry.name} — ${entry.quantity} ${entry.unit} в демонстрационные запасы?`), confirm);
        }
      });
      confirm.addEventListener("click", () => {
        if (transferred.has(purchaseId)) { offer.replaceChildren(node("p", "Эта покупка уже учтена в демонстрационных запасах.")); return; }
        if (!addDemoPurchase(entry.name, entry.quantity, entry.unit)) { offer.replaceChildren(node("p", "Не удалось добавить продукт: проверьте количество и единицы в запасах.")); return; }
        transferred.add(purchaseId); check.disabled = true; amount.disabled = true; remove.disabled = true; status.textContent = "Список может быть неактуален. Обновите его после проверки меню и запасов."; offer.replaceChildren(node("p", "Добавлено только в демонстрационные запасы; сервер не изменён. Изменение и отмена переноса пока недоступны."));
      });
      li.append(feedback, remove, offer); list.append(li);
    }); wrapper.append(list);
    if (focusTarget === "update") update.focus();
    else if (focusTarget === "name") summary.focus();
  }
  render();
}
