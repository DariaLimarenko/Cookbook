import assert from 'node:assert/strict';
import { availability, recipeAvailability, searchAvailability, usableForRecipeSearch, findRecipeMatches } from '../dist/ingredient-search.js';
import { expiryStatus, pantryStatus, localCalendarDate } from '../dist/expiry.js';
const today = '2026-03-10';
assert.equal(expiryStatus('2026-03-13', today), 'valid');
assert.equal(expiryStatus('2026-03-12', today), 'soon');
assert.equal(expiryStatus('2026-03-11', today), 'soon');
assert.equal(expiryStatus('2026-03-10', today), 'soon');
assert.equal(expiryStatus('2026-03-09', today), 'expired');
assert.equal(expiryStatus(undefined, today), 'no-date');
assert.equal(expiryStatus('2026-02-29', today), 'invalid');
assert.equal(expiryStatus('2028-02-29', '2028-02-27'), 'soon');
assert.equal(expiryStatus('2027-01-01', '2026-12-30'), 'soon');
assert.equal(localCalendarDate(new Date(2026, 2, 10, 23, 59)), today);
assert.equal(pantryStatus(0, '2026-03-09', today), 'Нет в наличии · Просрочен');
assert.equal(pantryStatus(0, undefined, today), 'Нет в наличии · Срок не указан');
assert.equal(pantryStatus(1, '2026-03-12', today), 'В наличии · Скоро истекает срок');
const ingredient = { name: 'Мука', quantity: 500, unit: 'г' };
assert.match(availability(ingredient, []), /^Не хватает/);
assert.match(availability(ingredient, [{ id: '1', name: '  мука ', quantity: 0.5, unit: 'кг' }]), /^Достаточно/);
assert.match(availability(ingredient, [{ id: '1', name: 'Мука', quantity: 0.2, unit: 'кг' }]), /300 г/);
assert.match(availability(ingredient, [{ id: '1', name: 'Мука', quantity: 1, unit: 'л' }]), /несовместимые единицы/);
assert.match(availability(ingredient, [{ id: '1', name: 'Мука', quantity: 0, unit: 'кг' }]), /^Не хватает/);
assert.match(availability({name:'Мука',quantity:1,unit:'г'}, [{id:'1',name:'Мука',quantity:0.99999,unit:'г'}]), /менее 0,001/);
assert.match(availability({name:'Мука',quantity:1,unit:'г'}, [{id:'1',name:'Мука',quantity:0.9999999999,unit:'г'}]), /менее 0,001/);
const repeated = [{name:'Мука',quantity:300,unit:'г'},{name:'  мука ',quantity:0.3,unit:'кг'}];
assert.match(recipeAvailability(repeated, [{id:'1',name:'Мука',quantity:500,unit:'г'}])[0], /100 г/);
assert.equal(recipeAvailability(repeated, [{id:'1',name:'Мука',quantity:500,unit:'г'}]).length, 1);
assert.match(recipeAvailability([{name:'Мука',quantity:0.1,unit:'г'},{name:'Мука',quantity:0.2,unit:'г'}], [{id:'1',name:'Мука',quantity:0.3,unit:'г'}])[0], /^Достаточно/);
assert.match(availability({name:'Мука',quantity:1e308,unit:'кг'}, [{id:'1',name:'Мука',quantity:1,unit:'г'}]), /слишком велико/);
assert.match(availability({name:'Мука',quantity:1e308,unit:'кг'}, []), /слишком велико/);
const batches = [
  {id:'old',name:'Мука',quantity:0.4,unit:'кг',expires:'2026-03-09'},
  {id:'soon',name:'Мука',quantity:0.2,unit:'кг',expires:'2026-03-12'},
  {id:'valid',name:'мука',quantity:100,unit:'г',expires:'2026-03-13'},
  {id:'no-date',name:'Мука',quantity:50,unit:'г'},
  {id:'zero',name:'Мука',quantity:0,unit:'г',expires:'2026-03-13'},
];
assert.deepEqual(usableForRecipeSearch(batches, today).map(x => x.id), ['soon','valid','no-date']);
assert.match(searchAvailability(ingredient, batches, today), /150 г/);
assert.equal(batches.length, 5); // Просроченная запись не удаляется.
assert.match(searchAvailability({name:'Мука',quantity:0.3,unit:'г'}, [{id:'a',name:'Мука',quantity:0.1,unit:'г'},{id:'b',name:'Мука',quantity:0.2,unit:'г'}], today), /^Достаточно/);
assert.match(searchAvailability({name:'Мука',quantity:1,unit:'г'}, [{id:'a',name:'Мука',quantity:0.9999999999,unit:'г'}], today), /менее 0,001/);
assert.match(searchAvailability(ingredient, [{id:'a',name:'Мука',quantity:1e308,unit:'кг'},{id:'b',name:'Мука',quantity:1e308,unit:'кг'}], today), /слишком велико/);
assert.match(searchAvailability(ingredient, [...batches, {id:'other',name:'Мука',quantity:1,unit:'л'}], today), /несовместимые единицы/);
assert.match(searchAvailability(ingredient, [{id:'old',name:'Мука',quantity:1,unit:'кг',expires:'2026-03-09'}], today), /^Не хватает/);
const makeRecipe = (id, source, ingredients) => ({id, source, ingredients, title:id, category:'Тест', minutes:10, servings:1, steps:['Шаг']});
const recipes = [makeRecipe('common','common',[ingredient]), makeRecipe('mine','mine',[{name:'Мука',quantity:100,unit:'г'}])];
const matches = findRecipeMatches(recipes, batches, today);
assert.deepEqual(matches.map(x => x.recipe.source), ['mine','common']);
assert.match(matches[1].checks[0], /150 г/);
assert.deepEqual(findRecipeMatches(recipes, [batches[0]], today), []);
console.log('Проверки демонстрационного расчёта пройдены.');
