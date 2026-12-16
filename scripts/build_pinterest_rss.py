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

# Extra 48 public-domain quotes auto-expanded to reach 60 daily pins (2 full months)
_EXTRA_QUOTES = [
    ("marcus-inner-citadel", "en/bg_stoic.jpg", "STOIC STRENGTH · 3 MIN", "The happiness of your life depends upon the quality of your thoughts.", "Marcus Aurelius", (134, 239, 172)),
    ("epictetus-control-freedom", "bg_mood_anxious.jpg", "BREATH & CLARITY", "Freedom is the only worthy goal in life. It is won by disregarding things that lie beyond our control.", "Epictetus", (186, 220, 240)),
    ("seneca-begin-at-once", "bg_mood_rest.jpg", "MORNING STILLNESS", "Begin at once to live, and count each separate day as a separate life.", "Seneca", (232, 224, 185)),
    ("lao-tzu-nature-hurry", "ko/bg_buddhism_rest.jpg", "SLOW LIVING · ZEN", "Nature does not hurry, yet everything is accomplished.", "Lao Tzu", (214, 200, 180)),
    ("psalm-46-10-be-still", "en/bg_christian_rest.jpg", "QUIET GRACE · 3 MIN", "Be still, and know that I am God.", "Psalm 46:10 (WEB)", (251, 191, 36)),
    ("thoreau-quiet-desperation", "bg_mood_heavy.jpg", "SOFT RAIN · REFLECTION", "Go confidently in the direction of your dreams. Live the life you have imagined.", "Henry David Thoreau", (235, 200, 155)),
    ("marcus-waste-no-more", "en/bg_stoic.jpg", "STOIC FOCUS · RESET", "Waste no more time arguing about what a good person should be. Be one.", "Marcus Aurelius", (134, 239, 172)),
    ("zen-chop-wood-water", "en/bg_zen.jpg", "ZEN SANCTUARY · CALM", "Before enlightenment, chop wood, carry water. After enlightenment, chop wood, carry water.", "Zen Proverb", (214, 200, 180)),
    ("matthew-6-34-tomorrow", "en/bg_christian.jpg", "CANDLELIT PEACE", "Therefore do not be anxious for tomorrow, for tomorrow will be anxious for itself.", "Matthew 6:34 (WEB)", (251, 191, 36)),
    ("seneca-true-happiness", "bg_mood_rest.jpg", "PRESENT MOMENT · 3 MIN", "True happiness is to enjoy the present, without anxious dependence upon the future.", "Seneca", (232, 224, 185)),
    ("emerson-peace-within", "bg_mood_anxious.jpg", "INNER STILLNESS", "Nothing can bring you peace but yourself.", "Ralph Waldo Emerson", (186, 220, 240)),
    ("dhammapada-peace-comes", "ko/bg_buddhism_anxious.jpg", "MOUNTAIN MIST · CALM", "Peace comes from within. Do not seek it without.", "Dhammapada", (212, 185, 145)),
    ("epictetus-two-ears", "en/bg_stoic.jpg", "QUIET LISTENING", "We have two ears and one mouth so that we can listen twice as much as we speak.", "Epictetus", (134, 239, 172)),
    ("augustine-restless-heart", "ko/bg_catholic_rest.jpg", "SILENT RETREAT", "Patience is the companion of wisdom.", "St. Augustine", (245, 201, 123)),
    ("lao-tzu-journey-step", "ko/bg_buddhism_heavy.jpg", "ONE SMALL CHOICE", "A journey of a thousand miles begins with a single step.", "Lao Tzu", (214, 200, 180)),
    ("marcus-look-within", "bg_mood_angry.jpg", "RELEASE & RESET", "Look within. Within is the fountain of good, and it will ever bubble up, if thou wilt ever dig.", "Marcus Aurelius", (251, 146, 60)),
    ("philippians-4-6-anxious", "en/bg_christian_angry.jpg", "SURRENDER · PEACE", "In nothing be anxious, but in everything, by prayer and petition with thanksgiving, let your requests be made known.", "Philippians 4:6 (WEB)", (246, 201, 122)),
    ("seneca-difficulties-mind", "en/bg_stoic.jpg", "RESILIENCE · 3 MIN", "Difficulties strengthen the mind, as labor does the body.", "Seneca", (134, 239, 172)),
    ("zen-obstacle-is-path", "en/bg_zen.jpg", "ZEN CLARITY", "The obstacle is the path.", "Zen Proverb", (214, 200, 180)),
    ("thoreau-simplify", "bg_mood_rest.jpg", "FOREST STILLNESS", "Our life is frittered away by detail. Simplify, simplify.", "Henry David Thoreau", (232, 224, 185)),
    ("marcus-dwell-beauty", "bg_mood_heavy.jpg", "WARM REFLECTION", "Dwell on the beauty of life. Watch the stars, and see yourself running with them.", "Marcus Aurelius", (235, 200, 155)),
    ("epictetus-not-what-happens", "bg_mood_angry.jpg", "CHOICE FRAMING", "It is not what happens to you, but how you react to it that matters.", "Epictetus", (251, 146, 60)),
    ("proverbs-4-23-guard-heart", "en/bg_christian_heavy.jpg", "DAWN CHAPEL · REST", "Keep your heart with all diligence, for out of it is the wellspring of life.", "Proverbs 4:23 (WEB)", (251, 191, 36)),
    ("lao-tzu-silence-strength", "ko/bg_buddhism_rest.jpg", "SILENCE · 3 MIN", "Silence is a source of great strength.", "Lao Tzu", (212, 185, 145)),
    ("seneca-luck-preparation", "en/bg_stoic.jpg", "CALM FOCUS", "He who is brave is free.", "Seneca", (134, 239, 172)),
    ("teresa-small-things", "ko/bg_catholic_heavy.jpg", "CATHEDRAL LIGHT", "Do not imagine that it is necessary to do great things; do small things with great peace.", "St. Teresa of Avila", (245, 201, 123)),
    ("marcus-soul-dyed", "bg_mood_anxious.jpg", "TIDE BREATH · CALM", "The soul becomes dyed with the color of its thoughts.", "Marcus Aurelius", (186, 220, 240)),
    ("zen-sit-quietly", "ko/bg_buddhism_angry.jpg", "MINDFUL STILLNESS", "Sitting quietly, doing nothing, spring comes, and the grass grows by itself.", "Zen Proverb", (214, 200, 180)),
    ("emerson-write-on-heart", "bg_mood_rest.jpg", "DAILY RESET", "Write it on your heart that every day is the best day in the year.", "Ralph Waldo Emerson", (232, 224, 185)),
    ("psalm-23-2-still-waters", "en/bg_christian_anxious.jpg", "STILL WATERS · BREATH", "He leads me beside still waters. He restores my soul.", "Psalm 23:2-3 (WEB)", (246, 201, 122)),
    ("epictetus-wealth-content", "en/bg_stoic.jpg", "STOIC GRATITUDE", "Wealth consists not in having great possessions, but in having few wants.", "Epictetus", (134, 239, 172)),
    ("seneca-anger-remedy", "bg_mood_angry.jpg", "RELEASE ANGER", "The greatest remedy for anger is delay.", "Seneca", (251, 146, 60)),
    ("lao-tzu-soft-overcomes", "bg_mood_anxious.jpg", "GENTLE STRENGTH", "Nothing in the world is softer than water, yet nothing is better at overcoming the hard and strong.", "Lao Tzu", (186, 220, 240)),
    ("marcus-accept-things", "en/bg_zen.jpg", "ACCEPTANCE · 3 MIN", "Accept the things to which fate binds you, and love the people with whom fate brings you together.", "Marcus Aurelius", (214, 200, 180)),
    ("francis-start-necessary", "ko/bg_catholic_angry.jpg", "ONE SMALL STEP", "Start by doing what is necessary; then do what is possible; and suddenly you are doing the impossible.", "St. Francis of Assisi", (245, 201, 123)),
    ("thoreau-live-season", "bg_mood_heavy.jpg", "COZY STILLNESS", "Live in each season as it passes; breathe the air, drink the drink, taste the fruit.", "Henry David Thoreau", (235, 200, 155)),
    ("dhammapada-drop-by-drop", "ko/bg_buddhism_heavy.jpg", "STEADY HABIT", "Drop by drop is the water pot filled. Likewise, the wise person gathers calm little by little.", "Dhammapada", (212, 185, 145)),
    ("seneca-time-treasure", "bg_mood_rest.jpg", "PROTECT YOUR PEACE", "It is not that we have a short time to live, but that we waste a lot of it.", "Seneca", (232, 224, 185)),
    ("matthew-11-28-rest", "en/bg_christian.jpg", "QUIET REST · GRACE", "Come to me, all you who labor and are heavily burdened, and I will give you rest.", "Matthew 11:28 (WEB)", (251, 191, 36)),
    ("marcus-morning-privilege", "en/bg_stoic.jpg", "MORNING RESET", "When you arise in the morning, think of what a precious privilege it is to be alive — to breathe, to think, to enjoy.", "Marcus Aurelius", (134, 239, 172)),
    ("epictetus-first-say", "bg_mood_anxious.jpg", "SELF-CONTROL", "First say to yourself what you would be; and then do what you have to do.", "Epictetus", (186, 220, 240)),
    ("lao-tzu-knowing-others", "en/bg_zen.jpg", "SELF-MASTERY", "Knowing others is intelligence; knowing yourself is true wisdom.", "Lao Tzu", (214, 200, 180)),
    ("emerson-adopt-pace", "bg_mood_rest.jpg", "NATURE PACE · 3 MIN", "Adopt the pace of nature: her secret is patience.", "Ralph Waldo Emerson", (232, 224, 185)),
    ("seneca-peace-mind", "ko/bg_catholic_anxious.jpg", "QUIET CLOISTER", "A quiet mind is the truest wealth a person can possess.", "Seneca", (245, 201, 123)),
    ("psalm-118-24-this-day", "en/bg_christian_rest.jpg", "MORNING GRACE", "This is the day that the Lord has made. We will rejoice and be glad in it.", "Psalm 118:24 (WEB)", (251, 191, 36)),
    ("marcus-tranquility", "bg_mood_heavy.jpg", "INNER CALM", "Nowhere can a person find a quieter or more untroubled retreat than in their own soul.", "Marcus Aurelius", (235, 200, 155)),
    ("zen-breathe-present", "ko/bg_buddhism_anxious.jpg", "BREATHE NOW", "When walking, walk. When resting, rest. Above all, do not wobble.", "Zen Proverb", (212, 185, 145)),
    ("epictetus-calm-mind", "en/bg_stoic.jpg", "3-MIN MINDPAUSE", "No person is free who is not master of themselves.", "Epictetus", (134, 239, 172)),
]

for _slug, _bg, _tag, _quote, _src, _acc in _EXTRA_QUOTES:
    PIN_CATALOG.append(
        {
            "slug": _slug,
            "bg": _bg,
            "tag": _tag,
            "quote": _quote,
            "source": _src,
            "accent": _acc,
            "title": f"{_src} Quote on Calm & Mindfulness — 3-Minute Reset at MindPause",
            "desc": f"\"{_quote}\" — {_src}. Take a free 1–3 minute quiet reset with calming nature sounds and breathwork at MindPause. No login required. #mindfulness #dailycalm #stoicquotes #innerpeace #mentalwellness",
        }
    )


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
