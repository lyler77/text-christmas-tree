import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateCreateTree,
  validateCreateWish,
  validateTreeSettings
} from '../src/validation.js';

test('validates a collect tree', () => {
  assert.deepEqual(
    validateCreateTree({ title: '我的圣诞树', mode: 'collect', theme: 'forest' }),
    { title: '我的圣诞树', mode: 'collect', theme: 'forest', recipientName: null }
  );
});

test('requires recipient name for gift trees', () => {
  assert.throws(
    () => validateCreateTree({ title: '送给朋友', mode: 'gift' }),
    /收件人称呼/
  );
});

test('rejects unknown themes and modes', () => {
  assert.throws(() => validateCreateTree({ title: '树', theme: 'unknown' }), /主题/);
  assert.throws(() => validateCreateTree({ title: '树', mode: 'unknown' }), /类型/);
});

test('validates and normalizes a wish', () => {
  assert.deepEqual(
    validateCreateWish({ senderName: ' 小林 ', content: ' 祝你快乐 ', envelopeStyle: 'pine' }),
    { senderName: '小林', content: '祝你快乐', envelopeStyle: 'pine' }
  );
});

test('defaults an empty sender name and rejects empty content', () => {
  assert.equal(validateCreateWish({ content: '你好' }).senderName, '一位朋友');
  assert.throws(() => validateCreateWish({ content: '  ' }), /祝福内容/);
});

test('only accepts boolean receive settings', () => {
  assert.deepEqual(validateTreeSettings({ acceptingWishes: false }), { acceptingWishes: false });
  assert.throws(() => validateTreeSettings({ acceptingWishes: 'false' }), /布尔值/);
});
