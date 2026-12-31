// PDFボタン：ヘッダーの右と、トップページの帯の右下（<div class="hero-pdf">）に置き、押すと「どのPDFを開くか」を選ぶメニューが出る。
//
// PDFができたら：
//   1) PDFファイルを docs/pdf/ に置く（ファイル名は下の一覧の file と同じにする）
//   2) 下の一覧で、そのPDFの ready を true にする
// ready が false の間は、メニューに「準備中」と出て、押せない。
// page は、そのPDFに対応するページの場所（サイトの先頭からの相対パス）。いま見ているページのPDFは、一覧の先頭に出す。
(function () {
  var PDFS = [
    { title: "すべてのページ", note: "1つにまとめたPDF", file: "madoguchi_all.pdf", ready: false, all: true },
    { title: "要望", file: "madoguchi_top.pdf", page: "", ready: false },
    { title: "獨協医科大学埼玉医療センター", doc: true, file: "madoguchi_dokkyo.pdf", page: "dokkyo/", ready: false },
    { title: "ENEOS", doc: true, file: "madoguchi_eneos.pdf", page: "eneos/", ready: false },
    { title: "つくば市", doc: true, file: "madoguchi_tsukuba.pdf", page: "tsukuba/", ready: false },
    { title: "国会審議", doc: true, file: "madoguchi_kokkai.pdf", page: "kokkai/", ready: false }
  ];

  // サイトの先頭のURL（このファイルの場所 js/pdf.js から求める。どの階層のページでも同じになる）
  var script = document.currentScript;
  var base = script ? script.src.replace(/js\/pdf\.js(\?.*)?$/, "") : "";

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  }

  document.addEventListener("DOMContentLoaded", function () {
    var header = document.querySelector(".md-header__inner");
    if (!header || !base) return;

    // いま見ているページ（サイトの先頭からの相対パス）
    var here = location.href.split("#")[0].split("?")[0];
    var current = here.indexOf(base) === 0 ? here.slice(base.length).replace(/index\.html$/, "") : null;

    // ボタンとメニューを1組作る（ヘッダー用と帯用で、中身は同じ）
    function makeMenu(id) {
    var wrap = el("div", "pdf-menu");
    var btn = el("button", "pdf-menu__button");
    btn.type = "button";
    btn.setAttribute("aria-haspopup", "true");
    btn.setAttribute("aria-expanded", "false");
    btn.setAttribute("aria-controls", id);
    btn.innerHTML = '<i class="bi bi-file-earmark-pdf" aria-hidden="true"></i><span>PDF</span>';

    var panel = el("div", "pdf-menu__panel");
    panel.id = id;
    panel.hidden = true;
    panel.appendChild(el("div", "pdf-menu__title", "PDFで読む・印刷する"));
    var list = el("ul", "pdf-menu__list");

    // いま見ているページのPDFを先頭に、次に「すべてのページ」、残りは一覧の順
    var items = PDFS.slice().sort(function (a, b) {
      function rank(p) { return p.page === current ? 0 : p.all ? 1 : 2; }
      return rank(a) - rank(b);
    });

    items.forEach(function (p) {
      var li = el("li");
      var row = p.ready ? el("a", "pdf-menu__item") : el("span", "pdf-menu__item is-waiting");
      if (p.ready) {
        row.href = base + "pdf/" + p.file;
        row.target = "_blank";
        row.rel = "noopener";
      } else {
        row.setAttribute("aria-disabled", "true");
      }
      var name = el("span", "pdf-menu__name");
      // ナビと同じく、資料のページには「資料」の札を前に置く
      if (p.doc) name.appendChild(el("span", "pdf-menu__kind", "資料"));
      name.appendChild(document.createTextNode(p.title));
      row.appendChild(name);
      var side = p.ready ? (p.note || "") : "準備中";
      if (side) row.appendChild(el("span", "pdf-menu__note", side));
      li.appendChild(row);
      list.appendChild(li);
    });
    panel.appendChild(list);

    wrap.appendChild(btn);
    wrap.appendChild(panel);

    function setOpen(open) {
      panel.hidden = !open;
      btn.setAttribute("aria-expanded", open ? "true" : "false");
      // 帯のボタン：下に入りきらず、上のほうが空いているときは、上に開く
      if (open && wrap.parentNode !== header) {
        wrap.classList.remove("pdf-menu--up");
        var box = btn.getBoundingClientRect();
        var below = window.innerHeight - box.bottom;
        if (panel.offsetHeight + 12 > below && box.top > below) wrap.classList.add("pdf-menu--up");
      }
    }
    btn.addEventListener("click", function (e) {
      setOpen(panel.hidden);
    });
    document.addEventListener("click", function (e) {
      if (!wrap.contains(e.target)) setOpen(false);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !panel.hidden) { setOpen(false); btn.focus(); }
    });
    return wrap;
    }

    // ヘッダー：明るさの切り替えボタンの左に置く（なければヘッダーの最後）
    var top = makeMenu("pdf-menu-list");
    var palette = header.querySelector('[data-md-component="palette"]');
    if (palette) header.insertBefore(top, palette); else header.appendChild(top);

    // 帯の右下（トップページ）
    var hero = document.querySelector(".hero-pdf");
    // 中身を空にしてから置く（ブラウザに残った古いページのリンクと、2つ並ばないように）
    if (hero) { hero.textContent = ""; hero.appendChild(makeMenu("pdf-menu-list-hero")); }
  });
})();
