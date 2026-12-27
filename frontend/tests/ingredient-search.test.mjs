import assert from 'node:assert/strict';
import { availability } from '../dist/ingredient-search.js';
const ingredient = { name: 'Мука', quantity: 500, unit: 'г' };
assert.match(availability(ingredient, []), /^Не хватает/);
assert.match(availability(ingredient, [{ id: '1', name: '  мука ', quantity: 0.5, unit: 'кг' }]), /^Достаточно/);
assert.match(availability(ingredient, [{ id: '1', name: 'Мука', quantity: 0.2, unit: 'кг' }]), /300 г/);
assert.match(availability(ingredient, [{ id: '1', name: 'Мука', quantity: 1, unit: 'л' }]), /несовместимые единицы/);
assert.match(availability(ingredient, [{ id: '1', name: 'Мука', quantity: 0, unit: 'кг' }]), /^Не хватает/);
console.log('Проверки демонстрационного расчёта пройдены.');
