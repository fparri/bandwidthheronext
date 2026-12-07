/* Shared native UI helpers. No external runtime dependencies. */
'use strict';
const UI = (() => {
  const api = globalThis.browser || chrome;
  const $ = id => document.getElementById(id);
  async function call(type, extra = {}) {
    const response = await api.runtime.sendMessage({type, ...extra});
    if (!response?.ok) throw Error(response?.error || 'Risposta assente');
    return response;
  }
  function status(message = '', error = false, id = 'status') {
    const el = $(id);
    el.textContent = message;
    el.classList.toggle('error', error);
  }
  async function run(button, task, errorId = 'status') {
    if (button?.disabled) return;
    if (button) button.disabled = true;
    try { await task(); }
    catch (e) { status(e.message, true, errorId); }
    finally { if (button) button.disabled = false; }
  }
  return {api, $, call, status, run};
})();
