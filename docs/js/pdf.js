// PDFボタン：ヘッダーの右と、各ページの青帯の副題の右（<div class="hero-pdf">）に置き、押すと「どのPDFを開くか」を選ぶメニューが出る。
//
// PDFができたら：
//   1) PDFファイルを docs/pdf/ に置く（ファイル名は下の一覧の file と同じにする）
//   2) 下の一覧で、そのPDFの ready を true にする
// ready が false の間は、メニューに「準備中」と出て、押せない。
(function () {
  var PDFS = [
    { title: "すべてのページ", note: "1つにまとめたPDF", file: "madoguchi_all.pdf", ready: false, all: true },
    { title: "要望", file: "madoguchi_top.pdf", ready: true },
    { title: "ENEOS", doc: true, file: "madoguchi_eneos.pdf", ready: true },
    { title: "厚生労働省", doc: true, file: "madoguchi_mhlw.pdf", ready: false },
    { title: "つくば市", doc: true, file: "madoguchi_tsukuba.pdf", ready: false },
    { title: "国会審議", doc: true, file: "madoguchi_kokkai.pdf", ready: false }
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

    // ボタンとメニューを1組作る（ヘッダー用と帯用で、中身は同じ）
    function makeMenu(id, label) {
    var wrap = el("div", "pdf-menu");
    var btn = el("button", "pdf-menu__button");
    btn.type = "button";
    btn.setAttribute("aria-haspopup", "true");
    btn.setAttribute("aria-expanded", "false");
    btn.setAttribute("aria-controls", id);
    btn.title = "PDFで読む・印刷する";
    btn.innerHTML = '<i class="bi bi-file-earmark-pdf" aria-hidden="true"></i><span>' + label + '</span>';

    var panel = el("div", "pdf-menu__panel");
    panel.id = id;
    panel.hidden = true;
    panel.appendChild(el("div", "pdf-menu__title", "PDFで読む・印刷する"));
    var list = el("ul", "pdf-menu__list");

    // 並びは、どのページでも上の一覧の順
    PDFS.forEach(function (p) {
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
      // 開けるPDFには先頭にPDFのアイコンを付ける（準備中は空けて、行の頭をそろえる）
      row.appendChild(el("i", "pdf-menu__icon" + (p.ready ? " bi bi-file-earmark-pdf-fill" : "")));
      row.firstChild.setAttribute("aria-hidden", "true");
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
    var top = makeMenu("pdf-menu-list", "PDF");
    var palette = header.querySelector('[data-md-component="palette"]');
    if (palette) header.insertBefore(top, palette); else header.appendChild(top);

    // 帯の副題の右（<div class="hero-pdf"> があるページ）
    var hero = document.querySelector(".hero-pdf");
    // 中身を空にしてから置く（ブラウザに残った古いページのリンクと、2つ並ばないように）
    if (hero) { hero.textContent = ""; hero.appendChild(makeMenu("pdf-menu-list-hero", "PDF")); }
  });
})();
