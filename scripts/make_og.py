"""Generate assets/og-image.png (1200x630) for social sharing. Run: python3 scripts/make_og.py"""
from PIL import Image, ImageDraw, ImageFont
W, H = 1200, 630
img = Image.new("RGB", (W, H), "#fff7ea")
d = ImageDraw.Draw(img)
def font(size, bold=False):
    p = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
    try: return ImageFont.truetype(p, size)
    except OSError: return ImageFont.load_default()
pouches = [("#2f9e6b", "Pudina", "Chaat", 760, 150, -8), ("#e2552f", "Peri Peri", "Blaze", 880, 100, 0), ("#9a5b2b", "Jaggery", "Caramel", 1000, 160, 8)]
for color, l1, l2, x, y, rot in pouches:
    pouch = Image.new("RGBA", (200, 290), (0, 0, 0, 0))
    pd = ImageDraw.Draw(pouch)
    pd.rounded_rectangle([0, 0, 199, 289], 28, fill=color)
    pd.text((18, 18), "makhmo", font=font(26, True), fill="white")
    pd.text((18, 170), l1, font=font(30, True), fill="white")
    pd.text((18, 206), l2, font=font(30, True), fill="white")
    pouch = pouch.rotate(-rot, expand=True, resample=Image.BICUBIC)
    img.paste(pouch, (x - 60, y), pouch)
d.ellipse([60, 70, 128, 138], fill="#e2552f")
for cx, cy, r in [(84, 98, 10), (104, 90, 8), (102, 114, 12)]:
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill="#fff7ea")
d.text((146, 76), "makhmo", font=font(50, True), fill="#2a1a12")
d.text((60, 200), "Keep the crunch.", font=font(60, True), fill="#2a1a12")
d.text((60, 275), "Lose the fried.", font=font(60, True), fill="#e2552f")
d.text((60, 380), "Roasted makhana snacks · INR & AUD", font=font(30), fill="#6f5a4c")
d.text((60, 420), "Quiz · box builder · offers · store locator", font=font(30), fill="#6f5a4c")
d.text((60, 545), "Fictional brand  |  Portfolio project by Yash Sarkar", font=font(24), fill="#6f5a4c")
img.save("assets/og-image.png", optimize=True)
print("wrote assets/og-image.png")
