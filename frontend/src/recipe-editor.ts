import { demoRecipes, saveDemoRecipe, type Ingredient, type Recipe, type Unit } from "./recipes.js";

const units: Unit[] = ["г", "кг", "мл", "л", "шт."];
function item<K extends keyof HTMLElementTagNameMap>(tag: K, text = ""): HTMLElementTagNameMap[K] { const n = document.createElement(tag); n.textContent = text; return n; }
function field(label: string, type = "text", value = ""): { label: HTMLLabelElement; input: HTMLInputElement } {
  const l = item("label", label); const input = document.createElement("input"); input.type = type; input.value = value; l.append(input); return { label: l, input };
}
function button(text: string): HTMLButtonElement { const b = item("button", text); b.type = "button"; b.className = "secondary"; return b; }

export async function renderEditor(target: HTMLElement, id?: string): Promise<void> {
  const status = item("p", "Загружаем форму…"); status.setAttribute("role", "status"); target.append(status);
  let recipe: Recipe | null = null;
  try { if (id) recipe = await demoRecipes.get(id); }
  catch { status.textContent = "Не удалось загрузить рецепт."; return; }
  if (!target.isConnected) return;
  if (id && (!recipe || recipe.source !== "mine")) { status.textContent = "Личный рецепт не найден или недоступен для изменения."; return; }
  const form = item("form"); form.className = "editor"; form.noValidate = true;
  const title = field("Название", "text", recipe?.title); title.input.required = true; title.input.maxLength = 100;
  const category = field("Категория", "text", recipe?.category); category.input.required = true; category.input.maxLength = 100;
  const servings = field("Количество порций", "number", String(recipe?.servings ?? 1)); servings.input.required = true; servings.input.min = "1"; servings.input.step = "1";
  const minutes = field("Время приготовления, минут", "number", String(recipe?.minutes ?? 30)); minutes.input.required = true; minutes.input.min = "1"; minutes.input.step = "1";
  form.append(title.label, category.label, servings.label, minutes.label);
  const ingredients = item("fieldset"); ingredients.append(item("legend", "Ингредиенты"));
  const rows = item("div"); const addIngredient = button("Добавить ингредиент");
  function ingredientRow(data?: Ingredient): void {
    const row = item("div"); row.className = "editor-row";
    const name = field("Название продукта", "text", data?.name); name.input.required = true; name.input.maxLength = 100;
    const quantity = field("Количество", "number", data ? String(data.quantity) : ""); quantity.input.min = "0.001"; quantity.input.step = "any"; quantity.input.required = true;
    const unitLabel = item("label", "Единица"); const unit = document.createElement("select");
    units.forEach((value) => { const option = item("option", value); option.value = value; unit.append(option); });
    if (data) unit.value = data.unit; unitLabel.append(unit);
    const remove = button("Удалить ингредиент"); remove.addEventListener("click", () => { row.remove(); });
    row.append(name.label, quantity.label, unitLabel, remove); rows.append(row);
  }
  (recipe?.ingredients ?? [undefined]).forEach(ingredientRow); addIngredient.addEventListener("click", () => ingredientRow());
  ingredients.append(rows, addIngredient); form.append(ingredients);
  const steps = item("fieldset"); steps.append(item("legend", "Шаги приготовления")); const stepRows = item("div");
  function stepRow(value = ""): void {
    const row = item("div"); row.className = "editor-row"; const label = item("label", "Шаг приготовления");
    const input = document.createElement("textarea"); input.value = value; input.required = true; input.maxLength = 1000; label.append(input);
    const remove = button("Удалить шаг"); remove.addEventListener("click", () => row.remove()); row.append(label, remove); stepRows.append(row);
  }
  (recipe?.steps ?? [""]).forEach(stepRow); const addStep = button("Добавить шаг"); addStep.addEventListener("click", () => stepRow()); steps.append(stepRows, addStep); form.append(steps);
  const photo = field("Фотография (необязательно, только локальный просмотр)", "file"); photo.input.accept = "image/png,image/jpeg,image/webp";
  const preview = document.createElement("img"); preview.className = "photo-preview"; preview.alt = "Предварительный просмотр фотографии рецепта"; preview.hidden = !recipe?.photo;
  let photoData = recipe?.photo;
  if (photoData) preview.src = photoData;
  const photoStatus = item("p"); photoStatus.setAttribute("role", "status");
  photo.input.addEventListener("change", () => {
    const selected = photo.input.files?.[0]; if (!selected) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(selected.type) || selected.size > 2 * 1024 * 1024) { photoStatus.textContent = "Выберите PNG, JPEG или WebP размером до 2 МБ."; photo.input.value = ""; return; }
    const reader = new FileReader(); reader.onload = () => { if (typeof reader.result === "string") { photoData = reader.result; preview.src = reader.result; preview.hidden = false; photoStatus.textContent = "Фото доступно только до обновления страницы."; } }; reader.readAsDataURL(selected);
  });
  form.append(photo.label, preview, photoStatus);
  const message = item("p"); message.className = "form-message"; message.hidden = true; message.setAttribute("role", "alert");
  const submit = item("button", "Сохранить в демонстрации"); submit.type = "submit"; submit.className = "primary";
  form.append(message, submit);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const bad = Array.from(form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input:not([type=file]), textarea")).find((input) => !input.checkValidity() || (input.required && !input.value.trim()));
    if (bad || !rows.children.length || !stepRows.children.length) { message.textContent = "Заполните все поля, укажите положительные количества, хотя бы один ингредиент и один шаг."; message.hidden = false; bad?.focus(); return; }
    const parsed: Ingredient[] = Array.from(rows.children).map((row) => {
      const inputs = row.querySelectorAll("input"); const select = row.querySelector("select")!;
      return { name: inputs[0].value.trim(), quantity: Number(inputs[1].value), unit: select.value as Unit };
    });
    const newRecipe: Recipe = { id: recipe?.id ?? crypto.randomUUID(), title: title.input.value.trim(), category: category.input.value.trim(), servings: Number(servings.input.value), minutes: Number(minutes.input.value), source: "mine", ingredients: parsed, steps: Array.from(stepRows.querySelectorAll("textarea")).map((s) => s.value.trim()), photo: photoData };
    try { saveDemoRecipe(newRecipe); location.hash = `#/recipes/${encodeURIComponent(newRecipe.id)}`; }
    catch { message.textContent = "Проверьте данные рецепта и попробуйте ещё раз."; message.hidden = false; }
  });
  status.replaceWith(form);
}
