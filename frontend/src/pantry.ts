import type { Unit } from "./recipes.js";
export interface PantryItem { id: string; name: string; quantity: number; unit: Unit }
const items: PantryItem[] = [];
export const normalizeName = (name: string): string => name.trim().replace(/\s+/g, " ").toLocaleLowerCase("ru");
export function pantryList(): PantryItem[] { return structuredClone(items); }
export function addDemoPurchase(name: string, quantity: number, unit: Unit): boolean {
  if (!normalizeName(name) || !Number.isFinite(quantity) || quantity <= 0) return false;
  const scale: Record<Unit, [string, number]> = { "г": ["масса", 1], "кг": ["масса", 1000], "мл": ["объём", 1], "л": ["объём", 1000], "шт.": ["штуки", 1] };
  const existing = items.find((item) => normalizeName(item.name) === normalizeName(name));
  if (existing) {
    if (scale[existing.unit][0] !== scale[unit][0]) return false;
    const updated = Number((existing.quantity + quantity * scale[unit][1] / scale[existing.unit][1]).toPrecision(15));
    if (!Number.isFinite(updated) || updated <= existing.quantity) return false;
    existing.quantity = updated;
  } else items.push({ id: crypto.randomUUID(), name: name.trim(), quantity, unit });
  return true;
}
function node<K extends keyof HTMLElementTagNameMap>(tag: K, text = ""): HTMLElementTagNameMap[K] { const n = document.createElement(tag); n.textContent = text; return n; }
function btn(text: string): HTMLButtonElement { const b = node("button", text); b.type = "button"; b.className = "secondary"; return b; }

export function renderPantry(target: HTMLElement): void {
  const form = node("form"); form.className = "editor"; form.noValidate = true;
  const nameLabel = node("label", "Название продукта"); const name = node("input"); name.required = true; name.maxLength = 100; nameLabel.append(name);
  const quantityLabel = node("label", "Количество"); const quantity = node("input"); quantity.type = "number"; quantity.min = "0"; quantity.step = "any"; quantity.required = true; quantityLabel.append(quantity);
  const unitLabel = node("label", "Единица"); const unit = node("select");
  (["г", "кг", "мл", "л", "шт."] as Unit[]).forEach((value) => { const option = node("option", value); option.value = value; unit.append(option); }); unitLabel.append(unit);
  const message = node("p"); message.setAttribute("role", "alert"); message.hidden = true; message.className = "form-message";
  const submit = node("button", "Добавить в демонстрации"); submit.type = "submit"; submit.className = "primary";
  const cancel = btn("Отменить изменение"); cancel.hidden = true;
  let editing: string | null = null;
  function reset(): void { form.reset(); editing = null; submit.textContent = "Добавить в демонстрации"; cancel.hidden = true; message.hidden = true; }
  cancel.addEventListener("click", reset); form.append(nameLabel, quantityLabel, unitLabel, message, submit, cancel);
  const searchLabel = node("label", "Найти продукт"); const search = node("input"); search.type = "search"; searchLabel.append(search);
  const list = node("ul"); list.className = "pantry-list"; const empty = node("p"); empty.setAttribute("role", "status");
  function edit(entry: PantryItem): void { editing = entry.id; name.value = entry.name; quantity.value = String(entry.quantity); unit.value = entry.unit; submit.textContent = "Изменить в демонстрации"; cancel.hidden = false; message.hidden = true; name.focus(); }
  function render(): void {
    list.replaceChildren(); const filtered = items.filter((entry) => normalizeName(entry.name).includes(normalizeName(search.value)));
    empty.textContent = filtered.length ? "" : items.length ? "По вашему запросу продуктов не найдено." : "Список пуст. Добавьте продукт для демонстрации.";
    filtered.forEach((entry) => {
      const li = node("li"); const text = node("span", `${entry.name} — ${entry.quantity} ${entry.unit}${entry.quantity === 0 ? " (нет в наличии)" : ""}`);
      const editButton = btn(`Изменить: ${entry.name}`); editButton.addEventListener("click", () => edit(entry));
      const remove = btn(`Удалить: ${entry.name}`); const confirmBox = node("span"); confirmBox.hidden = true;
      const yes = btn("Да, удалить"); const no = btn("Отмена");
      remove.addEventListener("click", () => { confirmBox.hidden = false; yes.focus(); });
      no.addEventListener("click", () => { confirmBox.hidden = true; remove.focus(); });
      yes.addEventListener("click", () => { const index = items.findIndex((value) => value.id === entry.id); if (index >= 0) items.splice(index, 1); if (editing === entry.id) reset(); render(); });
      confirmBox.append(node("span", "Удалить продукт из демонстрации? "), yes, no); li.append(text, editButton, remove, confirmBox); list.append(li);
    });
  }
  search.addEventListener("input", render);
  form.addEventListener("submit", (event) => {
    event.preventDefault(); const amount = Number(quantity.value); const normalized = normalizeName(name.value);
    if (!normalized || !quantity.value || !Number.isFinite(amount) || amount < 0 || !quantity.checkValidity()) { message.textContent = "Введите название и неотрицательное количество."; message.hidden = false; (!normalized ? name : quantity).focus(); return; }
    const duplicate = items.find((entry) => normalizeName(entry.name) === normalized && entry.id !== editing);
    if (duplicate) { message.textContent = "Такой продукт уже есть. Его можно изменить в списке ниже."; message.hidden = false; return; }
    const data: PantryItem = { id: editing ?? crypto.randomUUID(), name: name.value.trim(), quantity: amount, unit: unit.value as Unit };
    const index = items.findIndex((entry) => entry.id === editing); if (index < 0) items.push(data); else items[index] = data;
    reset(); render();
  });
  target.append(form, searchLabel, empty, list); render();
}
