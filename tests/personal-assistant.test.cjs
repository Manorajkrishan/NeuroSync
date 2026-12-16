const { test } = require('node:test');
const assert = require('node:assert/strict');
const { parseCommand } = require('../NeuroSync.Api/wwwroot/personal-assistant.js');
test('explicit commands return structured actions', () => {
  assert.deepEqual(parseCommand('/task Finish application'), {kind:'task', title:'Finish application'});
  assert.deepEqual(parseCommand('/tasks'), {kind:'tasks'});
  assert.deepEqual(parseCommand('/calm'), {kind:'calm'});
  assert.deepEqual(parseCommand('set a timer for 25 minutes'), {kind:'timer', minutes:25});
  assert.deepEqual(parseCommand('/stop'), {kind:'stop'});
});
test('bounds and invalid commands', () => {
  for (const input of ['/timer 0','/timer 181','/timer -2','/task','/task ' + 'a'.repeat(201)]) assert.equal(parseCommand(input).kind,'error');
});
test('ordinary chat stays on the companion path', () => {
  for (const input of ['I am stressed', 'I need to talk', 'I feel like I cannot cope', 'Can we talk about timers?', 'set a timer for 5 minutes but I want to talk']) assert.equal(parseCommand(input),null);
});
