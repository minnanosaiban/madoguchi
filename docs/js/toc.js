// 右の目次：冒頭の紺の帯に重なる間は、目次を出さない（帯は、題名と求めだけを見せる場所）。
// 帯を過ぎたら、目次が現れる。見た目は css/site.css の .toc-on-hero で決めている。
// このJSが動かなくても、目次は最初から出たままで使える。
document.addEventListener("DOMContentLoaded", function () {
  var hero = document.querySelector(".hero-band");
  var nav = document.querySelector(".md-sidebar--secondary .md-nav--secondary");
  if (!hero || !nav) return;
  function update() {
    var r = nav.getBoundingClientRect();
    if (!r.height) { document.body.classList.remove("toc-on-hero"); return; }
    // 目次の上端が、帯の下端より上にあるか（少しでも重なる間は出さない）
    var onHero = r.top < hero.getBoundingClientRect().bottom;
    document.body.classList.toggle("toc-on-hero", onHero);
  }
  update();
  window.addEventListener("scroll", update, { passive: true });
  window.addEventListener("resize", update);
});
