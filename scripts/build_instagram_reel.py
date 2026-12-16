#!/usr/bin/env python3
"""
MindPause Korean Healing Instagram Reel Auto-Publisher (10x/month via Upload-Post)
- Builds a 1080x1920 12-second soothing Reel with:
  * Local photorealistic space background + gentle Ken Burns zoom-in (ffmpeg)
  * Refined Korean serif/sans mindfulness copy (non-medical daily pause framing)
  * Authentic ambient MP3 audio from public/assets/audio/ with smooth fade-in/out
- Publishes directly to Instagram Reels via Upload-Post API
- Saves only scripts/ig_reel_state.json (keeps repo & Vercel deployment lightweight)
"""

import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path
from PIL import Image, ImageDraw, ImageEnhance, ImageFont

ROOT = Path(__file__).resolve().parent.parent
ASSETS_DIR = ROOT / "public" / "assets"
STATE_FILE = ROOT / "scripts" / "ig_reel_state.json"

# 30 Korean daily pause & mindfulness Reel scripts (zero medical/therapy claims)
REEL_CATALOG = [
    {
        "slug": "ko-01-forest-3min",
        "bg": "ko/bg_nature.jpg",
        "audio": "audio/forest_morning.mp3",
        "tag": "고요한 자연 · 3분 마음 비우기",
        "headline": "오늘 하루,\n너무 애쓰지 않아도 괜찮아요.",
        "sub": "잠시 멈추고 새벽 숲의 소리에\n딱 3분만 기대어 쉬어가세요.",
        "accent": (134, 239, 172),
        "caption": "오늘 하루도 쉼 없이 달려오셨다면, 잠시 화면을 멈추고 3분만 숨을 고르세요.\n\n설치도, 로그인도 없는 무료 일상 휴식 공간 '마음쉼표(MindPause)'에서 새벽 숲·산사·기도실·성당의 고요한 사운드로 마음을 비워보세요.\n\n👉 프로필 링크에서 1초 만에 바로 열기 (mindpause.vercel.app)\n\n#마음쉼표 #마음비우기 #직장인힐링 #퇴근길휴식 #명상음악 #숲소리 #마음챙김 #일상쉼표 #스트레스해소 #셀프케어",
    },
    {
        "slug": "ko-02-rain-comfort",
        "bg": "bg_mood_heavy.jpg",
        "audio": "audio/gentle_rain.mp3",
        "tag": "우울 · 지친 마음을 위한 온기",
        "headline": "아무것도 해결하지 않아도\n괜찮은 3분이 있습니다.",
        "sub": "비 내리는 창가와 따뜻한 찻잔 소리 속에서\n지친 마음을 잠시 내려놓으세요.",
        "accent": (235, 200, 155),
        "caption": "이유 없이 마음이 무겁고 지치는 날엔, 억지로 기운 내려 하지 않아도 괜찮아요.\n\n비 내리는 창가 소리에 기대어 딱 3분만 쉬어가세요. 기록은 어디에도 남지 않습니다.\n\n👉 프로필 링크에서 무료로 열기 (mindpause.vercel.app)\n\n#마음쉼표 #빗소리ASMR #마음휴식 #지친하루 #위로글귀 #퇴근후힐링 #마음챙김 #감정정리 #힐링웹앱",
    },
    {
        "slug": "ko-03-lake-breath",
        "bg": "bg_mood_anxious.jpg",
        "audio": "audio/relaxing_stream.mp3",
        "tag": "불안 · 복잡한 생각 비우기",
        "headline": "4초 천천히 들이마시고,\n6초 길게 내쉬어 보세요.",
        "sub": "호흡이 천천히 길어지는 순간,\n복잡하던 머릿속도 서서히 잔잔해집니다.",
        "accent": (186, 220, 240),
        "caption": "머릿속에 걱정이 꼬리를 물고 이어질 때, 생각으로 생각을 이기려 하면 더 지칩니다.\n\n4초 들이마시고 6초 내쉬는 파도 호흡 가이드로 지금 이 순간으로 돌아오세요.\n\n👉 프로필 링크에서 바로 호흡하기 (mindpause.vercel.app)\n\n#마음쉼표 #호흡명상 #불안완화 #생각정리 #계곡물소리 #마음안정 #수면전루틴 #일상힐링",
    },
    {
        "slug": "ko-04-embers-letgo",
        "bg": "bg_mood_angry.jpg",
        "audio": "audio/fire_ambience.mp3",
        "tag": "화남 · 답답한 감정 비우기",
        "headline": "내가 바꿀 수 없는 일은\n불꽃 속으로 흘려보내세요.",
        "sub": "답답한 마음을 적고 태워 보내면\n어디에도 남지 않고 바람에 흩어집니다.",
        "accent": (251, 146, 60),
        "caption": "내 힘으로 바꿀 수 없는 일 때문에 오늘 하루를 다 태워버리지 마세요.\n\n마음 소각장에 답답한 감정을 적고 불꽃으로 비워내세요. (어디에도 저장되지 않습니다)\n\n👉 프로필 링크에서 마음 비우기 (mindpause.vercel.app)\n\n#마음쉼표 #마음소각장 #감정비우기 #스트레스해소 #모닥불ASMR #직장인스트레스 #불멍 #마음정리",
    },
    {
        "slug": "ko-05-temple-tea",
        "bg": "ko/bg_buddhism_heavy.jpg",
        "audio": "audio/gentle_rain.mp3",
        "tag": "깊은 산사 · 고요한 차담",
        "headline": "바람은 붙잡을 수 없지만,\n돛의 방향은 내가 돌릴 수 있어요.",
        "sub": "처마 끝 빗소리와 따뜻한 차 한 잔의 여백,\n지금 내 마음의 속도를 늦춰보세요.",
        "accent": (214, 188, 148),
        "caption": "바깥의 바람은 내가 통제할 수 없지만, 지금 이 순간 내 마음의 방향은 내가 선택할 수 있습니다.\n\n깊은 산사의 고요한 차담 공간에서 3분간 마음을 쉬어가세요.\n\n👉 프로필 링크에서 무료 체험 (mindpause.vercel.app)\n\n#마음쉼표 #산사힐링 #템플스테이감성 #차담 #빗소리 #방하착 #마음의여유 #명상",
    },
    {
        "slug": "ko-06-chapel-piano",
        "bg": "ko/bg_christian_heavy.jpg",
        "audio": "audio/minimal_piano.mp3",
        "tag": "새벽 기도실 · 평안의 묵상",
        "headline": "내일 일은 내일이 염려할 것이요,\n오늘의 짐은 잠시 내려놓으세요.",
        "sub": "따뜻한 촛불과 잔잔한 피아노 선율 속에서\n고요한 평안을 느껴보세요.",
        "accent": (251, 191, 36),
        "caption": "아직 오지 않은 내일의 걱정까지 오늘 미리 짊어지고 계시진 않나요?\n\n따뜻한 새벽 촛불과 잔잔한 피아노 선율 속에서 3분간 마음을 내려놓으세요.\n\n👉 프로필 링크에서 고요한 공간 열기 (mindpause.vercel.app)\n\n#마음쉼표 #새벽기도실 #피아노명상 #평안 #마음위로 #고요한시간 #저녁루틴 #힐링음악",
    },
    {
        "slug": "ko-07-cathedral-cloister",
        "bg": "ko/bg_catholic_anxious.jpg",
        "audio": "audio/cathedral_strings.mp3",
        "tag": "오래된 성당 · 침묵의 시간",
        "headline": "아무것도 너를 슬프게 하지 말며,\n아무것도 너를 혼란케 하지 말지니.",
        "sub": "오래된 석조 회랑의 깊은 침묵 속에서\n흔들리는 마음을 차분히 가라앉히세요.",
        "accent": (245, 201, 123),
        "caption": "세상의 소음이 너무 크게 들리는 날엔, 잠시 침묵의 회랑으로 걸어 들어가 보세요.\n\n설치·로그인 없이 이어폰만 꽂고 3분간 머무는 무료 휴식 공간 '마음쉼표'.\n\n👉 프로필 링크에서 바로 시작 (mindpause.vercel.app)\n\n#마음쉼표 #침묵피정 #성당감성 #마음안정 #위로명언 #퇴근길명상 #셀프힐링",
    },
    {
        "slug": "ko-08-morning-sunbeams",
        "bg": "bg_mood_rest.jpg",
        "audio": "audio/zen_river.mp3",
        "tag": "새벽 숲 · 3분 머물기",
        "headline": "자극과 반응 사이에는\n작은 공간이 있습니다.",
        "sub": "그 3분의 여백 안에\n나의 선택과 자유가 놓여 있습니다.",
        "accent": (232, 224, 185),
        "caption": "감정에 곧바로 휘둘리기 전, 딱 3분만 멈추어 서는 연습.\n\n그 짧은 여백이 오늘 하루의 방향을 바꿉니다. 지금 프로필 링크에서 무료로 경험해 보세요.\n\n👉 프로필 링크 (mindpause.vercel.app)\n\n#마음쉼표 #빅터프랭클 #선택의프레임 #감정관리 #새벽숲 #물소리ASMR #마음습관",
    },
    {
        "slug": "ko-09-temple-mist",
        "bg": "ko/bg_buddhism_rest.jpg",
        "audio": "audio/singing_bowl_ambient.mp3",
        "tag": "깊은 산사 · 여운의 3분",
        "headline": "놓아버릴 때 비로소\n모든 것이 자유로워집니다.",
        "sub": "맑은 여운이 퍼지는 3분 동안\n쥐고 있던 긴장을 천천히 풀어보세요.",
        "accent": (212, 185, 145),
        "caption": "어깨에 들어간 힘, 미간에 잡힌 주름, 손에 꽉 쥐고 있던 걱정을 잠시 내려놓으세요.\n\n싱잉볼의 깊은 여운과 함께 3분간 마음을 비우는 공간 '마음쉼표'.\n\n👉 프로필 링크 (mindpause.vercel.app)\n\n#마음쉼표 #싱잉볼 #방하착 #이완 #명상시간 #마음정화 #일상명상",
    },
    {
        "slug": "ko-10-chapel-dawn",
        "bg": "ko/bg_christian_rest.jpg",
        "audio": "audio/uplifting_pad.mp3",
        "tag": "고요한 새벽 · 작은 선택",
        "headline": "감정에 휘둘리는 대신,\n오늘 가장 작은 행동 하나를 선택하세요.",
        "sub": "물 한 잔 천천히 마시기, 깊게 3번 숨쉬기.\n작은 선택이 나를 다시 세웁니다.",
        "accent": (246, 201, 122),
        "caption": "마음을 비운 뒤, 지금 내가 스스로 할 수 있는 가장 작은 행동 하나만 골라보세요.\n\n'오늘의 선택 카드'로 저장하며 하루에 하나씩 마음의 돌을 쌓아가는 공간, 마음쉼표.\n\n👉 프로필 링크에서 무료 시작 (mindpause.vercel.app)\n\n#마음쉼표 #마음의돌탑 #작은습관 #마음챙김 #자기돌봄 #일상루틴 #힐링",
    },
]

# Auto-expand with 20 more varied Korean reflection Reels (30 total = 3 months @ 10/month)
_EXTRA_REELS = [
    ("ko-11-epictetus", "ko/bg_nature.jpg", "audio/relaxing_stream.mp3", "고요한 자연 · 철학의 여백", "우리를 괴롭히는 것은 사건이 아니라\n그 사건을 바라보는 판단입니다.", "잠시 시선을 한 걸음 뒤로 물려\n고요한 물소리와 함께 숨을 고르세요.", (134, 239, 172)),
    ("ko-12-temple-beads", "ko/bg_buddhism_anxious.jpg", "audio/gentle_rain.mp3", "깊은 산사 · 108 염주", "복잡한 생각이 멈추지 않을 땐\n단순한 리듬에 마음을 맡기세요.", "한 알씩 천천히 넘기다 보면\n어느새 머릿속 안개가 걷힙니다.", (214, 188, 148)),
    ("ko-13-catholic-retreat", "ko/bg_catholic_rest.jpg", "audio/cathedral_organ.mp3", "오래된 성당 · 3분 피정", "바꿀 수 없는 것을 받아들이는 평온과\n바꿀 수 있는 것을 바꾸는 용기를.", "고요한 성당의 빛줄기 아래서\n잠시 마음을 정리하는 3분.", (245, 201, 123)),
    ("ko-14-chapel-breath", "ko/bg_christian_anxious.jpg", "audio/chapel_choir.mp3", "새벽 기도실 · 호흡 묵상", "내 영혼아, 어찌하여\n불안해하며 낙심하는가.", "따뜻한 새벽 빛줄기와 함께\n천천히 숨을 들이마시고 내쉬세요.", (251, 191, 36)),
    ("ko-15-forest-birds", "bg_mood_rest.jpg", "audio/forest_morning.mp3", "아침 햇살 · 3분 휴식", "휴식은 게으름이 아닙니다.\n때로는 멈추는 것이 가장 큰 용기입니다.", "숲속 새소리에 귀 기울이며\n오늘 나에게 3분의 쉼표를 선물하세요.", (232, 224, 185)),
    ("ko-16-campfire-release", "bg_mood_angry.jpg", "audio/fire_ambience.mp3", "마음 소각장 · 감정 비우기", "화의 가장 좋은 처방은\n잠시 멈추어 숨을 고르는 것입니다.", "끓어오르는 감정을 글로 적어\n따뜻한 불꽃 속으로 비워내세요.", (251, 146, 60)),
    ("ko-17-rainy-tea", "bg_mood_heavy.jpg", "audio/gentle_rain.mp3", "비 오는 창가 · 따뜻한 위로", "오늘 하루가 유독 무거웠다면\n잘 버텨낸 것만으로도 충분합니다.", "빗소리와 따뜻한 온기에 기대어\n아무 생각 없이 3분만 쉬어가세요.", (235, 200, 155)),
    ("ko-18-lake-calm", "bg_mood_anxious.jpg", "audio/zen_river.mp3", "새벽 호수 · 고요한 호흡", "우리는 현실보다 상상 속에서\n더 자주 괴로워합니다.", "지금 이 순간의 호흡으로 돌아와\n마음의 수면을 잔잔하게 가라앉히세요.", (186, 220, 240)),
    ("ko-19-moktak-calm", "ko/bg_buddhism_angry.jpg", "audio/singing_bowl_ambient.mp3", "깊은 산사 · 디지털 목탁", "맑은 울림 하나에\n무거운 번뇌 하나를 내려놓습니다.", "화면을 두드릴 때마다 퍼지는 여운과 함께\n답답한 마음을 비워내세요.", (212, 185, 145)),
    ("ko-20-votive-light", "ko/bg_catholic_angry.jpg", "audio/cathedral_hymn.mp3", "오래된 성당 · 마음 봉헌", "혼자 끌어안고 있던 무거운 마음을\n작은 촛불 빛 앞에 내려놓으세요.", "어디에도 기록되지 않는 조용한 비움,\n3분 뒤 한결 가벼워집니다.", (245, 201, 123)),
    ("ko-21-marcus-within", "ko/bg_nature.jpg", "audio/forest_morning.mp3", "고요한 자연 · 내면의 힘", "외부의 일에는 통제권이 없으나,\n내 마음을 다스릴 힘은 나에게 있습니다.", "새벽 숲의 고요함 속에서\n내 안의 중심을 다시 찾아보세요.", (134, 239, 172)),
    ("ko-22-chapel-candle", "ko/bg_christian_angry.jpg", "audio/minimal_piano.mp3", "새벽 기도실 · 내려놓기", "내 힘으로 어찌할 수 없는 일은\n고요한 빛 가운데 올려드리세요.", "잔잔한 피아노 선율이\n무거웠던 마음을 부드럽게 감싸줍니다.", (251, 191, 36)),
    ("ko-23-stained-glass", "ko/bg_catholic_heavy.jpg", "audio/cathedral_strings.mp3", "오래된 성당 · 위로의 빛", "큰 일을 해내려 애쓰기보다\n작은 일에 깊은 평화를 담으세요.", "스테인드글라스 빛과 현악 선율 속에서\n잠시 마음을 쉬어가는 시간.", (245, 201, 123)),
    ("ko-24-stream-stillness", "bg_mood_rest.jpg", "audio/relaxing_stream.mp3", "계곡 물소리 · 3분 쉼표", "자연은 서두르지 않지만\n모든 것을 이루어냅니다.", "조급해진 마음의 속도를\n잠시 자연의 속도에 맞춰보세요.", (232, 224, 185)),
    ("ko-25-dhammapada", "ko/bg_buddhism_rest.jpg", "audio/singing_bowl_ambient.mp3", "깊은 산사 · 마음의 주인", "평화는 바깥에서 찾는 것이 아니라\n내 안에서 피어나는 것입니다.", "안개 낀 산사의 고요함 속에서\n3분간 나를 돌보는 시간.", (214, 188, 148)),
    ("ko-26-dawn-grace", "ko/bg_christian_rest.jpg", "audio/uplifting_pad.mp3", "새벽 기도실 · 3분 평안", "잠시 멈추어 서서\n내가 숨 쉬고 있음을 느껴보세요.", "따뜻한 새벽빛과 함께\n마음의 온도를 되찾는 3분.", (246, 201, 122)),
    ("ko-27-ember-night", "bg_mood_angry.jpg", "audio/fire_ambience.mp3", "밤의 화로 · 감정 비우기", "짜증과 분노를 오래 붙잡고 있으면\n가장 먼저 다치는 것은 내 마음입니다.", "불꽃 속으로 털어내고\n가벼운 마음으로 밤을 맞이하세요.", (251, 146, 60)),
    ("ko-28-rain-pause", "bg_mood_heavy.jpg", "audio/gentle_rain.mp3", "비 내리는 저녁 · 3분 휴식", "잘하지 못해도 괜찮습니다.\n오늘도 여기까지 온 것만으로 충분해요.", "이어폰을 꽂고 3분간\n나만을 위한 빗소리 휴식을 열어보세요.", (235, 200, 155)),
    ("ko-29-water-breath", "bg_mood_anxious.jpg", "audio/zen_river.mp3", "고요한 수면 · 파도 호흡", "어깨에 들어간 힘을 툭 빼고\n천천히 3번만 깊게 숨쉬어 보세요.", "4초 들이마시고 6초 내쉬는\n가장 단순하고 확실한 마음 리셋.", (186, 220, 240)),
    ("ko-30-daily-stone", "ko/bg_nature.jpg", "audio/forest_morning.mp3", "마음쉼표 · 오늘의 돌탑", "감정에 휩쓸리지 않고 멈춘 그 순간,\n마음의 돌 하나가 쌓입니다.", "설치 없이 1초 만에 여는\n나만의 3분 일상 휴식 공간.", (134, 239, 172)),
]

for _slug, _bg, _aud, _tag, _head, _sub, _acc in _EXTRA_REELS:
    REEL_CATALOG.append(
        {
            "slug": _slug,
            "bg": _bg,
            "audio": _aud,
            "tag": _tag,
            "headline": _head,
            "sub": _sub,
            "accent": _acc,
            "caption": f"{_head.replace(chr(10), ' ')}\n\n{_sub.replace(chr(10), ' ')}\n\n설치·로그인 없이 1초 만에 여는 무료 3분 일상 휴식 공간 '마음쉼표(MindPause)'.\n👉 프로필 링크에서 바로 체험해 보세요 (mindpause.vercel.app)\n\n#마음쉼표 #3분휴식 #마음비우기 #직장인힐링 #명상 #마음챙김 #위로글귀 #셀프케어 #일상쉼표",
        }
    )


def load_korean_font(size: int, serif: bool = True, bold: bool = True):
    candidates = []
    if serif:
        candidates += [
            "/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc",
            "/usr/share/fonts/truetype/noto/NotoSerifKR-Bold.otf",
            "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc",
            r"C:\Windows\Fonts\batang.ttc",
            r"C:\Windows\Fonts\malgunbd.ttf",
        ]
    else:
        candidates += [
            "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc" if bold else "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc",
            "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc",
            r"C:\Windows\Fonts\malgunbd.ttf" if bold else r"C:\Windows\Fonts\malgun.ttf",
        ]
    for p in candidates:
        if os.path.isfile(p):
            try:
                return ImageFont.truetype(p, size)
            except Exception:
                pass
    return ImageFont.load_default()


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


def render_reel_frame(item: dict, out_png: Path):
    W, H = 1080, 1920
    bg_path = ASSETS_DIR / Path(item["bg"])
    base = Image.open(bg_path).convert("RGB")
    base = center_crop_resize(base, W, H)
    base = ImageEnhance.Brightness(base).enhance(0.66).convert("RGBA")

    # Smooth vertical vignette for crisp Korean typography
    overlay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    odraw = ImageDraw.Draw(overlay)
    for y in range(H):
        t = y / H
        alpha = int(125 + 75 * abs(t - 0.46) * 1.8)
        alpha = min(215, max(95, alpha))
        odraw.line([(0, y), (W, y)], fill=(8, 12, 16, alpha))
    img = Image.alpha_composite(base, overlay)

    accent = tuple(item["accent"])

    # Delicate editorial frame
    frame_layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    fdraw = ImageDraw.Draw(frame_layer)
    fdraw.rectangle([58, 140, W - 58, H - 180], outline=(accent[0], accent[1], accent[2], 115), width=2)

    # Top pill tag
    tag_font = load_korean_font(30, serif=False, bold=True)
    tag_text = item["tag"]
    tb = fdraw.textbbox((0, 0), tag_text, font=tag_font)
    tw, th = tb[2] - tb[0], tb[3] - tb[1]
    pill_w, pill_h = tw + 68, th + 34
    px, py = (W - pill_w) // 2, 310
    fdraw.rounded_rectangle(
        [px, py, px + pill_w, py + pill_h],
        radius=pill_h // 2,
        fill=(10, 16, 18, 185),
        outline=(accent[0], accent[1], accent[2], 200),
        width=2,
    )
    img = Image.alpha_composite(img, frame_layer)
    draw = ImageDraw.Draw(img, "RGBA")
    draw.text((W // 2, py + pill_h // 2), tag_text, font=tag_font, fill=(accent[0], accent[1], accent[2], 250), anchor="mm")

    # Headline (Korean serif)
    head_font = load_korean_font(62, serif=True, bold=True)
    head_lines = item["headline"].split("\n")
    hy = 810
    for line in head_lines:
        draw.text((W // 2 + 2, hy + 3), line, font=head_font, fill=(0, 0, 0, 150), anchor="mm")
        draw.text((W // 2, hy), line, font=head_font, fill=(248, 246, 240, 252), anchor="mm")
        hy += 96

    # Accent divider
    div_y = hy + 28
    draw.line([(W // 2 - 58, div_y), (W // 2 + 58, div_y)], fill=(accent[0], accent[1], accent[2], 200), width=3)

    # Subtitle
    sub_font = load_korean_font(36, serif=False, bold=False)
    sy = div_y + 74
    for line in item["sub"].split("\n"):
        draw.text((W // 2, sy), line, font=sub_font, fill=(235, 235, 232, 225), anchor="mm")
        sy += 58

    # Bottom CTA (placed safely above Instagram Reels bottom UI bar)
    cta_font = load_korean_font(30, serif=False, bold=False)
    brand_font = load_korean_font(38, serif=True, bold=True)
    draw.text((W // 2, H - 390), "프로필 링크에서 무료 3분 마음 비우기", font=cta_font, fill=(235, 235, 232, 210), anchor="mm")
    draw.text((W // 2, H - 325), "마음쉼표 · mindpause.vercel.app", font=brand_font, fill=(accent[0], accent[1], accent[2], 250), anchor="mm")

    img.convert("RGB").save(out_png, "PNG")


def build_reel_mp4(frame_png: Path, audio_mp3: Path, out_mp4: Path, duration_sec: int = 12):
    # Subtle smooth zoom-in (1.0 -> 1.06 over 12s) + authentic ambient audio fade-in/out
    frames = duration_sec * 30
    vf = (
        f"scale=1200:2134,"
        f"zoompan=z='1+0.00018*on':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d={frames}:s=1080x1920:fps=30,"
        f"fade=t=in:st=0:d=0.6,fade=t=out:st={duration_sec - 0.8}:d=0.8"
    )
    af = f"volume=0.85,afade=t=in:st=0:d=1.2,afade=t=out:st={duration_sec - 1.5}:d=1.5"

    cmd = [
        "ffmpeg", "-y",
        "-loop", "1", "-i", str(frame_png),
        "-stream_loop", "-1", "-i", str(audio_mp3),
        "-t", str(duration_sec),
        "-vf", vf,
        "-af", af,
        "-c:v", "libx264", "-pix_fmt", "yuv420p", "-preset", "veryfast", "-crf", "22",
        "-c:a", "aac", "-b:a", "128k",
        "-movflags", "+faststart",
        str(out_mp4),
    ]
    subprocess.run(cmd, check=True)


def upload_reel_via_upload_post(mp4_path: Path, caption: str, api_key: str, user: str = "default"):
    import requests

    url = "https://api.upload-post.com/api/upload"
    headers = {"Authorization": f"Apikey {api_key}"}
    data = {
        "title": caption,
        "user": user,
        "platform[]": "instagram",
        "media_type": "REELS",
        "share_to_feed": "true",
    }
    with open(mp4_path, "rb") as f:
        files = {"video": (mp4_path.name, f, "video/mp4")}
        resp = requests.post(url, headers=headers, data=data, files=files, timeout=180)
    print(f"Upload-Post status: {resp.status_code}")
    print(f"Upload-Post response: {resp.text[:500]}")
    resp.raise_for_status()


def load_state():
    if STATE_FILE.is_file():
        return json.loads(STATE_FILE.read_text(encoding="utf-8"))
    return {"next_index": 0, "published_slugs": []}


def save_state(state: dict):
    STATE_FILE.parent.mkdir(parents=True, exist_ok=True)
    STATE_FILE.write_text(json.dumps(state, indent=2, ensure_ascii=False), encoding="utf-8")


def main():
    state = load_state()
    idx = state.get("next_index", 0) % len(REEL_CATALOG)
    item = REEL_CATALOG[idx]
    audio_path = ASSETS_DIR / Path(item["audio"])

    api_key = os.environ.get("UPLOAD_POST_API_KEY", "").strip()
    upload_user = os.environ.get("UPLOAD_POST_USER", "default").strip() or "default"

    with tempfile.TemporaryDirectory() as tmpdir:
        tmp = Path(tmpdir)
        frame_png = tmp / f"{item['slug']}.png"
        out_mp4 = tmp / f"{item['slug']}.mp4"

        print(f"Rendering Reel [{idx + 1}/{len(REEL_CATALOG)}]: {item['slug']}")
        render_reel_frame(item, frame_png)
        build_reel_mp4(frame_png, audio_path, out_mp4, duration_sec=12)
        print(f"Rendered MP4: {out_mp4.stat().st_size / (1024 * 1024):.2f} MB")

        if not api_key:
            print("UPLOAD_POST_API_KEY is not set; skipping upload (dry run).")
            return

        upload_reel_via_upload_post(out_mp4, item["caption"], api_key, user=upload_user)

    state["next_index"] = (idx + 1) % len(REEL_CATALOG)
    published = state.get("published_slugs", [])
    published.append(item["slug"])
    state["published_slugs"] = published[-60:]
    save_state(state)
    print(f"Successfully published {item['slug']} and updated ig_reel_state.json")


if __name__ == "__main__":
    main()
