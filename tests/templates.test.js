import test from 'node:test'; import assert from 'node:assert/strict';
import { TEMPLATES, newCondition } from '../js/core/templates.js';

test('alle Vorlagen aus dem Konzept', () => {
  assert.equal(TEMPLATES.length, 30);
  assert.equal(new Set(TEMPLATES.map(t => t.id)).size, 30);
});
test('Felder sind vollständig', () => {
  for (const t of TEMPLATES) {
    assert.equal(new Set(t.fields.map(f => f.key)).size, t.fields.length, t.id);
    for (const f of t.fields) {
      if (['choice', 'multi'].includes(f.type)) assert.ok(f.options.length > 1, t.id + '.' + f.key);
      if (f.type === 'quiz') assert.equal(f.questions.length, { phq9: 9, gad7: 7 }[f.key]);
    }
    if (t.id !== 'custom') assert.ok(t.fields.length >= 4, t.id);
  }
});
test('neue Erkrankung ist eine Kopie der Vorlage', () => {
  const c = newCondition('migraene', 'Migräne');
  c.fields[0].label = 'x';
  assert.notEqual(TEMPLATES.find(t => t.id === 'migraene').fields[0].label, 'x');
  assert.ok(c.id && c.color && c.templateId === 'migraene');
});
