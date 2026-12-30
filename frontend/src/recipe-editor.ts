import { demoRecipes, saveDemoRecipe, type Ingredient, type Recipe, type Unit } from "./recipes.js";
import { navigate, trackUnsaved } from "./navigation.js";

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
  const form = item("form"); form.className = "editor recipe-editor"; form.id = "recipe-editor-form"; form.noValidate = true;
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
  let photoReading = false;
  let photoInvalid = false;
  let photoReadId = 0;
  if (photoData) preview.src = photoData;
  const photoStatus = item("p"); photoStatus.setAttribute("role", "status");
  photo.input.addEventListener("change", () => {
    const readId = ++photoReadId;
    const selected = photo.input.files?.[0]; if (!selected) { photoReading = false; photoStatus.textContent = "Фотография не выбрана."; return; }
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(selected.type) || selected.size > 2 * 1024 * 1024) { photoInvalid = true; photoReading = false; photoStatus.textContent = "Выберите PNG, JPEG или WebP размером до 2 МБ либо уберите фотографию."; photo.input.value = ""; return; }
    photoInvalid = false; photoReading = true; photoStatus.textContent = "Подготавливаем фото…";
    const reader = new FileReader();
    reader.onload = () => {
      if (readId !== photoReadId) return;
      if (typeof reader.result !== "string") { photoReading = false; photoInvalid = true; photoStatus.textContent = "Не удалось прочитать фото. Выберите его снова или уберите фотографию."; return; }
      const data = reader.result;
      preview.onload = () => { if (readId !== photoReadId) return; photoReading = false; photoData = data; preview.hidden = false; photoStatus.textContent = "Фото доступно только до обновления страницы."; clearPhotoError(); };
      preview.onerror = () => { if (readId !== photoReadId) return; photoReading = false; photoInvalid = true; preview.hidden = true; photoStatus.textContent = "Файл не является подходящим изображением. Выберите другой или уберите фотографию."; };
      preview.src = data;
    };
    reader.onerror = () => { if (readId !== photoReadId) return; photoReading = false; photoInvalid = true; photoStatus.textContent = "Не удалось прочитать фото. Выберите его снова или уберите фотографию."; };
    reader.readAsDataURL(selected);
  });
  const removePhoto = button("Убрать фотографию");
  removePhoto.addEventListener("click", () => { photoReadId++; photoReading = false; photoInvalid = false; photoData = undefined; photo.input.value = ""; preview.hidden = true; preview.removeAttribute("src"); photoStatus.textContent = "Фотография убрана из демонстрации."; clearPhotoError(); });
  form.append(photo.label, preview, photoStatus, removePhoto);
  const message = item("p"); message.className = "form-message"; message.hidden = true; message.setAttribute("role", "alert");
  function clearPhotoError(): void {
    if (message.textContent === "Исправьте ошибку фотографии или уберите её." || message.textContent === "Подождите, пока подготовится фотография.") { message.textContent = ""; message.hidden = true; }
  }
  const submit = item("button", "Сохранить в демонстрации"); submit.type = "submit"; submit.className = "primary"; submit.setAttribute("form", form.id);
  form.append(message);
  function snapshot(): string {
    const values = Array.from(form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>("input:not([type=file]), textarea, select"), (input) => input.value);
    return JSON.stringify([values, photoData ?? null]);
  }
  const original = snapshot();
  const stopTracking = trackUnsaved(() => photoReading || photoInvalid || snapshot() !== original);
  let errorNumber = 0;
  function showFieldError(input: HTMLInputElement | HTMLTextAreaElement, text: string): void {
    let error = input.parentElement?.querySelector<HTMLElement>(".field-error");
    if (!error && text) { error = item("span"); error.className = "error field-error"; error.id = `recipe-field-error-${++errorNumber}`; input.parentElement?.append(error); }
    if (!error) return;
    error.textContent = text;
    if (text) { input.setAttribute("aria-invalid", "true"); input.setAttribute("aria-describedby", error.id); }
    else { input.removeAttribute("aria-invalid"); input.removeAttribute("aria-describedby"); }
  }
  form.addEventListener("input", (event) => {
    const input = event.target;
    if (input instanceof HTMLInputElement || input instanceof HTMLTextAreaElement) showFieldError(input, "");
  });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (photoReading || photoInvalid) { message.textContent = photoReading ? "Подождите, пока подготовится фотография." : "Исправьте ошибку фотографии или уберите её."; message.hidden = false; photo.input.focus(); return; }
    const fields = Array.from(form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input:not([type=file]), textarea"));
    let bad: HTMLInputElement | HTMLTextAreaElement | undefined;
    fields.forEach((input) => {
      const empty = input.required && !input.value.trim();
      const invalid = empty || !input.checkValidity();
      showFieldError(input, empty ? "Заполните это поле." : invalid ? "Проверьте значение и допустимый диапазон." : "");
      if (invalid && !bad) bad = input;
    });
    if (bad || !rows.children.length || !stepRows.children.length) { message.textContent = "Проверьте отмеченные поля. Нужен хотя бы один ингредиент и один шаг."; message.hidden = false; (bad ?? (!rows.children.length ? addIngredient : addStep)).focus(); return; }
    const parsed: Ingredient[] = Array.from(rows.children).map((row) => {
      const inputs = row.querySelectorAll("input"); const select = row.querySelector("select")!;
      return { name: inputs[0].value.trim(), quantity: Number(inputs[1].value), unit: select.value as Unit };
    });
    const newRecipe: Recipe = { id: recipe?.id ?? crypto.randomUUID(), title: title.input.value.trim(), category: category.input.value.trim(), servings: Number(servings.input.value), minutes: Number(minutes.input.value), source: "mine", ingredients: parsed, steps: Array.from(stepRows.querySelectorAll("textarea")).map((s) => s.value.trim()), photo: photoData };
    try { saveDemoRecipe(newRecipe); stopTracking(); navigate(`#/recipes/${encodeURIComponent(newRecipe.id)}`); }
    catch { message.textContent = "Проверьте данные рецепта и попробуйте ещё раз."; message.hidden = false; }
  });
  const layout = item("div"); layout.className = "recipe-editor-layout";
  const sidebar = item("aside"); sidebar.className = "recipe-editor-sidebar"; sidebar.setAttribute("aria-labelledby", "recipe-sidebar-title");
  const sidebarTitle = item("h2", "Ваш рецепт"); sidebarTitle.id = "recipe-sidebar-title";
  const hint = item("p", "Фотография необязательна. Рецепт сохраняется только в демонстрации до обновления страницы."); hint.className = "app-description";
  const cancel = item("a", "Отмена"); cancel.href = id ? `#/recipes/${encodeURIComponent(id)}` : "#/mine"; cancel.className = "secondary link-button";
  const actions = item("div"); actions.className = "recipe-editor-actions"; actions.append(submit, cancel);
  sidebar.append(sidebarTitle, hint, actions); layout.append(form, sidebar); status.replaceWith(layout);
}
