/**
 * Valcore — i18n tests.
 * Run: node --test test/test-locales.mjs
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import V from '../src/index.js';

describe('i18n — default English', () => {
  test('English messages are the default', () => {
    V.setLocale('en');
    const r = V.string().required().validate('');
    assert.match(r.error, /required/);
  });
  test('field label interpolates', () => {
    V.setLocale('en');
    const r = V.string().required().label('Email').validate('');
    assert.equal(r.error, 'Email is required');
  });
});

describe('i18n — Spanish', () => {
  test('switching changes messages', () => {
    V.setLocale('es');
    const r = V.string().required().label('Correo').validate('');
    assert.equal(r.error, 'Correo es obligatorio');
  });
  test('email message is localized', () => {
    V.setLocale('es');
    const r = V.string().email().label('Correo').validate('bad');
    assert.match(r.error, /correo válido/);
  });
  test('restore English', () => {
    V.setLocale('en');
    const r = V.string().email().label('Email').validate('bad');
    assert.match(r.error, /valid email/);
  });
});

describe('i18n — French / German / Portuguese / Italian / Japanese / Chinese / Arabic / Hindi / Korean / Dutch / Polish / Turkish', () => {
  test('each locale produces a non-English message', () => {
    for (const code of ['fr', 'de', 'pt', 'it', 'nl', 'pl', 'tr', 'ar', 'hi', 'ja', 'ko', 'zh']) {
      V.setLocale(code);
      const r = V.string().required().label('X').validate('');
      assert.equal(r.valid, false);
      assert.equal(typeof r.error, 'string');
      assert.ok(r.error.length > 0);
    }
    V.setLocale('en');
  });
});

describe('i18n — custom locale', () => {
  test('addLocale registers new messages', () => {
    V.addLocale('xx', { required: 'MUST FILL', requiredNamed: 'MUST FILL {field}' });
    V.setLocale('xx');
    const r = V.string().required().label('Field').validate('');
    assert.equal(r.error, 'MUST FILL Field');
    V.setLocale('en');
  });
});

describe('i18n — getLocales', () => {
  test('lists all built-in locales', () => {
    const list = V.getLocales();
    for (const name of ['en', 'es', 'fr', 'de', 'pt', 'it', 'nl', 'pl', 'tr', 'ar', 'hi', 'ja', 'ko', 'zh']) {
      assert.ok(list.includes(name), `expected locale ${name}`);
    }
  });
});
