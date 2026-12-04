/* Password reset for MasterBus apps. Self-contained: talks to Supabase Auth directly.
   Load in <head> BEFORE the app's own scripts so it can claim the recovery link.
   Call MBReset.request(email) from a "Forgot password?" link. */
(function () {
  var tag = document.currentScript;
  var URL_ = 'https://ydxriywpkkdptwcuqaaj.supabase.co';
  var KEY = tag.getAttribute('data-key');
  var APP = tag.getAttribute('data-app') || 'MasterBus';
  var REDIRECT = window.location.origin + (tag.getAttribute('data-slash') === 'no' ? '' : '/');

  var hash = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  var token = hash.get('type') === 'recovery' ? hash.get('access_token') : null;
  var expired = hash.get('error_code') === 'otp_expired';
  if (token || expired) history.replaceState(null, '', window.location.pathname + window.location.search);

  function call(path, method, body, bearer) {
    var headers = { 'Content-Type': 'application/json', apikey: KEY };
    if (bearer) headers.Authorization = 'Bearer ' + bearer;
    return fetch(URL_ + path, { method: method, headers: headers, body: JSON.stringify(body) }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        if (!r.ok) {
          if (r.status === 429) throw new Error('Too many tries. Wait a minute, then try again.');
          throw new Error(d.msg || d.error_description || d.message || 'Something went wrong. Please try again.');
        }
        return d;
      });
    });
  }

  function el(name, css, text) {
    var n = document.createElement(name);
    if (css) n.style.cssText = css;
    if (text) n.textContent = text;
    return n;
  }
  var FIELD = 'display:block;width:100%;box-sizing:border-box;margin:0 0 12px;padding:12px;font-size:16px;border:1px solid #888;border-radius:6px;background:#fff;color:#111';
  var BTN = 'display:block;width:100%;box-sizing:border-box;margin:0 0 8px;padding:12px;font-size:15px;font-weight:700;border-radius:6px;cursor:pointer;';

  function panel(title, intro) {
    close();
    var wrap = el('div', 'position:fixed;inset:0;z-index:2147483000;background:rgba(0,0,0,.85);display:flex;align-items:center;justify-content:center;padding:16px;overflow:auto');
    wrap.id = 'mbReset';
    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-modal', 'true');
    wrap.setAttribute('aria-label', title);
    var form = el('form', 'width:100%;max-width:380px;background:#fff;color:#111;border-radius:10px;padding:22px;font:15px/1.5 system-ui,sans-serif;text-align:left');
    form.noValidate = true;
    form.appendChild(el('h2', 'margin:0 0 8px;font:700 20px/1.3 system-ui,sans-serif;color:#111;letter-spacing:0;text-transform:none;border:0;padding:0;display:block', title));
    var p = el('p', 'margin:0 0 14px;color:#333', intro);
    form.appendChild(p);
    wrap.appendChild(form);
    document.body.appendChild(wrap);
    return { form: form, intro: p };
  }
  function close() { var n = document.getElementById('mbReset'); if (n) n.remove(); }
  function input(form, type, placeholder, auto) {
    var i = el('input', FIELD);
    i.type = type; i.placeholder = placeholder; i.autocomplete = auto; i.setAttribute('aria-label', placeholder);
    form.appendChild(i);
    return i;
  }
  function buttons(form, label, cancelLabel, onCancel) {
    var msg = el('div', 'min-height:20px;margin:0 0 10px;color:#a8231b');
    msg.setAttribute('role', 'status');
    var go = el('button', BTN + 'border:0;background:#111;color:#fff', label);
    go.type = 'submit';
    var no = el('button', BTN + 'border:1px solid #888;background:#fff;color:#111', cancelLabel);
    no.type = 'button';
    no.onclick = onCancel || close;
    form.appendChild(msg); form.appendChild(go); form.appendChild(no);
    return { msg: msg, go: go, no: no };
  }

  function request(email, intro) {
    var ui = panel('Reset your password', intro || 'Enter your email and we will send you a reset link.');
    var mail = input(ui.form, 'email', 'Email', 'email');
    mail.value = email || '';
    var b = buttons(ui.form, 'Send reset link', 'Back to sign in');
    ui.form.onsubmit = function (e) {
      e.preventDefault();
      var v = mail.value.trim();
      if (!v) { b.msg.textContent = 'Enter your email.'; return; }
      b.go.disabled = true; b.msg.textContent = '';
      call('/auth/v1/recover?redirect_to=' + encodeURIComponent(REDIRECT), 'POST', { email: v }).then(function () {
        ui.intro.textContent = 'If ' + v + ' has an account, a reset link is on its way. Check spam or junk too.';
        mail.remove(); b.go.remove(); b.no.textContent = 'Back to sign in';
      }).catch(function (err) { b.go.disabled = false; b.msg.textContent = err.message; });
    };
    mail.focus();
  }

  function setNew() {
    var ui = panel('Choose a new password', 'This is your password for ' + APP + ' and any other MasterBus app you use.');
    var one = input(ui.form, 'password', 'New password', 'new-password');
    var two = input(ui.form, 'password', 'Type it again', 'new-password');
    var b = buttons(ui.form, 'Save password', 'Cancel');
    ui.form.onsubmit = function (e) {
      e.preventDefault();
      if (one.value.length < 6) { b.msg.textContent = 'Use at least 6 characters.'; return; }
      if (one.value !== two.value) { b.msg.textContent = 'The two passwords do not match.'; return; }
      b.go.disabled = true; b.msg.textContent = '';
      call('/auth/v1/user', 'PUT', { password: one.value }, token).then(function () {
        token = null;
        ui.intro.textContent = 'Password saved. You can sign in with it now.';
        one.remove(); two.remove(); b.go.remove(); b.no.textContent = 'Continue';
      }).catch(function (err) { b.go.disabled = false; b.msg.textContent = err.message; });
    };
    one.focus();
  }

  window.MBReset = { request: request };

  function start() {
    if (token) setNew();
    else if (expired) request('', 'That email link has expired or was already used. If you were resetting your password, send a new link.');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
