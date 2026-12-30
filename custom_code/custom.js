/* Personnalisation : thèmes de couleurs, filtres, statistiques et extrait de plan. */
(function () {
  // Logos : déposer les images sous ces noms dans le dossier "logos"
  var LOGOS = ['logos/logo_commune.png', 'logos/logo_procasef.png'];
  document.title = 'SIP Santhié 2 – Commune de Pire';
  var TITRE = 'Données parcellaires – Santhié 2, commune de Pire';
  var THEMES = { 'Consistanc': 'Consistance', 'Statut fon': 'Statut foncier', 'La parcell': 'Occupation' };
  var PALETTE = ['#ffd92f','#4daf4a','#e41a1c','#377eb8','#ff7f00','#984ea3','#a65628','#f781bf','#66c2a5','#e6ab02','#1b9e77'];
  var VIDE = 'Non renseigné';
  var couches = layer_Pire_web_3.getLayers();
  var theme = 'Consistanc', couleurs = {}, masques = {}, choisie = couches[0];

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
  function val(l, k) { var v = l.feature.properties[k]; return v === null || v === undefined || v === '' ? VIDE : String(v); }
  function numero(l) { var v = l.feature.properties['Num_parcel']; return v === null || v === '' ? 'sans numéro' : String(v); }
  function logos() { return LOGOS.map(function (s) { return '<img class="logo" src="' + s + '" alt="" onerror="this.remove()">'; }); }

  // ---------- Bandeau et échelle ----------
  var lg = logos();
  map.removeControl(title);
  var surfaces = couches.map(function (l) { return anneaux(l).reduce(function (s, a) { return s + (a.trou ? -1 : 1) * aire(a); }, 0); });
  var enquetes = couches.filter(function (l) { return val(l, 'Le répond') === 'Oui' || val(l, 'Statut fon') !== VIDE; }).length;
  function kpi(v, t) { return '<div class="kpi"><b>' + v + '</b><span>' + t + '</span></div>'; }
  var bandeau = document.createElement('header');
  bandeau.id = 'bandeau';
  bandeau.innerHTML = lg[0] + '<div class="titre"><h1>Système d\'information parcellaire</h1><p>Santhié 2 · Commune de Pire</p></div><div class="kpis">' +
    kpi(couches.length, 'parcelles') + kpi(fr(surfaces.reduce(function (a, b) { return a + b; }, 0) / 10000, 2) + ' ha', 'surface parcellaire') +
    kpi(Math.round(100 * enquetes / couches.length) + ' %', 'statut renseigné') + '</div><button id="apropos" title="À propos">i</button>' + lg[1];
  document.body.insertBefore(bandeau, document.body.firstChild);
  map.invalidateSize();
  var ico = document.createElement('link'); ico.rel = 'icon'; ico.href = LOGOS[0]; document.head.appendChild(ico);
  var fiche = document.createElement('dialog');
  fiche.id = 'fiche';
  fiche.innerHTML = '<div class="marques">' + logos().join('') + '</div><h2>À propos de cette carte</h2>' +
    '<dl><dt>Zone</dt><dd>Santhie 2, commune de Pire Goureye</dd><dt>Données</dt><dd>' + couches.length + ' parcelles</dd>' +
    '<dt>Projection</dt><dd>WGS 84  UTM zone 28N</dd><dt>Réalisation</dt><dd>Elhadji Ka, Etudiant en Master 2 Géomatique, USSEIN</dd></dl>' +
    '<p>Carte d\'information.</p><form method="dialog"><button>Fermer</button></form>';
  document.body.appendChild(fiche);
  document.getElementById('apropos').onclick = function () { fiche.showModal(); };
  var emprise = layer_Pire_web_3.getBounds();
  map.fitBounds(emprise);
  L.control.scale({ imperial: false, position: 'bottomleft' }).addTo(map);

  // ---------- Panneau latéral ----------
  var panneau = L.control({ position: 'topright' });
  panneau.onAdd = function () {
    var d = L.DomUtil.create('div', 'panneau');
    d.innerHTML = '<details ' + (window.innerWidth > 700 ? 'open' : '') + '><summary>Analyse et extrait</summary>' +
      '<label>Thème<select id="theme">' + Object.keys(THEMES).map(function (k) { return '<option value="' + k + '">' + THEMES[k] + '</option>'; }).join('') + '</select></label>' +
      '<div id="stats"></div>' +
      '<label>Numéro de parcelle<input id="choix" type="search" list="numeros" autocomplete="off" placeholder="Écrire ou choisir un numéro"></label>' +
      '<datalist id="numeros"></datalist><div id="message" role="alert"></div>' +
      '<div class="boutons"><button id="voir">Localiser</button><button id="extraire" class="principal">Extrait de plan</button>' +
      '<button id="ensemble">Vue d\'ensemble</button><button id="exporter">Exporter (CSV)</button></div></details>';
    L.DomEvent.disableClickPropagation(d); L.DomEvent.disableScrollPropagation(d);
    return d;
  };
  panneau.addTo(map);
  var el = function (id) { return document.getElementById(id); };

  // Un nom unique par parcelle : les doublons deviennent "1085" et "1085 bis"
  var vus = {}, noms = couches.map(function (l) {
    var n = numero(l); vus[n] = (vus[n] || 0) + 1;
    if (n === 'sans numéro') return n + ' ' + vus[n];
    return vus[n] === 1 ? n : n + ' bis';
  });
  noms.slice().sort(function (a, b) { return (parseFloat(a) || 1e9) - (parseFloat(b) || 1e9) || a.localeCompare(b); })
    .forEach(function (n) { var o = document.createElement('option'); o.value = n; el('numeros').appendChild(o); });
  // Renvoie la parcelle saisie, ou null avec un message
  function chercher() {
    var saisie = el('choix').value.trim().toLowerCase(), i = noms.indexOf(saisie);
    el('message').textContent = i >= 0 ? '' : (saisie ? 'Aucune parcelle « ' + saisie + ' ».' : 'Écrivez un numéro de parcelle.');
    return i >= 0 ? (choisie = couches[i]) : null;
  }
  function localiser() {
    var l = chercher(); if (!l) return;
    if (masques[val(l, theme)]) { delete masques[val(l, theme)]; dessiner(); } // réaffiche une classe masquée
    map.closePopup(); // rouvre la fiche à neuf pour garder le bouton d'extrait
    map.fitBounds(l.getBounds(), { maxZoom: 20 }); l.openPopup();
  }

  // ---------- Couleurs, légende filtrante et statistiques ----------
  function dessiner() {
    var total = {};
    couches.forEach(function (l) { var v = val(l, theme); total[v] = (total[v] || 0) + 1; });
    var cles = Object.keys(total).sort(function (a, b) { return (a === VIDE) - (b === VIDE) || total[b] - total[a]; });
    cles.forEach(function (v, i) { couleurs[v] = v === VIDE ? '#bbbbbb' : PALETTE[i % PALETTE.length]; });
    couches.forEach(function (l) {
      var v = val(l, theme), cache = masques[v];
      l.setStyle({ color: couleurs[v], fillColor: couleurs[v], opacity: cache ? 0 : 1, fillOpacity: cache ? 0 : 0.45 });
      if (l.getElement && l.getElement()) l.getElement().style.pointerEvents = cache ? 'none' : '';
    });
    el('stats').innerHTML = '<p><b>' + couches.length + '</b> parcelles (décocher pour masquer)</p>' + cles.map(function (v) {
      var pct = Math.round(100 * total[v] / couches.length);
      return '<label class="classe"><input type="checkbox" data-v="' + esc(v) + '"' + (masques[v] ? '' : ' checked') + '>' +
        '<i style="background:' + couleurs[v] + '"></i>' + esc(v) + '<span>' + total[v] + ' (' + pct + ' %)</span></label>';
    }).join('');
    el('stats').querySelectorAll('input').forEach(function (c) {
      c.onchange = function () { masques[c.dataset.v] = !c.checked; dessiner(); };
    });
  }
  el('theme').onchange = function () { theme = this.value; masques = {}; dessiner(); };
  el('choix').oninput = function () { el('message').textContent = ''; };
  el('choix').onchange = function () { if (noms.indexOf(this.value.trim().toLowerCase()) >= 0) localiser(); };
  el('choix').onkeydown = function (e) { if (e.key === 'Enter') localiser(); };
  el('voir').onclick = localiser;
  el('extraire').onclick = function () { var l = chercher(); if (l) extrait(l); };

  // Bouton d'extrait dans chaque infobulle
  couches.forEach(function (l) {
    l.on('popupopen', function (e) {
      choisie = l; el('choix').value = noms[couches.indexOf(l)]; el('message').textContent = '';
      var n = e.popup._contentNode;
      if (n.querySelector('.btn-extrait')) return;
      var b = document.createElement('button');
      b.className = 'btn-extrait'; b.textContent = 'Extrait de plan'; b.onclick = function () { extrait(l); };
      n.appendChild(b);
    });
  });

  // ---------- Conversion WGS84 -> UTM zone 28N (EPSG:32628) ----------
  function utm(c) {
    var a = 6378137, f = 1 / 298.257223563, k0 = 0.9996, e2 = f * (2 - f), ep = e2 / (1 - e2);
    var p = c[1] * Math.PI / 180, dl = (c[0] + 15) * Math.PI / 180;
    var N = a / Math.sqrt(1 - e2 * Math.pow(Math.sin(p), 2)), T = Math.pow(Math.tan(p), 2), C = ep * Math.pow(Math.cos(p), 2), A = dl * Math.cos(p);
    var M = a * ((1 - e2/4 - 3*e2*e2/64 - 5*e2*e2*e2/256) * p - (3*e2/8 + 3*e2*e2/32 + 45*e2*e2*e2/1024) * Math.sin(2*p)
      + (15*e2*e2/256 + 45*e2*e2*e2/1024) * Math.sin(4*p) - (35*e2*e2*e2/3072) * Math.sin(6*p));
    return [500000 + k0 * N * (A + (1-T+C) * Math.pow(A,3)/6 + (5-18*T+T*T+72*C-58*ep) * Math.pow(A,5)/120),
      k0 * (M + N * Math.tan(p) * (A*A/2 + (5-T+9*C+4*C*C) * Math.pow(A,4)/24 + (61-58*T+T*T+600*C-330*ep) * Math.pow(A,6)/720))];
  }
  // Anneaux d'une parcelle en UTM, sans répéter le premier sommet
  function anneaux(l) {
    var g = l.feature.geometry, polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates, r = [];
    polys.forEach(function (p) { p.forEach(function (a, i) { var q = a.map(utm); q.pop(); q.trou = i > 0; r.push(q); }); });
    return r;
  }
  function aire(a) { var s = 0; a.forEach(function (p, i) { var q = a[(i+1) % a.length]; s += (p[0]-a[0][0])*(q[1]-a[0][1]) - (q[0]-a[0][0])*(p[1]-a[0][1]); }); return Math.abs(s) / 2; }
  function dist(p, q) { return Math.hypot(q[0]-p[0], q[1]-p[1]); }
  function fr(x, n) { return x.toLocaleString('fr-FR', { minimumFractionDigits: n, maximumFractionDigits: n }); }

  // ---------- Extrait de plan, mise en page du modèle A4 ----------
  // La feuille est dessinée en SVG dans un repère de 1075 x 1520 unités (= 210 x 297 mm)
  function extrait(l) {
    var U = 1075 / 210; // unités par millimètre
    var rings = anneaux(l), p = l.feature.properties;
    function centre(a) { return a.reduce(function (s, q) { return [s[0]+q[0]/a.length, s[1]+q[1]/a.length]; }, [0,0]); }
    function boite(r) {
      var pts = [].concat.apply([], r), x = pts.map(function (q) { return q[0]; }), y = pts.map(function (q) { return q[1]; });
      return { x0: Math.min.apply(null,x), x1: Math.max.apply(null,x), y0: Math.min.apply(null,y), y1: Math.max.apply(null,y) };
    }
    var b = boite(rings), c = [(b.x0+b.x1)/2, (b.y0+b.y1)/2];
    function proj(den, ox, oy) { var k = 1000/den*U; return function (q) { return [ox + (q[0]-c[0])*k, oy - (q[1]-c[1])*k]; }; }
    function chemin(a, P) { return 'M' + a.map(function (q) { return P(q).map(function (v) { return v.toFixed(1); }).join(' '); }).join('L') + 'Z'; }
    function T(x, y, t, s, extra) { return '<text x="' + x + '" y="' + y + '" font-size="' + (s || 22) + '" ' + (extra || '') + '>' + esc(t) + '</text>'; }
    var mid = 'text-anchor="middle"';
    function lot(v) { return numero(v) === 'sans numéro' ? 'Lot ?' : 'Lot ' + numero(v); }

    // Échelle principale : la plus grande qui fait tenir la parcelle dans 400 x 260 unités
    var den = [200,250,500,1000,2000,2500,5000,10000].filter(function (d) { var k = 1000/d*U; return (b.x1-b.x0)*k <= 400 && (b.y1-b.y0)*k <= 260; })[0] || 20000;
    var P = proj(den, 470, 990), S = proj(10000, 166, 644);

    var plan = '', situation = '';
    couches.forEach(function (v) {
      var r = anneaux(v), moi = v === l;
      situation += '<path d="' + r.map(function (a) { return chemin(a, S); }).join('') + '" fill="none" stroke="' + (moi ? '#f00' : '#7dd') + '" stroke-width="' + (moi ? 2.5 : 0.8) + '"/>';
      if (moi) return;
      plan += '<path d="' + r.map(function (a) { return chemin(a, P); }).join('') + '" fill="none" stroke="#0ff" stroke-width="1.2"/>';
      var q = P(centre(r[0]));
      if (q[0] > 110 && q[0] < 960 && q[1] > 850 && q[1] < 1125) plan += T(q[0], q[1], lot(v), 15, mid);
    });
    plan += '<path d="' + rings.map(function (a) { return chemin(a, P); }).join('') + '" fill="none" stroke="#f00" stroke-width="3"/>';
    var o = P(c);
    plan += T(o[0], o[1], lot(l), 17, mid);

    // Bornes, longueurs des côtés (le long du trait) et surface
    var bornes = [], surface = 0, n = 0;
    rings.forEach(function (a) {
      surface += (a.trou ? -1 : 1) * aire(a);
      a.forEach(function (q, i) {
        var s = a[(i+1) % a.length], A = P(q), B = P(s), m = [(A[0]+B[0])/2, (A[1]+B[1])/2];
        var ang = Math.atan2(B[1]-A[1], B[0]-A[0]) * 180 / Math.PI;
        if (ang > 90) ang -= 180; if (ang < -90) ang += 180;
        n++;
        if (Math.hypot(B[0]-A[0], B[1]-A[1]) > 55)
          plan += T(m[0], m[1], '-' + dist(q, s).toFixed(3) + '-', 13, mid + ' transform="rotate(' + ang.toFixed(1) + ' ' + m[0] + ' ' + m[1] + ')" stroke="#fff" stroke-width="3" paint-order="stroke"');
        var dx = A[0]-o[0], dy = A[1]-o[1], h = Math.hypot(dx, dy) || 1;
        plan += T(A[0]+18*dx/h, A[1]+18*dy/h+5, 'Br.' + n, 15, mid + ' fill="#0bb"');
        bornes.push(['Br.' + n, q[0].toFixed(2), q[1].toFixed(2)]);
      });
    });

    // Tableau des coordonnées (lignes resserrées s'il y a beaucoup de bornes)
    var hl = Math.min(20, 240 / bornes.length), y = 1155;
    function rangee(cells, haut) {
      var s = '';
      cells.forEach(function (t, i) {
        var x = 628 + i * 280 / cells.length, w = 280 / cells.length;
        s += '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + haut + '" fill="#fff" stroke="#000"/>' + T(x + w/2, y + haut*0.75, t, Math.min(13, haut*0.7), mid);
      });
      y += haut; return s;
    }
    var table = rangee(['Tableau des coordonnées des bornes'], 21) + rangee(['MAT', 'X', 'Y'], 20) + bornes.map(function (r) { return rangee(r, hl); }).join('');

    // Superficie en hectares, ares, centiares
    var m2 = Math.round(surface), sup = Math.floor(m2/10000) + '   ' + ('0' + Math.floor(m2/100)%100).slice(-2) + ' ' + ('0' + m2%100).slice(-2);

    // Champs modifiables avant impression
    var champs = [
      ['titre', 'Titre', ''], ['requisition', 'Réquisition N°', ''], ['morcellement', 'Morcellement N°', ''],
      ['lot', 'Lot N°', numero(l) === 'sans numéro' ? '' : numero(l)],
      ['requerant', 'Requérant', p['Nom du pro'] ? ((p['Prénom du'] || '') + ' ' + p['Nom du pro']).trim() : ''],
      ['village', 'Village', ''], ['livre', 'Livre foncier de', 'THIÈS'], ['departement', 'Département', 'TIVAOUANE'], ['commune', 'Commune', 'PIRE']
    ];
    var V = {}; champs.forEach(function (f) { V[f[0]] = f[2]; });
    function entete() {
      var pts = function (v) { return v || '...................'; }, lg = '';
      return lg + T(65, 98, 'REPUBLIQUE DU SENEGAL') + T(88, 124, '.......................................') + T(63, 173, 'Un Peuple-Un But-Une Foi') +
        T(63, 322, 'RÉGION DE THIES') + T(63, 397, 'DÉPARTEMENT DE ' + V.departement) + T(63, 477, 'COMMUNE DE ' + V.commune) +
        T(437, 98, 'TITRE: ' + pts(V.titre)) + T(418, 262, "Réquisition d'immatriculation N° " + pts(V.requisition)) +
        T(416, 336, 'Morcellement du Domaine National N° ' + pts(V.morcellement)) + T(416, 410, 'Lot N° ' + pts(V.lot)) + T(418, 478, 'Requérant ' + pts(V.requerant)) +
        T(925, 94, 'LIVRE FONCIER', 22, mid) + T(955, 154, 'DE', 22, mid) + T(961, 222, V.livre, 22, mid) + T(946, 450, 'Village', 22, mid) + T(961, 492, pts(V.village), 22, mid);
    }
    var date = new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });

    var svg = '<svg viewBox="0 0 1075 1520" width="210mm" height="296mm" font-family="Arial, Helvetica, sans-serif">' +
      '<defs><clipPath id="cadreSit"><rect x="66" y="553" width="200" height="183"/></clipPath><clipPath id="cadrePlan"><rect x="80" y="830" width="910" height="310"/></clipPath></defs>' +
      '<g fill="none" stroke="#000" stroke-width="2"><rect x="51" y="51" width="972" height="1418"/><path d="M51 537H1023"/><rect x="66" y="552" width="942" height="901"/></g>' +
      '<g id="entete"></g>' +
      '<rect x="66" y="553" width="200" height="183" fill="#222b33"/><g clip-path="url(#cadreSit)">' + situation + '</g>' +
      T(73, 787, 'Plan de situation : 1/10000') + T(641, 608, 'ha  a  ca', 22, 'xml:space="preserve"') + T(524, 648, 'Superficie:  ' + sup, 22, 'xml:space="preserve"') +
      '<path d="M933 586V680M898 646h12M956 646h12" stroke="#000" stroke-width="2"/><path d="M933 586l-5 20h10z"/><ellipse cx="936" cy="646" rx="19" ry="11" fill="none" stroke="#000"/>' + T(933, 653, 'N', 20, mid) +
      '<g clip-path="url(#cadrePlan)">' + plan + '</g>' + table +
      T(83, 1370, "Projet d'extrait – non certifié") + T(83, 1410, 'Établi le ' + date) + T(668, 1420, 'Échelle : 1/' + den) +
      '<text x="537" y="900" font-size="100" fill="#c00" opacity="0.13" text-anchor="middle" transform="rotate(-35 537 900)">NON CERTIFIÉ</text></svg>';

    fermer();
    var d = document.createElement('div');
    d.id = 'extrait';
    d.innerHTML = '<div class="actions"><div class="champs">' + champs.map(function (f) {
      return '<label>' + f[1] + '<input data-f="' + f[0] + '" value="' + esc(f[2]) + '"></label>';
    }).join('') + '</div><button id="imprimer">Imprimer / Enregistrer en PDF</button> <button id="fermer">Fermer</button></div><div class="feuille">' + svg + '</div>';
    document.body.appendChild(d);
    var g = d.querySelector('#entete');
    g.innerHTML = entete();
    d.querySelectorAll('input').forEach(function (i) { i.oninput = function () { V[i.dataset.f] = i.value; g.innerHTML = entete(); }; });
    el('imprimer').onclick = function () { window.print(); };
    el('fermer').onclick = fermer;
  }
  function fermer() { var d = el('extrait'); if (d) d.remove(); }

  el('ensemble').onclick = function () { map.closePopup(); map.fitBounds(emprise); };

  // Export des parcelles affichées : informations foncières uniquement, aucune donnée personnelle
  el('exporter').onclick = function () {
    var cols = [['N° parcelle','Num_parcel'],['Consistance','Consistanc'],['Statut foncier','Statut fon'],['Nature','Nature de ']];
    var q = function (s) { s = String(s); if (/^[=+\-@]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
    var lignes = [cols.map(function (c) { return q(c[0]); }).concat(q('Surface (m2)')).join(';')];
    couches.forEach(function (l, i) {
      if (masques[val(l, theme)]) return;
      lignes.push(cols.map(function (c) { return q(val(l, c[1])); }).concat(q(fr(surfaces[i], 1))).join(';'));
    });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff' + lignes.join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    a.download = 'parcelles.csv'; a.click();
  };

  // Surbrillance au survol et numéros aux grands zooms
  couches.forEach(function (l, i) {
    l.on('mouseover', function () { l.setStyle({ weight: 4, fillOpacity: 0.7 }); });
    l.on('mouseout', function () { l.setStyle({ weight: 2, fillOpacity: masques[val(l, theme)] ? 0 : 0.45 }); });
  });
  var numeros = L.layerGroup(couches.map(function (l) {
    return L.marker(l.getBounds().getCenter(), { interactive: false, icon: L.divIcon({ className: 'num', html: esc(numero(l) === 'sans numéro' ? '?' : numero(l)), iconSize: [40, 14] }) });
  }));
  function majNumeros() { if (map.getZoom() >= 19) numeros.addTo(map); else map.removeLayer(numeros); }
  map.on('zoomend', majNumeros); majNumeros();

  dessiner();
})();
