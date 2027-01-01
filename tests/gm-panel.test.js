const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

test('opens the combat view when its tab is clicked', async () => {
  const sourcePath = path.join(__dirname, '..', 'src', 'js', 'modules', 'gmPanel.js');
  const source = fs.readFileSync(sourcePath, 'utf8');
  const target = {
    innerHTML: '',
    addEventListener() {},
    querySelector() { return null; }
  };
  const document = { querySelector() { return null; } };
  const window = {
    addEventListener() {},
    iconSvg() { return ''; }
  };

  vm.runInNewContext(source, { window, document, globalThis: { crypto: null } }, { filename: sourcePath });

  const panel = window.gmPanel;
  panel.target = target;
  panel.project = { type: 'rpg', systemId: 'D&D', title: 'Campanha', characters: [] };
  panel.state = {
    activePcs: [], activeNpcs: [], people: {}, npcs: {}, handouts: {},
    session: { startedAt: new Date(0).toISOString(), scene: { title: '' }, clocks: [], scratchpad: '' },
    combat: { round: 1, currentId: null, combatants: [] }
  };
  const button = { dataset: { gmTab: 'combat' }, hasAttribute() { return false; } };
  await assert.doesNotReject(panel.onClick({ target: { closest() { return button; } } }));
  assert.match(target.innerHTML, /class="gm-combat-screen"/);
  assert.match(target.innerHTML, /Ordem de combate/);
});
