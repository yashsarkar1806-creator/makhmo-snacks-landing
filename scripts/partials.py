"""Shared header/footer snippets. Run: python3 scripts/partials.py  (rewrites the <!--HEADER--> / <!--FOOTER--> blocks in each page)."""
import re, pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent
LOGO = '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18" fill="#e2552f"/><circle cx="14" cy="17" r="5" fill="#fff7ea"/><circle cx="24" cy="14" r="4" fill="#fff7ea"/><circle cx="23" cy="25" r="6" fill="#fff7ea"/></svg>'
PAGES = [("index.html", "Shop"), ("stores.html", "Find in store"), ("launch.html", "Launch calendar"), ("brief.html", "GTM brief")]
def header(active):
    links = "".join(f'<a href="{p}" data-keep-params{" aria-current=\"page\"" if p == active else ""}>{t}</a>' for p, t in PAGES)
    return f'''<!--HEADER-->
<a class="skip-link" href="#main">Skip to content</a>
<div class="concept-bar">Portfolio concept: Makhmo is a <strong>fictional brand</strong> and all prices, stockists and numbers are synthetic. Built by Yash Sarkar · <a href="?debug=1">view with dataLayer inspector</a></div>
<header class="site"><div class="wrap nav">
<a class="logo" href="index.html" data-keep-params>{LOGO}<span>makhmo</span></a>
<nav class="nav-links" aria-label="Main">{links}</nav>
<div class="market-switch" role="group" aria-label="Market"><button type="button" data-market-btn="IN">₹ IN</button><button type="button" data-market-btn="AU">A$ AU</button></div>
</div></header>
<!--/HEADER-->'''
FOOTER = '''<!--FOOTER-->
<footer><div class="wrap">
<p><strong>makhmo</strong> · roasted makhana (fox nut) snacks — a <strong>fictional brand</strong> created as a marketing portfolio project by Yash Sarkar. Not a real company; nothing is for sale and no payments or personal data leave your browser.</p>
<p>All prices, costs, nutrition figures, stockists and launch dates are <strong>synthetic</strong> and for demonstration only. City coordinates are approximate public centroids. Code: MIT licence · <a href="https://github.com/yashsarkar1806-creator/makhmo-snacks-landing">source on GitHub</a></p>
</div></footer>
<!--/FOOTER-->'''
for page, _ in PAGES:
    f = ROOT / page
    if not f.exists():
        continue
    s = f.read_text()
    s = re.sub(r"<!--HEADER-->.*?<!--/HEADER-->", header(page), s, flags=re.S)
    s = re.sub(r"<!--FOOTER-->.*?<!--/FOOTER-->", FOOTER, s, flags=re.S)
    f.write_text(s)
    print("updated", page)
