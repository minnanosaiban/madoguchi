# サイトのページを、印刷用のPDF（A4）にする。
#
# 使い方（先に build.bat でサイトを作っておく）:
#   python scripts/make_pdf.py            … 下の PAGES を全部
#   python scripts/make_pdf.py top eneos  … 名前で選ぶ
#
# 出力先は docs/pdf/。ファイル名は docs/js/pdf.js の一覧と同じ。
# 見た目は scripts/pdf.css（PDFを作るときだけ差し込む。サイトの表示は変わらない）。
# Chrome を画面なしで動かして印刷するので、Chrome か Edge が必要。追加のパッケージは不要。
import datetime
import functools
import http.server
import os
import re
import shutil
import subprocess
import sys
import tempfile
import threading
import urllib.parse

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = os.path.join(ROOT, "site")
OUT = os.path.join(ROOT, "docs", "pdf")
SITE_NAME = "知らされない通報対応"
SITE_URL = "https://minnanosaiban.github.io/madoguchi/"

# 名前, サイト内のパス, PDFのファイル名, 柱に出すページ名
PAGES = [
    ("top", "", "madoguchi_top.pdf", "要望"),
    ("eneos", "eneos/", "madoguchi_eneos.pdf", "通報事例　ENEOS"),
]

BROWSERS = [
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
]


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def css_string(s):
    return '"' + s.replace("\\", "\\\\").replace('"', '\\"') + '"'


def toc_pages(pdf_path, heads):
    """見出しごとのページ番号を返す。{id: ページ番号}。pypdf がなければ空。
    見出しの文字は目次にも出るので、その文字がある最後のページを見出しのページとする。"""
    try:
        import unicodedata

        from pypdf import PdfReader
    except ImportError:
        return {}

    def flat(t):
        return re.sub(r"\s+", "", unicodedata.normalize("NFKC", t))

    texts = [flat(pg.extract_text() or "") for pg in PdfReader(pdf_path).pages]
    keys = [(hid, flat(re.sub(r"<.*?>", "", title))) for hid, title in heads]
    # 目次のあるページ（「目次」と全部の見出しがある最初のページ）では、目次の中の1回分を数えない
    toc_no = next((n for n, t in enumerate(texts, 1) if "目次" in t and all(k in t for _, k in keys)), None)
    pages = {}
    for hid, key in keys:
        hit = [n for n, t in enumerate(texts, 1) if t.count(key) > (1 if n == toc_no else 0)]
        if hit:
            pages[hid] = hit[-1]
    return pages


def main():
    want = sys.argv[1:]
    pages = [p for p in PAGES if not want or p[0] in want]
    if not pages:
        sys.exit("該当するページがありません: " + " ".join(want))
    browser = next((b for b in BROWSERS if os.path.exists(b)), None)
    if not browser:
        sys.exit("Chrome も Edge も見つかりません。")
    if not os.path.exists(os.path.join(SITE, "index.html")):
        sys.exit("site/ がありません。先に build.bat を実行してください。")

    with open(os.path.join(ROOT, "scripts", "pdf.css"), encoding="utf-8") as f:
        css = f.read()
    today = datetime.date.today()
    made = "%d年%d月%d日" % (today.year, today.month, today.day)

    # site/ をこのPCの中だけで配信する（空いているポートを自動で使う）
    handler = functools.partial(Quiet, directory=SITE)
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    origin = "http://127.0.0.1:%d/" % server.server_address[1]

    os.makedirs(OUT, exist_ok=True)
    profile = tempfile.mkdtemp()
    tmp_dir = os.path.join(SITE, "_pdf")
    os.makedirs(tmp_dir, exist_ok=True)
    try:
        for name, path, pdf_name, label in pages:
            src = os.path.join(SITE, path.replace("/", os.sep), "index.html")
            with open(src, encoding="utf-8") as f:
                html = f.read()
            page_url = SITE_URL + path
            # 柱（2ページ目から、上に小さく）：左にサイト名とページ名
            running = (
                '@page { @top-left { content: %s; font-family: "Noto Sans JP", sans-serif; font-size: 8pt; color: #666; } }\n'
                "@page :first { @top-left { content: none; } }\n"
            ) % css_string(SITE_NAME + "｜" + label)
            colophon = (
                '<p class="pdf-colophon"><b>ウェブ版</b>（出典・資料へのリンクはこちらから開けます）　%s<br>'
                "%s｜%s　PDF作成：%s</p>"
            ) % (page_url, SITE_NAME, label, made)
            # サイト内へのリンクは、公開しているアドレスに直す（そのままだと、PDFの中のリンクがこのPCの中の仮のアドレスを指す）
            html = re.sub(
                r'(<a\b[^>]*?\shref=")([^"#][^"]*)"',
                lambda m: m.group(1) + urllib.parse.urljoin(page_url, m.group(2)) + '"',
                html,
            )
            # 相対パス（CSS・画像）が元のページと同じ場所を指すようにする
            html = html.replace("<head>", '<head><base href="%s">' % (origin + path), 1)
            html = html.replace("</head>", "<style>\n" + running + css + "\n</style></head>", 1)
            # 要望のページ：紙ではホバーが開けないので、「足りないところ」の1番と2番の下に中身を置く
            if name == "top":
                for cite_id in ("cite-shishin2", "cite-houkoku"):
                    cite = re.search(r'id="%s"><span class="cite-head">(.*?)</span>(.*?)</span>' % cite_id, html, re.S)
                    end = html.find("</li>", cite.end()) if cite else -1
                    if end == -1:
                        sys.exit("ホバーの中身の差し込み先が見つかりません: " + cite_id)
                    box = '<div class="pdf-cite"><b>%s</b><br>%s</div>' % cite.groups()
                    html = html[:end] + box + html[end:]
                # 1ページ目にも、冒頭の文が引く指針本文を置く（理由の2段落の下）
                cite = re.search(r'id="cite-shishin"><span class="cite-head">(.*?)</span>(.*?)</span>', html, re.S)
                notes = list(re.finditer(r'<p class="hero-note">.*?</p>', html, re.S))
                if not cite or not notes:
                    sys.exit("指針本文の差し込み先が見つかりません: " + src)
                box = '<div class="pdf-cite"><b>%s</b><br>%s</div>' % cite.groups()
                html = html[: notes[-1].end()] + box + html[notes[-1].end() :]
                # 2ページ目の「定めてほしいこと（案）」の上に、目次を置く。ページ番号は、一度PDFにしてから調べて入れる（下の toc_pages）
                heads = re.findall(r'<h2 class="bar-title" id="(t\d+)">(.*?)</h2>', html, re.S)
                at = html.find('<h2 class="bar-title" id="t4">')
                if not heads or at == -1:
                    sys.exit("目次の差し込み先が見つかりません: " + src)
                toc = '<nav class="pdf-toc"><p>目次</p><ol>%s</ol></nav>' % "".join(
                    '<li><span>%s</span><span class="pdf-toc-page" data-id="%s"></span></li>' % (t, i) for i, t in heads
                )
                html = html[:at] + toc + html[at:]
            # ENEOSのページ：「何が起きていましたか？」の上に目次を置き、2ページ目から始める（1ページ目は表紙）
            if name == "eneos":
                at = html.find('<h2 class="bar-title" id="q1">')
                heads = re.findall(r'<h2 class="bar-title" id="(q\d+)">(.*?)</h2>', html, re.S)
                if at == -1 or not heads:
                    sys.exit("目次の差し込み先が見つかりません: " + src)
                toc = '<nav class="pdf-toc"><p>目次</p><ol>%s</ol></nav>' % "".join(
                    '<li><span>%s</span><span class="pdf-toc-page" data-id="%s"></span></li>' % (t, i) for i, t in heads
                )
                html = html[:at] + toc + html[at:]            # 紙ではホバーの中身が消えるので、その前後の空白を取る（「。」だけが次の行に落ちるのを防ぐ）
            html = re.sub(r'\s+(<span class="cite-pop")', r"\1", html)
            html = re.sub(r"(</span></span>)\s+。", r"\1。", html)
            # 本文の最後（.center-container を閉じる直前）に案内を入れる
            idx = html.rfind("</article>")
            if idx == -1:
                sys.exit("本文の終わりが見つかりません: " + src)
            html = html[:idx] + colophon + html[idx:]
            # PDFの題名（ファイルを開いたときのタブ名など）
            title = SITE_NAME if not path else SITE_NAME + "｜" + label.replace("　", " ")
            html = re.sub(r"<title>.*?</title>", "<title>%s</title>" % title, html, count=1, flags=re.S)
            tmp_html = os.path.join(tmp_dir, name + ".html")
            out = os.path.join(OUT, pdf_name)

            def render(doc):
                with open(tmp_html, "w", encoding="utf-8") as f:
                    f.write(doc)
                subprocess.run(
                    [
                        browser,
                        "--headless=new",
                        "--disable-gpu",
                        "--no-pdf-header-footer",
                        "--virtual-time-budget=10000",  # ウェブフォントの読み込みを待つ
                        "--user-data-dir=" + profile,
                        "--print-to-pdf=" + out,
                        origin + "_pdf/" + name + ".html",
                    ],
                    check=True,
                    stdout=subprocess.DEVNULL,
                    stderr=subprocess.DEVNULL,
                )

            render(html)
            # 目次があるページは、できたPDFから見出しのページ番号を調べて入れ、もう一度刷る
            if 'class="pdf-toc"' in html:
                pages = toc_pages(out, heads)
                if pages:
                    html = re.sub(
                        r'(<span class="pdf-toc-page" data-id="([a-z]\d+)">)',
                        lambda m: m.group(1) + ("%d頁" % pages[m.group(2)] if m.group(2) in pages else ""),
                        html,
                    )
                    render(html)
                else:
                    print("（pypdf がないので、目次のページ番号は入れていません。pip install pypdf で入ります）")
            print("%s  (%d KB)" % (out, os.path.getsize(out) // 1024))
    finally:
        server.shutdown()
        for f in os.listdir(tmp_dir):
            os.remove(os.path.join(tmp_dir, f))
        os.rmdir(tmp_dir)
        # Chrome が終了直後までファイルを握っていることがあるので、片づけの失敗は無視する
        shutil.rmtree(profile, ignore_errors=True)


if __name__ == "__main__":
    main()
