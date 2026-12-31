/**
 * Launch Notification Service – Süreç Takibi mailleri (panelden ayrı proje)
 * Ürün tablosunu 10 dakikada bir okur, Ayarlar sayfasındaki tercihlere göre mail gönderir.
 * SMTP şifresi burada tutulmaz: gönderen adresi Gmail'deki "Postayı şu adresten gönder" listesinden gelir.
 */
var TABLO_ID = 'YOUR_SPREADSHEET_ID';
var PANEL = 'https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec';
var TZ = 'Europe/Istanbul';
var ASAMA = ['', 'Fotoğraf Çekimi', 'AI Görsel', 'Online Açılış', 'Tamamlandı'];
var ROL = {
  talep: { ad: 'Fotoğraf talebi', is: 'fotoğraf talebi bekliyor', gerek: 'Fotoğraf talebini açman gerekiyor.' },
  1: { ad: 'Fotoğraf çekimi', is: 'fotoğraf çekimi bekliyor', gerek: 'Fotoğraf talebi açıldı, sıradaki işlem sende.' },
  2: { ad: 'AI görsel', is: 'AI görsel bekliyor', gerek: 'Fotoğraf çekimi tamamlandı, sıradaki işlem sende.' },
  3: { ad: 'Online açılış', is: 'online açılış bekliyor', gerek: 'Görseller hazır, sıradaki işlem sende.' }
};

/* Bir kez çalıştırılır: 10 dakikalık kontrolü kurar ve sana bir örnek mail gönderir */
function kurulum() {
  ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('calis').timeBased().everyMinutes(10).create();
  var h = hesap_(), a = ayar_(), var_ = {
    'Mail bildirimleri': 'Kapalı', 'Mail deneme modu': 'Açık', 'Mail: Yeni ürün': 'Açık', 'Mail: Sıra sende': 'Açık', 'Mail: Sorun bildirildi': 'Açık', 'Mail: Sabah özeti': 'Açık',
    'Sabah özeti saati': '08:45', 'Sabah özeti günleri': 'Hafta içi', 'Mail adresi: Fotoğraf talebi': '', 'Mail adresi: Fotoğraf çekimi': '', 'Mail adresi: AI görsel': '',
    'Mail adresi: Online açılış': '', 'Mail adresi: Yöneticiler': '', 'Mail gönderen adresi': '', 'Mail gönderen adı': '', 'Mail denemesi': '' };
  for (var k in var_) if (k in a) delete var_[k];
  ayarYaz_(var_);
  durum_(h, 'Mailler kapalı.');
  ornek_(ayar_(), h);
}

function calis() {
  var kilit = LockService.getScriptLock(); if (!kilit.tryLock(1000)) return;
  try {
    var a = ayar_(), h = null, hata = [], n = 0;
    if (a['Mail denemesi'] === 'İstendi') { h = hesap_(); try { ornek_(a, h); ayarYaz_({ 'Mail denemesi': 'Gönderildi' }); } catch (e) { hata.push(e.message); ayarYaz_({ 'Mail denemesi': 'Hata' }); } }
    if (a['Mail bildirimleri'] !== 'Açık') {
      hafiza_(null);   // kapalıyken biriken değişiklikler açılınca toplu gitmesin
      if (h || a['Mail durumu'] !== 'Mailler kapalı.') durum_(h || hesap_(), hata.length ? hata.join(' ') : 'Mailler kapalı.');
      return;
    }
    h = h || hesap_();
    var L = urunler_(), eski = hafiza_(), yeni = {}, grup = {}, sorunlu = [], eklenen = [], bos = {};
    L.forEach(function (p) { yeni[p.id] = [p.rol, p.sorun]; });
    if (eski) {
      L.forEach(function (p) {
        var e = eski[p.id] || ['', ''];
        if (!eski[p.id] && a['Mail: Yeni ürün'] !== 'Kapalı') eklenen.push(p);   // herkese gider, ayrıca "sıra sende" maili çıkmaz
        else if (p.rol !== '4' && p.rol !== e[0] && a['Mail: Sıra sende'] === 'Açık') {
          var k = alici_(a, p); if (!k.length) { bos[ROL[p.rol].ad] = 1; return; }
          var key = p.rol + '|' + k.join(','); (grup[key] = grup[key] || { rol: p.rol, k: k, u: [] }).u.push(p);
        }
        if (p.sorun && p.sorun !== e[1] && p.rol !== '4' && a['Mail: Sorun bildirildi'] === 'Açık') sorunlu.push(p);
      });
      if (eklenen.length) {
        var her = herkes_(a), yb = eklenen.length === 1 ? 'Yeni ürün eklendi' : eklenen.length + ' yeni ürün eklendi';
        if (!her.length) bos['Sorumlular'] = 1;
        else try { gonder_(a, h, her, eklenen.length === 1 ? 'Yeni ürün: ' + eklenen[0].stok + ' ' + eklenen[0].ad : yb, sablon_(yb, 'Takip listesine eklendi, süreç fotoğraf aşamasından başlıyor.', eklenen, false, a)); n++; }
        catch (e0) { hata.push(e0.message); eklenen.forEach(function (p) { delete yeni[p.id]; }); }
      }
      for (var g in grup) {
        var x = grup[g], b = x.u.length + ' ürün ' + ROL[x.rol].is;
        try { gonder_(a, h, x.k, x.u.length === 1 ? x.u[0].stok + ' ' + ROL[x.rol].is : b, sablon_(b, ROL[x.rol].gerek, x.u)); n++; }
        catch (e1) { hata.push(e1.message); x.u.forEach(function (p) { if (eski[p.id]) yeni[p.id][0] = eski[p.id][0]; else delete yeni[p.id]; }); }
      }
      sorunlu.forEach(function (p) {
        var k = tekil_(alici_(a, p).concat(adres_(a['Mail adresi: Yöneticiler']))); if (!k.length) return;
        try { gonder_(a, h, k, 'Sorun bildirildi: ' + p.stok, sablon_('Sorun bildirildi', ROL[p.rol].ad + ' aşamasında bir sorun var.', [p])); n++; }
        catch (e2) { hata.push(e2.message); if (yeni[p.id]) yeni[p.id][1] = (eski[p.id] || ['', ''])[1]; }
      });
    }
    hafiza_(yeni);
    n += ozet_(a, h, L, hata);
    var eks = Object.keys(bos); if (eks.length) hata.push('Mail adresi eksik: ' + eks.join(', ') + '.');
    durum_(h, hata.length ? tekil_(hata).join(' ') : a['Mail deneme modu'] === 'Kapalı' ? 'Mailler açık.' : 'Deneme modunda, mailler yalnızca sana gidiyor.');
  } finally { kilit.releaseLock(); }
}

function ozet_(a, h, L, hata) {
  if (a['Mail: Sabah özeti'] !== 'Açık') return 0;
  var s = new Date(), gun = Utilities.formatDate(s, TZ, 'yyyy-MM-dd'), P = PropertiesService.getScriptProperties();
  if (P.getProperty('OZET') === gun) return 0;
  if (a['Sabah özeti günleri'] !== 'Her gün' && Number(Utilities.formatDate(s, TZ, 'u')) > 5) return 0;
  var dk = function (x) { x = String(x).split(':'); return x[0] * 60 + Number(x[1] || 0); }, fark = dk(Utilities.formatDate(s, TZ, 'HH:mm')) - dk(a['Sabah özeti saati'] || '08:45');
  if (fark < 0 || fark > 180) return 0;
  P.setProperty('OZET', gun);
  var kisi = {}, yon = adres_(a['Mail adresi: Yöneticiler']), bek = L.filter(function (p) { return p.rol !== '4'; }), n = 0;
  bek.sort(function (x, y) { return (y.gun == null ? -1 : y.gun) - (x.gun == null ? -1 : x.gun); });
  bek.forEach(function (p) { alici_(a, p).forEach(function (k) { if (yon.indexOf(k) < 0) (kisi[k] = kisi[k] || []).push(p); }); });
  yon.forEach(function (k) { kisi[k] = bek; });
  if (!Object.keys(kisi).length && a['Mail deneme modu'] !== 'Kapalı') kisi[h.ana] = bek;
  for (var k in kisi) {
    var u = kisi[k], g = u.filter(function (p) { return p.gun != null && p.gun >= Number(a['Kırmızı ve gecikme sınırı (gün)'] || 5); }).length; if (!u.length) continue;
    try { gonder_(a, h, [k], 'Günlük özet: ' + u.length + ' ürün bekliyor' + (g ? ', ' + g + ' gecikmiş' : ''), sablon_('Bugün bekleyen ' + u.length + ' ürün', g ? g + ' ürün gecikmiş. En uzun bekleyen en üstte.' : 'Geciken ürün yok.', u, true)); n++; } catch (e) { hata.push(e.message); }
  }
  return n;
}
function ornek_(a, h) {
  var L = urunler_().filter(function (p) { return p.rol !== '4'; }).slice(0, 2);
  gonder_(a, h, [h.ana], 'Örnek: ' + L.length + ' ürün işlem bekliyor', sablon_(L.length + ' ürün işlem bekliyor', 'Bu bir örnek maildir. Sıra birine geçtiğinde mail böyle görünür.', L), true);
}

/* ---------- Tablo ---------- */
function sayfa_(ad) { return SpreadsheetApp.openById(TABLO_ID).getSheetByName(ad); }
function metin_(x) { return Object.prototype.toString.call(x) === '[object Date]' ? Utilities.formatDate(x, TZ, 'HH:mm') : String(x == null ? '' : x).trim(); }
function ayar_() { var o = {}; sayfa_('Ayarlar').getDataRange().getValues().slice(1).forEach(function (r) { if (r[0]) o[String(r[0]).trim()] = metin_(r[1]); }); return o; }
function ayarYaz_(m) {
  var sh = sayfa_('Ayarlar'), v = sh.getDataRange().getValues(), yer = {};
  v.forEach(function (r, i) { yer[String(r[0]).trim()] = i + 1; });
  for (var k in m) { var r = yer[k]; if (!r) { r = sh.getLastRow() + 1; sh.getRange(r, 1).setValue(k); } sh.getRange(r, 2).setNumberFormat('@').setValue(m[k]); }
}
function durum_(h, t) { ayarYaz_({ 'Mail durumu': t, 'Mail son kontrol': Utilities.formatDate(new Date(), TZ, 'dd.MM.yyyy HH:mm'), 'Mail hesabı': h.ana, 'Mail gönderen seçenekleri': h.hepsi.join(', ') }); }
function urunler_() {
  var v = sayfa_('Ürünler').getDataRange().getValues(), s = {}; v[0].forEach(function (b, i) { s[String(b).trim()] = i; });
  ['ID', 'Aşama', 'Durum', 'Ürün Adı', 'Stok Kodu', 'Aşama Başlangıcı'].forEach(function (b) { if (!(b in s)) throw new Error('"' + b + '" sütunu bulunamadı.'); });
  var al = function (r, b) { return b in s ? metin_(r[s[b]]) : ''; };
  return v.slice(1).filter(function (r) { return r[s['ID']]; }).map(function (r) {
    var st = Math.max(1, ASAMA.indexOf(al(r, 'Aşama'))), b = r[s['Aşama Başlangıcı']];
    return { id: al(r, 'ID'), ad: al(r, 'Ürün Adı'), stok: al(r, 'Stok Kodu').split(/[,;\n]/)[0].trim() || al(r, 'Ürün Adı'), sorun: al(r, 'Sorun'), sorumlu: al(r, 'Sorumlu'), not: al(r, 'Son Not'), kat: al(r, 'Kategori'), fayda: al(r, 'Fayda Ailesi'), kodlar: al(r, 'Stok Kodu').replace(/\s*\n\s*/g, ', '),
      drive: al(r, 'Drive Klasörü') || al(r, 'Diğer Bağlantılar').split(/\s/)[0], rol: st === 1 && al(r, 'Durum') === 'Talep açılmadı' ? 'talep' : String(st),
      gun: st < 4 && b && b.getTime ? Math.floor((new Date().getTime() - b.getTime()) / 864e5) : null };
  });
}
function hafiza_(y) {   // son görülen aşamalar; parça parça saklanır
  var P = PropertiesService.getScriptProperties(), n = Number(P.getProperty('H_N') || 0), i;
  if (y === undefined) { if (!n) return null; var t = ''; for (i = 0; i < n; i++) t += P.getProperty('H_' + i) || ''; try { return JSON.parse(t); } catch (e) { return null; } }
  if (y === null) { if (n) { for (i = 0; i < n; i++) P.deleteProperty('H_' + i); P.deleteProperty('H_N'); } return; }
  var s = JSON.stringify(y).replace(/[\u0080-\uffff]/g, function (c) { return '\\u' + ('000' + c.charCodeAt(0).toString(16)).slice(-4); }), k = Math.ceil(s.length / 8000), o = { H_N: String(k) };
  for (i = 0; i < k; i++) o['H_' + i] = s.substr(i * 8000, 8000);
  P.setProperties(o); for (i = k; i < n; i++) P.deleteProperty('H_' + i);
}

/* ---------- Gönderim ---------- */
function adres_(t) { return tekil_(String(t || '').split(/[,;\s]+/).filter(function (x) { return /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]{2,}$/.test(x); })); }
function tekil_(l) { return l.filter(function (x, i) { return l.indexOf(x) === i; }); }
function herkes_(a) { var l = []; for (var k in ROL) l = l.concat(adres_(a['Mail adresi: ' + ROL[k].ad])); return tekil_(l.concat(adres_(a['Mail adresi: Yöneticiler']))); }
function alici_(a, p) {   // ürüne özel sorumlu > aşamanın varsayılan sorumlusu
  if (p.sorumlu) { var d = adres_(p.sorumlu); if (d.length) return d; for (var k in ROL) if (a['Sorumlu: ' + ROL[k].ad] === p.sorumlu) return adres_(a['Mail adresi: ' + ROL[k].ad]); }
  return adres_(a['Mail adresi: ' + ROL[p.rol].ad]);
}
function hesap_() {
  var l = Gmail.Users.Settings.SendAs.list('me').sendAs || [], ana = l.filter(function (x) { return x.isPrimary; })[0];
  return { ana: ana.sendAsEmail, hepsi: l.filter(function (x) { return x.isPrimary || x.verificationStatus === 'accepted'; }).map(function (x) { return x.sendAsEmail; }) };
}
function gonder_(a, h, kime, konu, html, ornek) {
  var den = a['Mail deneme modu'] !== 'Kapalı' || ornek, kim = a['Mail gönderen adresi'] || h.ana;
  var es = h.hepsi.filter(function (x) { return x.toLowerCase() === kim.toLowerCase(); })[0];
  var yanit = es ? '' : adres_(kim)[0] || ''; es = es || h.ana;   // SMTP ile tanıtılmamış adres: ana hesaptan gider, cevap o adrese düşer
  if (den && !ornek) { konu = '[Deneme] ' + konu; html = html.replace('<!--not-->', '<p style="margin:0 0 16px;padding:10px 14px;border-radius:10px;background:#fdf4d7;color:#80620f;font-size:14px">Deneme modu. Gerçek alıcı: ' + kac_(kime.join(', ')) + '</p>'); }
  var b64 = function (t) { return Utilities.base64Encode(t, Utilities.Charset.UTF_8); }, kod = function (t) { return '=?UTF-8?B?' + b64(t) + '?='; }, sat = function (t) { return b64(t).replace(/(.{76})/g, '$1\r\n'); };
  konu = konu.replace(/[\r\n]+/g, ' ');
  var duz = html.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<\/(p|div|h1|tr|td)>/g, '\n').replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\n\s*\n+/g, '\n\n').trim() + '\n\n' + PANEL, s = 'launch' + Utilities.getUuid().replace(/-/g, '');
  var ham = ['From: ' + kod((a['Mail gönderen adı'] || 'Ürün Süreç Takibi').replace(/[\r\n"]+/g, ' ')) + ' <' + es + '>', 'To: ' + (den ? [h.ana] : kime).join(', '), 'Subject: ' + kod(konu)].concat(yanit ? ['Reply-To: ' + yanit] : []).concat(['MIME-Version: 1.0',
    'Content-Type: multipart/alternative; boundary="' + s + '"', '', '--' + s, 'Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', sat(duz),
    '--' + s, 'Content-Type: text/html; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', sat(html), '--' + s + '--', '']).join('\r\n');
  Gmail.Users.Messages.send({ raw: Utilities.base64EncodeWebSafe(ham) }, 'me');
}
function kac_(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function sablon_(baslik, alt, L, asama, ek) {   // ek: yeni ürün mailinde kategori ve sıradaki işlem de yazar
  var kart = L.map(function (p) {
    var r = p.gun == null ? ['#f1f3f9', '#64708c'] : p.gun >= 5 ? ['#fcebed', '#b04a56'] : p.gun >= 3 ? ['#fdecdc', '#9c5a22'] : p.gun >= 1 ? ['#fdf4d7', '#80620f'] : ['#eaf0fe', '#2c4c9e'];
    return '<tr><td style="padding:14px 16px;border-top:1px solid #eaedf5"><p style="margin:0;font-weight:bold;font-size:16px;color:#2a3553">' + kac_(p.ad) + '</p><p style="margin:3px 0 0;font-size:14px;color:#64708c">' + kac_(ek ? p.kodlar || p.stok : p.stok) + (asama ? ', ' + ROL[p.rol].is : '') +
      (p.gun == null || ek ? '' : ' <span style="display:inline-block;margin-left:6px;padding:1px 9px;border-radius:20px;background:' + r[0] + ';color:' + r[1] + ';font-weight:bold;font-size:13px">' + (p.gun < 1 ? 'bugün geldi' : p.gun + ' gündür bekliyor') + '</span>') + '</p>' +
      (ek ? '<p style="margin:7px 0 0;font-size:14px;color:#2a3553">' + kac_([p.kat, p.fayda].filter(String).join(', ')) + (p.kat || p.fayda ? '<br>' : '') + (p.rol === '4' ? 'Süreç tamamlanmış.' : 'Sıradaki işlem: ' + ROL[p.rol].ad + (p.sorumlu || ek['Sorumlu: ' + ROL[p.rol].ad] ? ' (' + kac_(p.sorumlu || ek['Sorumlu: ' + ROL[p.rol].ad]) + ')' : '')) + '</p>' : '') +
      (p.sorun ? '<p style="margin:7px 0 0;font-size:14px;color:#b04a56">Sorun: ' + kac_(p.sorun) + '</p>' : p.not ? '<p style="margin:7px 0 0;font-size:14px;color:#2a3553">Not: ' + kac_(p.not) + '</p>' : '') +
      (/^https:\/\//.test(p.drive) ? '<p style="margin:7px 0 0;font-size:14px"><a href="' + kac_(p.drive) + '" style="color:#3f68cf">Drive klasörü</a></p>' : '') + '</td></tr>';
  }).join('');
  return '<div style="background:#f6f7fb;padding:24px 12px;font-family:Arial,sans-serif"><div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:18px;padding:24px 20px"><!--not--><h1 style="margin:0 0 6px;font-size:22px;color:#2a3553">' + kac_(baslik) + '</h1><p style="margin:0 0 18px;font-size:16px;color:#64708c">' + kac_(alt) +
    '</p><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse">' + kart + '</table><p style="margin:22px 0 4px"><a href="' + PANEL + '" style="display:inline-block;padding:12px 22px;border-radius:12px;background:#3f68cf;color:#ffffff;text-decoration:none;font-weight:bold;font-size:16px">Panelde aç</a></p></div></div>';
}
