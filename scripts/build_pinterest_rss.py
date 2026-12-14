#!/usr/bin/env python3
"""
MindPause Pinterest Pin & RSS Auto-Generator
- Generates 1000x1500 (2:3 vertical) photorealistic quote pins from local space backgrounds
- Builds valid Pinterest RSS 2.0 feed at ./pinterest-rss.xml
- Designed to run both locally (seed batch) and via GitHub Actions (scheduled auto-publishing)
"""

import argparse
import datetime
import json
import os
import sys
import xml.sax.saxutils as sax
from PIL import Image, ImageDraw, ImageFont, ImageEnhance

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS_DIR = os.path.join(ROOT, "public", "assets")
PINS_DIR = os.path.join(ROOT, "public", "pinterest")
STATE_FILE = os.path.join(ROOT, "scripts", "pinterest_state.json")
RSS_FILE = os.path.join(ROOT, "pinterest-rss.xml")
SITE_URL = "https://mindpause.vercel.app"

# 100% public-domain / classic quotes paired with our photorealistic backgrounds & SEO keywords
PIN_CATALOG = [
    {
        "slug": "marcus-aurelius-mind-power",
        "bg": "en/bg_stoic.jpg",
        "tag": "STOIC CALM · 3-MIN RESET",
        "quote": "You have power over your mind — not outside events. Realize this, and you will find strength.",
        "source": "Marcus Aurelius",
        "accent": (134, 239, 172),
        "title": "You Have Power Over Your Mind — Marcus Aurelius Stoic Quote for Anxiety Relief",
        "desc": "Feeling overwhelmed by things outside your control? Take a free 3-minute quiet reset with forest sounds and guided breathing at MindPause. No login, no app install. #stoicquotes #mindfulness #anxietyrelief #dailycalm #mentalwellness",
    },
    {
        "slug": "epictetus-judgment-peace",
        "bg": "bg_mood_anxious.jpg",
        "tag": "QUIET BREATH · STILLNESS",
        "quote": "We are disturbed not by things, but by the views we take of them.",
        "source": "Epictetus",
        "accent": (186, 220, 240),
        "title": "Epictetus Quote on Inner Peace — Calm an Overthinking Mind in 3 Minutes",
        "desc": "Pause racing thoughts with a gentle 4-second inhale, 6-second exhale tide breath guide. Free interactive mindfulness space at MindPause. #epictetus #stoicism #overthinking #breathwork #innerpeace",
    },
    {
        "slug": "zen-steer-your-vessel",
        "bg": "en/bg_zen.jpg",
        "tag": "ZEN SANCTUARY · RESONANCE",
        "quote": "You cannot stop the waves, but you can learn to steer your vessel.",
        "source": "Zen Proverb",
        "accent": (214, 200, 180),
        "title": "You Cannot Stop the Waves — Zen Proverb & Singing Bowl Meditation",
        "desc": "Release tension with authentic singing bowl resonance and quiet stillness. A free 1–3 minute micro-wellness space for busy minds. #zenquotes #singingbowl #meditation #stressrelief #mindfulmoments",
    },
    {
        "slug": "lao-tzu-nothing-lacking",
        "bg": "bg_mood_rest.jpg",
        "tag": "MORNING STILLNESS · 3 MIN",
        "quote": "When you realize there is nothing lacking, the whole world belongs to you.",
        "source": "Lao Tzu",
        "accent": (232, 224, 185),
        "title": "Lao Tzu Quote for Daily Gratitude & 3-Minute Morning Forest Rest",
        "desc": "Step away from screens for three quiet minutes of morning forest birds and stillness. Free micro-pause web space at MindPause. #laotzu #taoism #morningcalm #slowliving #gratitude",
    },
    {
        "slug": "serenity-prayer-wisdom",
        "bg": "en/bg_christian.jpg",
        "tag": "CANDLELIT CHAPEL · GRACE",
        "quote": "Grant me the serenity to accept the things I cannot change, courage to change the things I can, and wisdom to know the difference.",
        "source": "Reinhold Niebuhr",
        "accent": (251, 191, 36),
        "title": "The Serenity Prayer — Quiet Candlelight & Soft Piano Reflection",
        "desc": "Rest in a peaceful candlelit space with gentle piano and surrender what weighs on your heart. Free 3-minute quiet pause at MindPause. #serenityprayer #peacefulmind #christianmindfulness #quiettime #grace",
    },
    {
        "slug": "let-go-embers-release",
        "bg": "bg_mood_angry.jpg",
        "tag": "RELEASE · LET IT GO",
        "quote": "Let go, or be dragged.",
        "source": "Zen Proverb",
        "accent": (251, 146, 60),
        "title": "Let Go or Be Dragged — Release Frustration Into Warm Embers",
        "desc": "Write down what frustrates you and watch it dissolve into embers (nothing is ever saved). Reset your mind in 60 seconds at MindPause. #lettinggo #zenwisdom #stressmanagement #emotionalreset #mindfulness",
    },
    {
        "slug": "john-14-27-peace-leave",
        "bg": "en/bg_christian_anxious.jpg",
        "tag": "QUIET GRACE · BREATH",
        "quote": "Peace I leave with you. My peace I give to you. Do not let your heart be troubled, neither let it be fearful.",
        "source": "John 14:27 (WEB)",
        "accent": (246, 201, 122),
        "title": "John 14:27 Peace Quote — 3-Minute Breath Meditation for Anxious Hearts",
        "desc": "Take a quiet pause with warm dawn light and slow breathing. A calm, ad-free 3-minute sanctuary at MindPause. #bibleverse #peace #john1427 #faithandpeace #calm",
    },
    {
        "slug": "rainy-day-warm-comfort",
        "bg": "bg_mood_heavy.jpg",
        "tag": "SOFT RAIN · WARM REST",
        "quote": "Rest is not idleness. Sometimes the bravest thing you can do is pause and breathe.",
        "source": "MindPause Reflection",
        "accent": (235, 200, 155),
        "title": "Cozy Rainy Day Reminder — Take a 3-Minute Warm Rest When Drained",
        "desc": "Feeling heavy or emotionally drained? Sit beside soft rain and warm tea sounds for three quiet minutes at MindPause. #selfcare #rainysounds #mentalrest #burnoutrecovery #cozyvibes",
    },
    {
        "slug": "dhammapada-mind-master",
        "bg": "ko/bg_buddhism_rest.jpg",
        "tag": "MOUNTAIN STILLNESS · ZEN",
        "quote": "All that we are is the result of what we have thought. The mind is everything.",
        "source": "Dhammapada",
        "accent": (212, 185, 145),
        "title": "Dhammapada Mindfulness Quote — Mountain Mist & Stillness Timer",
        "desc": "Clear mental noise with gentle temple stillness and a 3-minute quiet timer. Instant browser wellness space at MindPause. #dhammapada #mindful #meditationquotes #stillness #calm",
    },
    {
        "slug": "cathedral-silence-retreat",
        "bg": "ko/bg_catholic_rest.jpg",
        "tag": "SILENT RETREAT · 3 MIN",
        "quote": "Let nothing disturb you, let nothing frighten you. Patience obtains all things.",
        "source": "Teresa of Avila",
        "accent": (245, 201, 123),
        "title": "Let Nothing Disturb You — St. Teresa of Avila Quote & Silent Retreat",
        "desc": "Step into three minutes of quiet cathedral stillness and soft organ resonance. Free micro-retreat at MindPause. #teresaofavila #silentretreat #peace #contemplation #mindfulrest",
    },
    {
        "slug": "seneca-suffer-imagination",
        "bg": "en/bg_christian_rest.jpg",
        "tag": "STOIC CLARITY · BREATH",
        "quote": "We suffer more often in imagination than in reality.",
        "source": "Seneca",
        "accent": (246, 201, 122),
        "title": "Seneca Quote on Anxiety — Ground Yourself in the Present Moment",
        "desc": "Step out of anxious loops and choose one small action within your control. Free 3-minute mental reset at MindPause. #seneca #stoicphilosophy #anxietysupport #mindset #dailycalm",
    },
    {
        "slug": "francis-instrument-of-peace",
        "bg": "ko/bg_catholic_anxious.jpg",
        "tag": "QUIET CLOISTER · PEACE",
        "quote": "Where there is hatred, let me sow love; where there is doubt, faith; where there is darkness, light.",
        "source": "St. Francis of Assisi",
        "accent": (245, 201, 123),
        "title": "St. Francis Peace Quote — Quiet Cloister Meditation & Stillness",
        "desc": "Find calm rhythm and quiet grounding in three minutes. No sign-up required at MindPause. #stfrancis #peacequotes #meditation #dailyreflection #calm",
    },
]


def load_font(size: int, serif: bool = True, bold: bool = False):
    candidates = []
    if serif:
        if bold:
            candidates += [
                r"C:\Windows\Fonts\georgiab.ttf",
                r"C:\Windows\Fonts\timesbd.ttf",
                "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf",
                "/usr/share/fonts/truetype/liberation/LiberationSerif-Bold.ttf",
            ]
        else:
            candidates += [
                r"C:\Windows\Fonts\georgia.ttf",
                r"C:\Windows\Fonts\times.ttf",
                "/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf",
                "/usr/share/fonts/truetype/liberation/LiberationSerif-Regular.ttf",
            ]
    else:
        if bold:
            candidates += [
                r"C:\Windows\Fonts\segoeuib.ttf",
                r"C:\Windows\Fonts\arialbd.ttf",
                "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
                "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
            ]
        else:
            candidates += [
                r"C:\Windows\Fonts\segoeui.ttf",
                r"C:\Windows\Fonts\arial.ttf",
                "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
                "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
            ]
    for path in candidates:
        if os.path.isfile(path):
            try:
                return ImageFont.truetype(path, size)
            except Exception:
                pass
    return ImageFont.load_default()


def wrap_words(draw: ImageDraw.ImageDraw, text: str, font, max_w: int):
    words = text.split()
    lines = []
    cur = ""
    for w in words:
        test = f"{cur} {w}".strip()
        bbox = draw.textbbox((0, 0), test, font=font)
        if (bbox[2] - bbox[0]) > max_w and cur:
            lines.append(cur)
            cur = w
        else:
            cur = test
    if cur:
        lines.append(cur)
    return lines


def center_crop_resize(img: Image.Image, target_w: int, target_h: int) -> Image.Image:
    src_w, src_h = img.size
    target_ratio = target_w / target_h
    src_ratio = src_w / src_h
    if src_ratio > target_ratio:
        new_w = int(src_h * target_ratio)
        left = (src_w - new_w) // 2
        img = img.crop((left, 0, left + new_w, src_h))
    else:
        new_h = int(src_w / target_ratio)
        top = (src_h - new_h) // 2
        img = img.crop((0, top, src_w, top + new_h))
    return img.resize((target_w, target_h), Image.Resampling.LANCZOS)


def render_pin_image(item: dict, out_path: str):
    W, H = 1000, 1500
    bg_path = os.path.join(ASSETS_DIR, os.path.normpath(item["bg"]))
    base = Image.open(bg_path).convert("RGB")
    base = center_crop_resize(base, W, H)
    # Slightly darken photo so typography always pops cleanly
    base = ImageEnhance.Brightness(base).enhance(0.68).convert("RGBA")

    # Atmospheric vertical vignette overlay
    overlay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    odraw = ImageDraw.Draw(overlay)
    for y in range(H):
        t = y / H
        # Darker at top, center-readable, darker at bottom for CTA
        alpha = int(135 + 60 * abs(t - 0.48) * 1.8)
        alpha = min(215, max(105, alpha))
        odraw.line([(0, y), (W, y)], fill=(8, 12, 16, alpha))
    img = Image.alpha_composite(base, overlay)

    draw = ImageDraw.Draw(img, "RGBA")
    accent = tuple(item["accent"])

    # Delicate editorial frame border
    pad = 58
    draw.rectangle(
        [pad, pad, W - pad, H - pad],
        outline=(accent[0], accent[1], accent[2], 115),
        width=2,
    )

    # Top pill tag (alpha-composited dark glass pill so accent text stays crisp)
    tag_font = load_font(25, serif=False, bold=True)
    tag_text = item["tag"]
    tb = draw.textbbox((0, 0), tag_text, font=tag_font)
    tw, th = tb[2] - tb[0], tb[3] - tb[1]
    pill_w, pill_h = tw + 60, th + 30
    px, py = (W - pill_w) // 2, 162
    pill_layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    pdraw = ImageDraw.Draw(pill_layer)
    pdraw.rounded_rectangle(
        [px, py, px + pill_w, py + pill_h],
        radius=pill_h // 2,
        fill=(10, 16, 18, 175),
        outline=(accent[0], accent[1], accent[2], 195),
        width=2,
    )
    img = Image.alpha_composite(img, pill_layer)
    draw = ImageDraw.Draw(img, "RGBA")
    draw.text((W // 2, py + pill_h // 2), tag_text, font=tag_font, fill=(accent[0], accent[1], accent[2], 250), anchor="mm")

    # Quote typography (centered vertically in middle area)
    quote_size = 54 if len(item["quote"]) < 95 else 46
    quote_font = load_font(quote_size, serif=True, bold=True)
    lines = wrap_words(draw, f"“{item['quote']}”", quote_font, W - 200)
    line_h = int(quote_size * 1.48)
    block_h = len(lines) * line_h
    start_y = int(H * 0.47 - block_h / 2)

    for idx, line in enumerate(lines):
        ly = start_y + idx * line_h
        # Soft text shadow for legibility
        draw.text((W // 2 + 2, ly + 3), line, font=quote_font, fill=(0, 0, 0, 140), anchor="mm")
        draw.text((W // 2, ly), line, font=quote_font, fill=(247, 245, 240, 250), anchor="mm")

    # Accent divider + source
    div_y = start_y + block_h + 32
    draw.line([(W // 2 - 58, div_y), (W // 2 + 58, div_y)], fill=(accent[0], accent[1], accent[2], 190), width=3)

    src_font = load_font(30, serif=False, bold=False)
    draw.text((W // 2, div_y + 48), f"—  {item['source']}", font=src_font, fill=(235, 235, 232, 220), anchor="mm")

    # Bottom subtle CTA + brand
    cta_font = load_font(27, serif=False, bold=False)
    brand_font = load_font(34, serif=True, bold=True)
    draw.text((W // 2, H - 235), "Take a free 3-minute quiet reset", font=cta_font, fill=(235, 235, 232, 200), anchor="mm")
    draw.text((W // 2, H - 178), "MindPause  ·  mindpause.vercel.app", font=brand_font, fill=(accent[0], accent[1], accent[2], 245), anchor="mm")

    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    img.convert("RGB").save(out_path, "JPEG", quality=88, optimize=True, progressive=True)


def load_state():
    if os.path.isfile(STATE_FILE):
        with open(STATE_FILE, "r", encoding="utf-8") as f:
            return json.load(f)
    return {"published": []}


def save_state(state: dict):
    os.makedirs(os.path.dirname(STATE_FILE), exist_ok=True)
    with open(STATE_FILE, "w", encoding="utf-8") as f:
        json.dump(state, f, indent=2, ensure_ascii=False)


def build_rss(published_items: list):
    now_rfc = datetime.datetime.now(datetime.timezone.utc).strftime("%a, %d %b %Y %H:%M:%S +0000")
    lines = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/" xmlns:atom="http://www.w3.org/2005/Atom">',
        "  <channel>",
        "    <title>MindPause — Daily Calm &amp; Mindful Quotes</title>",
        f"    <link>{SITE_URL}</link>",
        f'    <atom:link href="{SITE_URL}/pinterest-rss.xml" rel="self" type="application/rss+xml" />',
        "    <description>1–3 minute quiet micro-wellness resets, stoic wisdom, and calm stillness at MindPause.</description>",
        "    <language>en-us</language>",
        f"    <lastBuildDate>{now_rfc}</lastBuildDate>",
    ]

    for entry in reversed(published_items):
        img_url = f"{SITE_URL}/public/pinterest/{entry['filename']}"
        pin_link = f"{SITE_URL}/?utm_source=pinterest&amp;utm_medium=rss&amp;utm_campaign={sax.escape(entry['slug'])}"
        img_path = os.path.join(PINS_DIR, entry["filename"])
        size_bytes = os.path.getsize(img_path) if os.path.isfile(img_path) else 120000

        lines += [
            "    <item>",
            f"      <title>{sax.escape(entry['title'])}</title>",
            f"      <link>{pin_link}</link>",
            f'      <guid isPermaLink="false">mindpause-pin-{sax.escape(entry["slug"])}</guid>',
            f"      <pubDate>{entry['pubDate']}</pubDate>",
            f"      <description>{sax.escape(entry['desc'])}</description>",
            f'      <enclosure url="{img_url}" length="{size_bytes}" type="image/jpeg" />',
            f'      <media:content url="{img_url}" medium="image" type="image/jpeg" width="1000" height="1500" />',
            "    </item>",
        ]

    lines += ["  </channel>", "</rss>", ""]
    with open(RSS_FILE, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--count", type=int, default=1, help="Number of new pins to generate")
    args = parser.parse_args()

    state = load_state()
    published_slugs = {p["slug"] for p in state["published"]}
    added = 0

    for item in PIN_CATALOG:
        if added >= args.count:
            break
        if item["slug"] in published_slugs:
            continue
        filename = f"pin_{item['slug']}.jpg"
        out_path = os.path.join(PINS_DIR, filename)
        render_pin_image(item, out_path)
        pub_dt = (
            datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(hours=(args.count - 1 - added) * 4)
        ).strftime("%a, %d %b %Y %H:%M:%S +0000")
        state["published"].append(
            {
                "slug": item["slug"],
                "filename": filename,
                "title": item["title"],
                "desc": item["desc"],
                "pubDate": pub_dt,
            }
        )
        published_slugs.add(item["slug"])
        added += 1
        print(f"Generated pin: public/pinterest/{filename}")

    save_state(state)
    build_rss(state["published"])
    print(f"RSS updated ({len(state['published'])} pins total) -> pinterest-rss.xml")


if __name__ == "__main__":
    main()
