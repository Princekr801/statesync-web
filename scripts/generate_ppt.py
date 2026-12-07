import os
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.enum.shapes import MSO_SHAPE

# Palette matching StateSync Web & PPT Format dark theme
BG = RGBColor(0x09, 0x09, 0x0B)
PANEL = RGBColor(0x11, 0x11, 0x15)
PANEL2 = RGBColor(0x17, 0x17, 0x1E)
BORDER = RGBColor(0x2A, 0x2A, 0x35)
WHITE = RGBColor(0xF4, 0xF4, 0xF5)
LIGHT_STRIP = RGBColor(0xF3, 0xF4, 0xF6)
DARK_TX = RGBColor(0x09, 0x09, 0x0B)
MUTED = RGBColor(0xA1, 0xA1, 0xAA)
BLUE = RGBColor(0x3B, 0x82, 0xF6)
BLUE_BG = RGBColor(0x13, 0x22, 0x3D)
ORANGE = RGBColor(0xFF, 0x5A, 0x36)
ORANGE_BG = RGBColor(0x2D, 0x15, 0x10)
GREEN = RGBColor(0x34, 0xD3, 0x99)
GREEN_BG = RGBColor(0x0F, 0x29, 0x20)
YELLOW = RGBColor(0xFB, 0xBF, 0x24)

FONT_HEAD = "Segoe UI"
FONT_BODY = "Segoe UI"
FONT_MONO = "Consolas"


def set_bg(slide):
    bg = slide.background
    fill = bg.fill
    fill.solid()
    fill.fore_color.rgb = BG


def add_rect(slide, x, y, w, h, fill=PANEL, border=BORDER, radius=True, line_w=1):
    shape_type = MSO_SHAPE.ROUNDED_RECTANGLE if radius else MSO_SHAPE.RECTANGLE
    shp = slide.shapes.add_shape(shape_type, Inches(x), Inches(y), Inches(w), Inches(h))
    if radius and len(shp.adjustments) > 0:
        shp.adjustments[0] = 0.04
    if fill is not None:
        shp.fill.solid()
        shp.fill.fore_color.rgb = fill
    else:
        shp.fill.background()
    if border is not None:
        shp.line.color.rgb = border
        shp.line.width = Pt(line_w)
    else:
        shp.line.fill.background()
    return shp


def add_text(slide, x, y, w, h, text, size=14, color=WHITE, bold=False, font=FONT_BODY, align=PP_ALIGN.LEFT, valign=MSO_ANCHOR.TOP):
    tb = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = tb.text_frame
    tf.word_wrap = True
    tf.vertical_anchor = valign
    tf.margin_left = Inches(0.04)
    tf.margin_right = Inches(0.04)
    tf.margin_top = Inches(0.02)
    tf.margin_bottom = Inches(0.02)
    p = tf.paragraphs[0]
    p.alignment = align
    run = p.add_run()
    run.text = text
    run.font.name = font
    run.font.size = Pt(size)
    run.font.bold = bold
    run.font.color.rgb = color
    return tb


def add_bullets(slide, x, y, w, h, items, size=13, color=WHITE, bullet_color=BLUE, space_after=8):
    tb = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = tb.text_frame
    tf.word_wrap = True
    tf.margin_left = Inches(0.04)
    tf.margin_right = Inches(0.04)
    tf.margin_top = Inches(0.02)
    tf.margin_bottom = Inches(0.02)

    for idx, item in enumerate(items):
        p = tf.paragraphs[0] if idx == 0 else tf.add_paragraph()
        p.space_after = Pt(space_after)
        p.line_spacing = 1.2

        b = p.add_run()
        b.text = "▪  "
        b.font.name = FONT_BODY
        b.font.size = Pt(size)
        b.font.bold = True
        b.font.color.rgb = bullet_color

        if isinstance(item, tuple):
            lead, rest = item
            r1 = p.add_run()
            r1.text = lead + " "
            r1.font.name = FONT_BODY
            r1.font.size = Pt(size)
            r1.font.bold = True
            r1.font.color.rgb = WHITE

            r2 = p.add_run()
            r2.text = rest
            r2.font.name = FONT_BODY
            r2.font.size = Pt(size)
            r2.font.color.rgb = MUTED
        else:
            r = p.add_run()
            r.text = item
            r.font.name = FONT_BODY
            r.font.size = Pt(size)
            r.font.color.rgb = color
    return tb


def add_pill(slide, x, y, w, h, label, bg=BLUE_BG, border=BLUE, text_color=BLUE, size=10):
    shp = add_rect(slide, x, y, w, h, fill=bg, border=border, radius=True, line_w=1)
    if len(shp.adjustments) > 0:
        shp.adjustments[0] = 0.25
    tf = shp.text_frame
    tf.word_wrap = False
    tf.vertical_anchor = MSO_ANCHOR.MIDDLE
    p = tf.paragraphs[0]
    p.alignment = PP_ALIGN.CENTER
    r = p.add_run()
    r.text = label
    r.font.name = FONT_MONO
    r.font.size = Pt(size)
    r.font.bold = True
    r.font.color.rgb = text_color
    return shp


def add_header_and_footer(slide, num_str, section_title, subtitle):
    set_bg(slide)
    # Top accent bar
    add_rect(slide, 0, 0, 13.333, 0.06, fill=BLUE, border=None, radius=False)

    # Number badge on left (matching PPT FORMAT 01..05 strip)
    badge = add_rect(slide, 0.55, 0.35, 0.92, 0.92, fill=LIGHT_STRIP, border=None, radius=True)
    if len(badge.adjustments) > 0:
        badge.adjustments[0] = 0.12
    tf = badge.text_frame
    tf.vertical_anchor = MSO_ANCHOR.MIDDLE
    p = tf.paragraphs[0]
    p.alignment = PP_ALIGN.CENTER
    r = p.add_run()
    r.text = num_str
    r.font.name = FONT_HEAD
    r.font.size = Pt(28)
    r.font.bold = True
    r.font.color.rgb = DARK_TX

    # Section title & subtitle
    add_text(slide, 1.68, 0.34, 8.6, 0.52, section_title, size=26, color=WHITE, bold=True, font=FONT_HEAD)
    add_text(slide, 1.68, 0.86, 8.6, 0.36, subtitle, size=12, color=MUTED, font=FONT_MONO)

    # Right project pill
    add_pill(slide, 10.75, 0.48, 2.02, 0.38, "SNH-WD-01 · WEB DEV", bg=BLUE_BG, border=BLUE, text_color=BLUE, size=10)

    # Footer divider + text
    add_rect(slide, 0.55, 6.95, 12.23, 0.015, fill=BORDER, border=None, radius=False)
    add_text(slide, 0.55, 7.03, 6.5, 0.3, "StateSync Web: Websites That Resume Themselves", size=10, color=MUTED, font=FONT_MONO)
    add_text(slide, 7.2, 7.03, 5.58, 0.3, "github.com/Princekr801/statesync-web  |  http://localhost:4173", size=10, color=MUTED, font=FONT_MONO, align=PP_ALIGN.RIGHT)


def build_deck(out_path):
    prs = Presentation()
    prs.slide_width = Inches(13.333)
    prs.slide_height = Inches(7.5)
    blank = prs.slide_layouts[6]

    # =========================================================================
    # SLIDE 1: 01 BASIC INFORMATION
    # =========================================================================
    s1 = prs.slides.add_slide(blank)
    add_header_and_footer(s1, "01", "BASIC INFORMATION", "SUBMISSION OVERVIEW  ·  SECTION 1 OF 5 + TRACK CHECKLIST")

    # Hero card
    add_rect(s1, 0.55, 1.55, 12.23, 2.25, fill=PANEL, border=BLUE, line_w=1.5)
    add_pill(s1, 0.85, 1.82, 2.55, 0.34, "HACKATHON SUBMISSION", bg=ORANGE_BG, border=ORANGE, text_color=ORANGE, size=10)
    add_text(s1, 0.85, 2.24, 11.6, 0.72, "StateSync Web: Websites That Resume Themselves", size=34, color=WHITE, bold=True, font=FONT_HEAD)
    add_text(s1, 0.85, 2.98, 11.4, 0.6, "A full-stack, offline-first web platform that captures and reconstructs a user's exact working operational state across devices, connectivity drops, browser closes, and crashes.", size=14, color=MUTED)

    # 4 Required Info Cards
    cards = [
        ("FULL NAME", "Suraj Kumar Prince", "GitHub: @Princekr801", BLUE),
        ("TRACK NAME", "Web Development", "Full-Stack Real-Time Web App", GREEN),
        ("PROJECT ID", "SNH-WD-01", "StateSync Web Platform", ORANGE),
        ("PROJECT TITLE", "StateSync Web", "Websites That Resume Themselves", YELLOW),
    ]
    cw = 2.9
    gap = 0.21
    for i, (lbl, val, sub, col) in enumerate(cards):
        cx = 0.55 + i * (cw + gap)
        add_rect(s1, cx, 4.05, cw, 1.75, fill=PANEL2, border=BORDER)
        add_rect(s1, cx, 4.05, cw, 0.06, fill=col, border=None, radius=False)
        add_text(s1, cx + 0.18, 4.25, cw - 0.36, 0.28, lbl, size=10, color=col, bold=True, font=FONT_MONO)
        add_text(s1, cx + 0.18, 4.58, cw - 0.36, 0.55, val, size=18, color=WHITE, bold=True, font=FONT_HEAD)
        add_text(s1, cx + 0.18, 5.22, cw - 0.36, 0.4, sub, size=11, color=MUTED)

    # Repo & Localhost Strip
    add_rect(s1, 0.55, 6.02, 12.23, 0.72, fill=PANEL, border=BORDER)
    add_text(s1, 0.8, 6.18, 11.7, 0.38, "Repository: https://github.com/Princekr801/statesync-web     |     Localhost App: http://localhost:4173", size=12, color=GREEN, bold=True, font=FONT_MONO, align=PP_ALIGN.CENTER)

    # =========================================================================
    # SLIDE 2: 02 PROBLEM & CONTEXT
    # =========================================================================
    s2 = prs.slides.add_slide(blank)
    add_header_and_footer(s2, "02", "PROBLEM & CONTEXT", "WHY SAVING DATA ALONE IS NOT ENOUGH")

    # Left: Problem Statement + Mapped Challenge
    add_rect(s2, 0.55, 1.55, 6.0, 2.85, fill=PANEL, border=BORDER)
    add_text(s2, 0.8, 1.75, 5.5, 0.3, "PROBLEM STATEMENT", size=11, color=ORANGE, bold=True, font=FONT_MONO)
    add_text(s2, 0.8, 2.1, 5.5, 0.85, "Modern web apps lose operational context whenever users switch devices, lose internet, close tabs, or hit crashes.", size=15, color=WHITE, bold=True)
    add_bullets(s2, 0.8, 2.95, 5.5, 1.35, [
        "Change devices (Laptop A → Tablet B) or return days later",
        "Lose connectivity mid-edit or encounter browser crashes",
        "Apps restore static DB records, forcing users to rebuild workflows"
    ], size=12, bullet_color=ORANGE, space_after=6)

    add_rect(s2, 0.55, 4.58, 6.0, 2.16, fill=PANEL2, border=BLUE)
    add_text(s2, 0.8, 4.76, 5.5, 0.3, "MAPPED HACKATHON CHALLENGE (SNH-WD-01)", size=11, color=BLUE, bold=True, font=FONT_MONO)
    add_text(s2, 0.8, 5.1, 5.5, 0.65, "Example: User starts designing a dashboard on Laptop A → loses internet → opens Tablet B.", size=13, color=WHITE, bold=True)
    add_text(s2, 0.8, 5.8, 5.5, 0.8, "Expected reconstruction: \"You were editing this dashboard, at this exact workflow stage, with these unsaved changes.\"", size=12.5, color=GREEN, font=FONT_MONO)

    # Right: Target Users + Why It Matters
    add_rect(s2, 6.78, 1.55, 6.0, 2.5, fill=PANEL, border=BORDER)
    add_text(s2, 7.03, 1.75, 5.5, 0.3, "TARGET USERS / STAKEHOLDERS", size=11, color=BLUE, bold=True, font=FONT_MONO)
    add_bullets(s2, 7.03, 2.12, 5.5, 1.8, [
        ("Knowledge Workers & Analysts:", "Editing live dashboards, financial calculations, and multi-step reports across desktop & tablet."),
        ("Developers & Students:", "Managing multi-tab research, tasks, and notes across lab PCs, laptops, and mobile."),
        ("Field / Remote Teams:", "Working through unstable Wi-Fi where offline edits must sync cleanly without overwriting peers.")
    ], size=12, bullet_color=BLUE, space_after=8)

    add_rect(s2, 6.78, 4.22, 6.0, 2.52, fill=PANEL, border=BORDER)
    add_text(s2, 7.03, 4.42, 5.5, 0.3, "WHY THIS PROBLEM MATTERS (OPERATIONAL RELEVANCE)", size=11, color=GREEN, bold=True, font=FONT_MONO)
    add_bullets(s2, 7.03, 4.8, 5.5, 1.85, [
        ("Zero Lost Unsaved Work:", "Protects in-flight drafts, scratchpad math, and cursor positions before save is clicked."),
        ("Multi-Step Continuity:", "Resumes partially completed wizards, selected components, and permissions accurately."),
        ("Silent Data-Loss Prevention:", "3-way diffing stops stale offline devices from blindly overwriting newer peer edits.")
    ], size=12, bullet_color=GREEN, space_after=8)

    # =========================================================================
    # SLIDE 3: 03 SOLUTION OVERVIEW
    # =========================================================================
    s3 = prs.slides.add_slide(blank)
    add_header_and_footer(s3, "03", "SOLUTION OVERVIEW", "ARCHITECTURE WORKFLOW, TECH STACK & WHAT WE BUILT")

    # Top Architecture Workflow Diagram
    add_rect(s3, 0.55, 1.5, 12.23, 2.05, fill=PANEL, border=BORDER)
    add_text(s3, 0.8, 1.64, 11.7, 0.28, "SOLUTION ARCHITECTURE / WORKFLOW DIAGRAM", size=11, color=BLUE, bold=True, font=FONT_MONO)

    nodes = [
        ("1. Capture Engine", "8 state dimensions\nscroll, cursor, draft,\nstage, calc, role", BLUE, BLUE_BG),
        ("2. Local-First Layer", "IndexedDB (liveState\n+ offline outbox)\n& Service Worker", ORANGE, ORANGE_BG),
        ("3. Sync & Auth API", "REST + WebSocket (/ws)\nBearer JWT & RBAC\n+ sendBeacon unload", BLUE, BLUE_BG),
        ("4. 3-Way Reconciler", "baseRev vs serverRev\nAuto-merge or 409\nVisual Conflict Modal", GREEN, GREEN_BG),
        ("5. Reconstruct UI", "Atomic data/db.json\nPeer broadcast &\nRecovery Center", BLUE, BLUE_BG),
    ]
    nw = 2.12
    ngap = 0.28
    for idx, (ntitle, nbody, ncol, nbg) in enumerate(nodes):
        nx = 0.78 + idx * (nw + ngap)
        add_rect(s3, nx, 2.02, nw, 1.32, fill=nbg, border=ncol, line_w=1.2)
        add_text(s3, nx + 0.1, 2.1, nw - 0.2, 0.3, ntitle, size=11.5, color=WHITE, bold=True, font=FONT_HEAD)
        add_text(s3, nx + 0.1, 2.44, nw - 0.2, 0.82, nbody, size=10, color=MUTED, font=FONT_MONO)
        if idx < len(nodes) - 1:
            add_text(s3, nx + nw + 0.02, 2.48, 0.24, 0.35, "→", size=18, color=WHITE, bold=True, align=PP_ALIGN.CENTER)

    # Bottom Left: Key Technologies / Frameworks Leveraged
    add_rect(s3, 0.55, 3.74, 5.25, 3.02, fill=PANEL, border=BORDER)
    add_text(s3, 0.8, 3.92, 4.75, 0.28, "KEY TECHNOLOGIES / FRAMEWORKS LEVERAGED", size=11, color=ORANGE, bold=True, font=FONT_MONO)
    add_bullets(s3, 0.8, 4.28, 4.75, 2.35, [
        ("Frontend:", "HTML5, CSS3, Modular ES6 JS, Service Worker, IndexedDB, sendBeacon"),
        ("Backend:", "Node.js v22, Express 4.x, WebSocket (ws) real-time hub"),
        ("Security:", "Custom HMAC-SHA256 JWT + 4-role RBAC + SHA-256 state checksums"),
        ("DevOps & Testing:", "Dockerfile, render.yaml, automated Node integration test suite")
    ], size=12, bullet_color=ORANGE, space_after=8)

    # Bottom Right: What Was Built
    add_rect(s3, 6.02, 3.74, 6.76, 3.02, fill=PANEL, border=BORDER)
    add_text(s3, 6.27, 3.92, 6.25, 0.28, "WHAT WAS BUILT IN STATESYNC WEB", size=11, color=GREEN, bold=True, font=FONT_MONO)
    add_bullets(s3, 6.27, 4.28, 6.25, 2.35, [
        ("8-Dimension Live Session Workbench:", "Tracks UI scroll & caret position, unsaved work, workflow stage, selected widget, temporary math, navigation, RBAC role & half-finished wizard."),
        ("Real Cross-Device Sync (Laptop A ⇄ Tablet B):", "Multi-window & Wi-Fi LAN device pairing with instant WebSocket updates."),
        ("Offline Outbox & 3-Way Conflict Resolver:", "Queues offline edits in IndexedDB and offers Keep Local / Keep Remote / Smart Merge."),
        ("Crash & Unload Recovery Center:", "Detects unclean exits via IndexedDB heartbeats and reconstructs full state with contextual prompt.")
    ], size=11.5, bullet_color=GREEN, space_after=6)

    # =========================================================================
    # SLIDE 4: 04 TRACK-SPECIFIC GUIDANCE (WEB DEVELOPMENT)
    # =========================================================================
    s4 = prs.slides.add_slide(blank)
    add_header_and_footer(s4, "04", "TRACK-SPECIFIC GUIDANCE", "WEB DEVELOPMENT TRACK  ·  APPLICATION ARCHITECTURE & WORKFLOW")

    # Left Column: Website / Web Application Architecture
    add_rect(s4, 0.55, 1.55, 4.0, 5.18, fill=PANEL, border=BLUE, line_w=1.2)
    add_pill(s4, 0.8, 1.8, 2.1, 0.32, "WEB DEVELOPMENT", bg=BLUE_BG, border=BLUE, text_color=WHITE, size=10)
    add_text(s4, 0.8, 2.25, 3.5, 0.32, "WEB APPLICATION ARCHITECTURE", size=11, color=BLUE, bold=True, font=FONT_MONO)
    add_bullets(s4, 0.8, 2.65, 3.5, 3.9, [
        ("Modular Client (src/):", "index.html + styles.css + idb.js + sync-engine.js + views.js + app.js + sw.js."),
        ("Express + WS Server (server/):", "index.js serves SPA & REST API, store.js manages atomic DB & 3-way merge, auth.js enforces JWT RBAC."),
        ("Dual Persistence:", "Client IndexedDB (offline survival) synced with server data/db.json + 40-rev log."),
        ("Zero Build Friction:", "Pure native ES6 modules load instantly with Service Worker offline caching.")
    ], size=12, bullet_color=BLUE, space_after=10)

    # Middle Column: Frontend -> Backend -> Database/API Workflow
    add_rect(s4, 4.75, 1.55, 4.2, 5.18, fill=PANEL, border=BORDER)
    add_text(s4, 5.0, 1.78, 3.7, 0.32, "FRONTEND → BACKEND → DB/API WORKFLOW", size=11, color=ORANGE, bold=True, font=FONT_MONO)
    steps = [
        ("1. Capture (Client)", "Edits save immediately to IndexedDB (liveState) and debounce 180ms."),
        ("2. Transport & Auth", "Online: POST /api/state/sync with Bearer JWT. Offline: queued in IDB outbox."),
        ("3. RBAC & 3-Way Merge", "server/auth.js checks canEdit; store.js diffs baseRev vs currentRev."),
        ("4. Persist & Broadcast", "Clean merges commit to data/db.json (SHA-256) & push state:updated via /ws."),
        ("5. Conflict / Crash Path", "Diverging edits return HTTP 409 for 3-way modal; tab close triggers sendBeacon.")
    ]
    sy = 2.2
    for st_title, st_desc in steps:
        add_rect(s4, 5.0, sy, 3.7, 0.78, fill=PANEL2, border=BORDER)
        add_text(s4, 5.12, sy + 0.06, 3.46, 0.24, st_title, size=11, color=ORANGE, bold=True, font=FONT_MONO)
        add_text(s4, 5.12, sy + 0.3, 3.46, 0.44, st_desc, size=10.5, color=MUTED)
        sy += 0.88

    # Right Column: Key Web Functionalities
    add_rect(s4, 9.15, 1.55, 3.63, 5.18, fill=PANEL, border=BORDER)
    add_text(s4, 9.4, 1.78, 3.15, 0.32, "KEY WEB FUNCTIONALITIES", size=11, color=GREEN, bold=True, font=FONT_MONO)
    add_bullets(s4, 9.4, 2.2, 3.15, 4.35, [
        ("Live State Engine (#session):", "Real-time dashboard widgets, stage pipeline, math scratchpad, RBAC role & export wizard."),
        ("Multi-Device Pairing (#devices):", "Open Tablet B window or scan/copy LAN URL for live WebSocket sync."),
        ("Offline Mode & Conflict Modal:", "Simulate network drop, diverge edits, and resolve field-by-field diffs."),
        ("Recovery Center (#recovery):", "Crash simulation + snapshot preview + timed state reconstruction."),
        ("Workspaces, Snapshots & Versions:", "Full CRUD workspaces, JSON state inspection, version diff & rollback, analytics & settings.")
    ], size=11.5, bullet_color=GREEN, space_after=8)

    # =========================================================================
    # SLIDE 5: 05 IMPACT & DEMO SUMMARY
    # =========================================================================
    s5 = prs.slides.add_slide(blank)
    add_header_and_footer(s5, "05", "IMPACT & DEMO SUMMARY", "MEASURED VALUE, DIFFERENTIATORS & JURY WALKTHROUGH")

    # Top KPI Strip
    metrics = [
        ("8 / 8", "Operational State Dimensions Captured", BLUE),
        ("< 1.2s", "Measured Crash & Snapshot Reconstruction", GREEN),
        ("7 / 7", "Integration Tests Passing (RBAC, WS, 3-Way, Crash)", ORANGE),
        ("100%", "Offline Shell + IndexedDB Outbox Survival", YELLOW),
    ]
    mw = 2.9
    for i, (mval, mdesc, mcol) in enumerate(metrics):
        mx = 0.55 + i * (mw + 0.21)
        add_rect(s5, mx, 1.55, mw, 1.32, fill=PANEL2, border=BORDER)
        add_text(s5, mx + 0.18, 1.68, mw - 0.36, 0.55, mval, size=28, color=mcol, bold=True, font=FONT_HEAD)
        add_text(s5, mx + 0.18, 2.26, mw - 0.36, 0.5, mdesc, size=11, color=MUTED)

    # Bottom Left: Expected Impact & Key Differentiators
    add_rect(s5, 0.55, 3.08, 5.95, 3.65, fill=PANEL, border=BORDER)
    add_text(s5, 0.8, 3.26, 5.45, 0.28, "EXPECTED IMPACT & KEY DIFFERENTIATORS", size=11, color=BLUE, bold=True, font=FONT_MONO)
    add_bullets(s5, 0.8, 3.62, 5.45, 2.95, [
        ("Operational vs. Data Recovery:", "Unlike standard auto-save, StateSync restores UI scroll, exact editor caret, workflow stage, selected widget, math, RBAC role & mid-wizard progress."),
        ("True 3-Way Field-Level Merge:", "Non-overlapping offline edits auto-merge silently; conflicting fields present Base vs. Local vs. Remote with Smart Merge."),
        ("Natural Contextual Resume:", "Displays \"You were editing Q4 Revenue Dashboard, at workflow stage Review, with N unsaved characters\" so users resume instantly."),
        ("Zero-Friction Cross-Device:", "Works across tabs, windows, and real phones/tablets on Wi-Fi without cloud lock-in.")
    ], size=12, bullet_color=BLUE, space_after=8)

    # Bottom Right: Demo Flow Overview
    add_rect(s5, 6.72, 3.08, 6.06, 3.65, fill=PANEL, border=GREEN, line_w=1.2)
    add_text(s5, 6.97, 3.26, 5.56, 0.28, "DEMO FLOW OVERVIEW (WHAT THE JURY SHOULD NOTICE)", size=11, color=GREEN, bold=True, font=FONT_MONO)
    add_bullets(s5, 6.97, 3.62, 5.56, 2.95, [
        ("Step 1 — Cross-Device Live Sync:", "Open #session on Laptop A, click Open Tablet B ↗, change stage/widget/calc — watch instant WebSocket sync."),
        ("Step 2 — Offline Queue & 3-Way Conflict:", "Click Go Offline on Laptop A, edit draft text on both Laptop A & Tablet B, click Reconnect & Sync — resolve 409 conflict visually."),
        ("Step 3 — Crash & Exact Reconstruction:", "Scroll down, place cursor in draft, click ⚡ Simulate Crash → Recovery Center → Reconstruct exact working state."),
        ("Step 4 — RBAC & Unload Survival:", "Switch role to Viewer to observe 403 write protection, and close/reopen tab to verify sendBeacon state capture.")
    ], size=12, bullet_color=GREEN, space_after=8)

    # =========================================================================
    # SLIDE 6: TRACK CHECKLIST — FOR WEB DEVELOPMENT TRACK
    # =========================================================================
    s6 = prs.slides.add_slide(blank)
    add_header_and_footer(s6, "06", "WEB DEVELOPMENT", "FOR WEB DEVELOPMENT TRACK  ·  COMPLETE TECHNICAL CHECKLIST")

    checklist = [
        ("Frontend technologies/frameworks", "HTML5 (index.html), CSS3 (src/css/styles.css), Modular ES6 JS (idb.js, sync-engine.js, views.js, app.js), Service Worker (sw.js).", BLUE),
        ("Backend technologies/frameworks", "Node.js v22, Express 4.x (server/index.js), WebSockets via ws, 3-way merge store (server/store.js), JWT RBAC (server/auth.js).", GREEN),
        ("Database", "Server-side atomic JSON DB (data/db.json with 40-rev log) + client-side IndexedDB (StateSyncDB: kv & outbox stores) with localStorage fallback.", ORANGE),
        ("APIs / third-party integrations", "REST (/api/state/sync, /api/state/beacon, /api/crash, /api/recover, /api/workspaces, /api/snapshots), WebSocket (/ws), SendBeacon, Google Fonts.", BLUE),
        ("Authentication & authorization", "Stateless HMAC-SHA256 JWT tokens (/api/auth/session, /api/auth/role) + 4-role RBAC (Admin, Editor, Reviewer, Viewer) enforcing 403 on unauthorized writes.", GREEN),
        ("Hosting / deployment", "Docker container (Dockerfile on node:22-alpine + healthcheck), Render manifest (render.yaml), .env.example, and automatic LAN IP discovery.", ORANGE),
        ("Architecture", "Local-first hybrid: IndexedDB immediate capture -> debounced HTTP/WS sync or offline outbox -> 3-way field diffing -> atomic persist & peer broadcast.", BLUE),
        ("Performance considerations", "Zero bundler overhead, 180ms debounced sync, 60ms batched atomic disk writes, Service Worker shell cache, WS push (no polling), capped logs.", GREEN),
        ("Key libraries/frameworks", "express (^4.21.2), ws (^8.18.1), plus Node.js built-in modules (crypto, http, fs, path, os, assert) for JWTs, SHA-256 checksums, and tests.", ORANGE),
    ]

    # 3x3 crisp card grid for all 9 checklist items
    cols = 3
    w_card = 3.92
    h_card = 1.62
    gx = 0.23
    gy = 0.16
    start_x = 0.55
    start_y = 1.52

    for idx, (title, body, accent) in enumerate(checklist):
        r = idx // cols
        c = idx % cols
        x = start_x + c * (w_card + gx)
        y = start_y + r * (h_card + gy)
        add_rect(s6, x, y, w_card, h_card, fill=PANEL, border=BORDER)
        add_rect(s6, x, y, 0.06, h_card, fill=accent, border=None, radius=False)
        add_text(s6, x + 0.16, y + 0.1, w_card - 0.26, 0.34, "▪ " + title, size=11.5, color=accent, bold=True, font=FONT_HEAD)
        add_text(s6, x + 0.16, y + 0.48, w_card - 0.26, 1.04, body, size=10.5, color=WHITE)

    prs.save(out_path)
    print(f"Presentation saved to: {out_path}")


if __name__ == "__main__":
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    out = os.path.join(root, "StateSync-Web-SNH-WD-01-Presentation.pptx")
    build_deck(out)
