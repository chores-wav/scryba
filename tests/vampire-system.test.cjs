const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync(require('node:path').join(__dirname, '../src/js/modules/gmSystemAdapters.js'), 'utf8');
const window = {};
const zombicideSource = fs.readFileSync(require('node:path').join(__dirname, '../src/js/modules/zombicideChronicles.js'), 'utf8');
vm.runInNewContext(zombicideSource, { window, Math, Number, Array, Object });
vm.runInNewContext(source, { window, structuredClone, Math, Number, Array, Object });
const rules = window.ScrybaGmSystemAdapters;

test('Desktop resolve testes V5, dados de Fome e bloqueio de Despertar', () => {
  const testResult = rules.resolveVampireTest([10, 10, 7, 2], 1, 4);
  assert.equal(testResult.successes, 5);
  assert.equal(testResult.messyCritical, true);
  assert.equal(rules.resolveVampireTest([1, 4, 5], 2, 2).bestialFailure, true);
  assert.deepEqual({ ...rules.resolveVampireRouse(5, 2) }, { success: false, hunger: 3, blocked: false });
  assert.equal(rules.resolveVampireRouse(7, 5).blocked, true);
});

test('Desktop expõe Potência de Sangue corrigida até o nível 10', () => {
  assert.deepEqual({ ...rules.vampireBloodPotency(5) }, { level: 5, surge: 4, mend: 3, powerBonus: 2, rerollLevel: 3, baneSeverity: 4 });
  assert.equal(rules.vampireBloodPotency(10).mend, 5);
  assert.equal(rules.vampireBloodPotency(99).level, 10);
});

test('Desktop calcula trilhas Zombicide e envia recursos ao Narrador', () => {
  const zc = window.ScrybaZombicideChronicles;
  const sheet = zc.normalize({ proficiencies: { muscle: 3, brains: 2, grit: 2 }, attributes: { survival: 3 } });
  assert.equal(zc.tracks(sheet).stressMax, 8);
  assert.equal(zc.tracks(sheet).hitPointsMax, 5);
  assert.equal(zc.dicePool(sheet, 'survival.brains').pool, 5);
  assert.equal(zc.resolveRoll([6, 5, 2], { forceCount: 1, forceThreshold: 4, stress: 0, stressMax: 8 }).successes, 2);
  const character = { id: 'z1', name: 'Sobrevivente', characterType: 'pj', sheetSystem: 'zombicide-chronicles', sheets: { 'zombicide-chronicles': sheet } };
  assert.ok(rules.summarize(character).hp.includes('5/5'));
  assert.deepEqual(Array.from(rules.makeCombatant(character, () => 'combat-1').resources, resource => resource.key), ['stress', 'adrenaline']);
});