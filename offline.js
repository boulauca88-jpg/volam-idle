/* OFFLINE cho Võ Lâm Idle (bản js/net.js): thay máy chủ bằng bộ nhớ trình duyệt.
 * Phải được nạp TRƯỚC mọi script khác trong index.html. */
(function () {
  "use strict";
  var LS = null, mem = {};
  try { LS = window.localStorage; LS.getItem("x"); } catch (e) { LS = null; }
  function get(k) { try { return LS ? LS.getItem(k) : (mem[k] || null); } catch (e) { return mem[k] || null; } }
  function set(k, v) { try { if (LS) LS.setItem(k, v); else mem[k] = v; return true; } catch (e) { return false; } }
  function rd(k, d) { try { var r = get(k); return r ? JSON.parse(r) : d; } catch (e) { return d; } }
  function wr(k, v) { return set(k, JSON.stringify(v)); }
  function rid() { return "tk_" + Math.random().toString(36).slice(2) + Date.now().toString(36); }
  function J(obj, status) {
    return new Response(JSON.stringify(obj), { status: status || 200, headers: { "Content-Type": "application/json" } });
  }
  function auth(body, create) {
    var u = String((body && body.username) || "").trim().slice(0, 20);
    var p = String((body && body.password) || "");
    if (u.length < 3) return J({ ok: false, error: "Tài khoản cần từ 3 ký tự" });
    if (p.length < 4) return J({ ok: false, error: "Mật khẩu cần từ 4 ký tự" });
    var users = rd("vlo_o_users", {}), key = u.toLowerCase(), rec = users[key];
    if (rec) {
      if (create === "register") return J({ ok: false, error: "Tài khoản đã tồn tại" });
      if (rec.password !== p) return J({ ok: false, error: "Sai mật khẩu" });
    } else {
      rec = users[key] = { username: u, password: p, created: Date.now() };
      if (!wr("vlo_o_users", users)) return J({ ok: false, error: "Bộ nhớ trình duyệt đã đầy" });
    }
    var token = rid(), sess = rd("vlo_o_sess", {});
    sess[token] = key; wr("vlo_o_sess", sess);
    return J({ ok: true, token: token, user: { username: rec.username, id: key } });
  }
  function route(url, init) {
    var m = /\/api\/([A-Za-z0-9_\-]+)(?:\?([^#]*))?/.exec(String(url));
    if (!m) return null;
    var name = m[1], q = new URLSearchParams(m[2] || ""), body = null;
    try { body = init && init.body ? JSON.parse(init.body) : null; } catch (e) {}
    var sess = rd("vlo_o_sess", {});
    if (name === "register") return auth(body, "register");
    if (name === "login") return auth(body, "login");
    if (name === "save") {
      var owner = sess[body && body.token];
      if (!owner) return J({ ok: false, error: "Chưa đăng nhập" });
      var slot = (body.slot | 0);
      if (!wr("vlo_o_state_" + owner + "_" + slot, body.state)) return J({ ok: false, error: "Bộ nhớ trình duyệt đã đầy" });
      return J({ ok: true });
    }
    if (name === "load") {
      var o2 = sess[q.get("token")];
      if (!o2) return J({ ok: false, error: "Phiên đăng nhập hết hạn" });
      return J({ ok: true, state: rd("vlo_o_state_" + o2 + "_" + ((q.get("slot") | 0)), null) });
    }
    return J({ ok: false, error: "Chế độ offline: tính năng này cần máy chủ" });
  }
  var real = window.fetch ? window.fetch.bind(window) : null;
  window.fetch = function (url, init) {
    var r = null;
    try { r = route(typeof url === "string" ? url : (url && url.url) || url, init); } catch (e) { r = J({ ok: false, error: String(e) }, 500); }
    if (r) return Promise.resolve(r);
    return real ? real(url, init) : Promise.reject(new Error("no fetch"));
  };
  // Không có máy chủ realtime: net.js sẽ bắt lỗi và chơi một mình
  window.WebSocket = function () { throw new Error("Offline mode"); };
  window.WebSocket.OPEN = 1;
  window.__VLO_OFFLINE = true;
})();
