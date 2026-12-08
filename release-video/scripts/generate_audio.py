"""
Synthesizes a 74-second, 120 BPM stereo dark electronic score + frame-locked UI SFX
for the FlowForge V2 Full Release Trailer (44.1 kHz, 16-bit PCM WAV).
"""
import os
import wave
import numpy as np

SR = 44100
DURATION = 74.0
N = int(SR * DURATION)
FPS = 60.0
BPM = 120.0
BEAT_SEC = 60.0 / BPM  # 0.500s

rng = np.random.default_rng(2026)


def midi_to_hz(m: float) -> float:
    return 440.0 * (2.0 ** ((m - 69.0) / 12.0))


def add_stereo(buf_l: np.ndarray, buf_r: np.ndarray, start_sec: float, sig_l: np.ndarray, sig_r: np.ndarray, gain: float = 1.0):
    i0 = int(round(start_sec * SR))
    if i0 >= N or i0 + len(sig_l) <= 0:
        return
    src_start = max(0, -i0)
    dst_start = max(0, i0)
    length = min(len(sig_l) - src_start, N - dst_start)
    if length <= 0:
        return
    buf_l[dst_start : dst_start + length] += sig_l[src_start : src_start + length] * gain
    buf_r[dst_start : dst_start + length] += sig_r[src_start : src_start + length] * gain


def one_pole_lowpass(x: np.ndarray, cutoff_hz: float) -> np.ndarray:
    """Zero-phase windowed-sinc FIR low-pass filter."""
    fc = min(0.45, cutoff_hz / SR)
    taps = 65
    n = np.arange(taps) - (taps - 1) / 2.0
    h = np.sinc(2.0 * fc * n) * np.hamming(taps)
    h /= np.sum(h)
    return np.convolve(x, h, mode="same")


def synth_warm_pad_chord(midis, dur_sec: float, brightness: float = 0.5, fade_in: float = 0.45, fade_out: float = 0.85):
    ln = int(SR * dur_sec)
    t = np.arange(ln, dtype=np.float64) / SR
    l = np.zeros(ln, dtype=np.float64)
    r = np.zeros(ln, dtype=np.float64)

    for idx, m in enumerate(midis):
        f0 = midi_to_hz(m)
        for detune, pan in [(-0.004, 0.25), (0.0, 0.5), (0.0045, 0.75)]:
            f = f0 * (1.0 + detune)
            phase = 2.0 * np.pi * f * t + 0.08 * np.sin(2.0 * np.pi * (0.22 + idx * 0.05) * t)
            v = (
                1.00 * np.sin(phase)
                + (0.34 * brightness) * np.sin(2.0 * phase + 0.4)
                + (0.14 * brightness) * np.sin(3.0 * phase + 1.1)
                + (0.05 * brightness) * np.sin(4.0 * phase)
            )
            l += v * (1.0 - pan)
            r += v * pan

    l /= max(1, len(midis) * 1.9)
    r /= max(1, len(midis) * 1.9)

    env = np.ones(ln, dtype=np.float64)
    fi = min(ln // 2, int(fade_in * SR))
    fo = min(ln // 2, int(fade_out * SR))
    if fi > 0:
        env[:fi] = np.sin(np.linspace(0, np.pi / 2, fi)) ** 1.5
    if fo > 0:
        env[-fo:] = np.cos(np.linspace(0, np.pi / 2, fo)) ** 1.5
    return l * env, r * env


def synth_kick(dur_sec: float = 0.32):
    ln = int(SR * dur_sec)
    t = np.arange(ln, dtype=np.float64) / SR
    freq = 44.0 + 105.0 * np.exp(-t * 36.0)
    phase = 2.0 * np.pi * np.cumsum(freq) / SR
    body = np.sin(phase) * np.exp(-t * 11.5)
    click = np.sin(2.0 * np.pi * 1650.0 * t) * np.exp(-t * 220.0) * 0.16
    sig = np.tanh((body + click) * 1.35)
    sig[: min(24, ln)] *= np.linspace(0, 1, min(24, ln))
    return sig, sig


def synth_hat(closed: bool = True):
    dur = 0.055 if closed else 0.16
    ln = int(SR * dur)
    t = np.arange(ln, dtype=np.float64) / SR
    noise = rng.normal(0, 1, ln)
    hp = noise - one_pole_lowpass(noise, 5500.0)
    env = np.exp(-t * (68.0 if closed else 22.0))
    sig = hp * env
    return sig * 0.92, sig * 1.05


def synth_soft_clap():
    dur = 0.19
    ln = int(SR * dur)
    t = np.arange(ln, dtype=np.float64) / SR
    noise = rng.normal(0, 1, ln)
    bp = one_pole_lowpass(noise, 2800.0) - one_pole_lowpass(noise, 680.0)
    env = np.exp(-t * 24.0) * (1.0 + 0.5 * np.exp(-((t - 0.011) / 0.004) ** 2))
    sig = bp * env
    return sig * 1.02, sig * 0.96


def synth_indigo_pluck(midi: float, dur_sec: float = 0.42, pan: float = 0.5):
    ln = int(SR * dur_sec)
    t = np.arange(ln, dtype=np.float64) / SR
    f = midi_to_hz(midi)
    mod = 1.4 * np.exp(-t * 14.0) * np.sin(2.0 * np.pi * (f * 2.0) * t)
    sig = (
        0.72 * np.sin(2.0 * np.pi * f * t + mod)
        + 0.22 * np.sin(2.0 * np.pi * (f * 3.0) * t) * np.exp(-t * 18.0)
    )
    atk = np.minimum(1.0, t / 0.004)
    env = atk * np.exp(-t * 7.5)
    sig *= env
    return sig * (1.0 - pan * 0.6), sig * (0.4 + pan * 0.6)


def synth_ui_click(pitch_hz: float = 1350.0):
    ln = int(SR * 0.045)
    t = np.arange(ln, dtype=np.float64) / SR
    sig = (
        0.65 * np.sin(2.0 * np.pi * pitch_hz * t) * np.exp(-t * 140.0)
        + 0.45 * np.sin(2.0 * np.pi * (pitch_hz * 0.42) * t) * np.exp(-t * 95.0)
    )
    return sig, sig


def synth_ui_thock():
    ln = int(SR * 0.09)
    t = np.arange(ln, dtype=np.float64) / SR
    freq = 120.0 + 180.0 * np.exp(-t * 65.0)
    sig = np.sin(2.0 * np.pi * np.cumsum(freq) / SR) * np.exp(-t * 48.0)
    return sig, sig


def synth_whoosh(dur_sec: float = 0.42, rising: bool = True):
    ln = int(SR * dur_sec)
    t = np.arange(ln, dtype=np.float64) / SR
    noise = rng.normal(0, 1, ln)
    smooth = one_pole_lowpass(noise, 1400.0) - one_pole_lowpass(noise, 240.0)
    u = t / dur_sec
    env = np.sin(np.pi * u) ** 1.6
    if rising:
        env *= (0.4 + 0.8 * u)
    else:
        env *= (1.1 - 0.7 * u)
    return smooth * env * 0.9, smooth * env * 1.1


def synth_chime_chord(midis, dur_sec: float = 1.6):
    ln = int(SR * dur_sec)
    t = np.arange(ln, dtype=np.float64) / SR
    l = np.zeros(ln, dtype=np.float64)
    r = np.zeros(ln, dtype=np.float64)
    for i, m in enumerate(midis):
        f = midi_to_hz(m)
        delay_s = i * 0.032
        t_shift = np.maximum(0.0, t - delay_s)
        active = (t >= delay_s).astype(np.float64)
        tone = (
            np.sin(2.0 * np.pi * f * t_shift)
            + 0.25 * np.sin(2.0 * np.pi * (f * 2.0) * t_shift) * np.exp(-t_shift * 5.0)
        ) * np.exp(-t_shift * 2.4) * np.minimum(1.0, t_shift / 0.012) * active
        pan = 0.3 + 0.4 * (i / max(1, len(midis) - 1))
        l += tone * (1.0 - pan * 0.45)
        r += tone * (0.55 + pan * 0.45)
    l /= len(midis)
    r /= len(midis)
    return l, r


def synth_sub_drop(dur_sec: float = 2.8):
    ln = int(SR * dur_sec)
    t = np.arange(ln, dtype=np.float64) / SR
    freq = 36.0 + 48.0 * np.exp(-t * 2.8)
    sig = np.sin(2.0 * np.pi * np.cumsum(freq) / SR) * np.exp(-t * 1.15)
    sig[:400] *= np.linspace(0, 1, 400)
    return sig, sig


def main():
    out_l = np.zeros(N, dtype=np.float64)
    out_r = np.zeros(N, dtype=np.float64)

    # 1. CHORD PROGRESSION across 74 seconds (37 bars @ 120 BPM)
    # Key: A minor cinematic tech (Am9 -> Fmaj7 -> Cmaj9 -> Gadd9 / Dm9)
    chords = [
        # Scene 1: Intro (0-8s) — Spacious mysterious Am9 -> Fmaj7
        (0.0, 4.4, [45, 52, 57, 60, 64, 71], 33, 0.34, 0.22),
        (4.0, 4.4, [41, 48, 53, 57, 60, 64], 29, 0.50, 0.25),
        # Scene 2: Public Landing Page (8-16s) — Bright modern Cmaj9 -> Gadd9
        (8.0, 4.3, [48, 55, 60, 62, 64, 71], 36, 0.58, 0.24),
        (12.0, 4.3, [43, 50, 55, 59, 62, 69], 31, 0.62, 0.24),
        # Scene 3: Projects Dashboard (16-22s) — Am9 (4s) -> Fmaj7 pickup (2s)
        (16.0, 4.3, [45, 52, 57, 60, 64, 71], 33, 0.62, 0.24),
        (20.0, 2.3, [41, 48, 53, 57, 60, 64], 29, 0.64, 0.23),
        # Scene 4: Board Workspace + Inspector (22-34s) — Am9 -> Fmaj7 -> Cmaj9
        (22.0, 4.3, [45, 52, 57, 60, 64, 71], 33, 0.68, 0.24),
        (26.0, 4.3, [41, 48, 53, 57, 60, 64], 29, 0.70, 0.25),
        (30.0, 4.3, [48, 55, 60, 62, 64, 71], 36, 0.72, 0.25),
        # Scene 5: BYOK AI Settings & Live Models (34-44s) — Sleek Dm9 -> Fmaj7 -> Gsus4 riser (2s)
        (34.0, 4.3, [38, 50, 53, 57, 60, 64], 38, 0.62, 0.24),
        (38.0, 4.3, [41, 48, 53, 57, 60, 67], 29, 0.72, 0.25),
        (42.0, 2.3, [43, 50, 55, 60, 62, 69], 31, 0.78, 0.26),
        # Scene 6: Hero AI Task Assistant (44-58s) — Breath (2s) -> Reasoning build -> Diff -> Apply Climax
        (44.0, 2.3, [45, 52, 57, 60, 64, 71], 33, 0.50, 0.22),
        (46.0, 4.3, [38, 50, 53, 57, 60, 64], 38, 0.64, 0.25),
        (50.0, 4.3, [41, 48, 53, 57, 60, 67], 29, 0.80, 0.27),
        (54.0, 4.3, [43, 50, 55, 60, 64, 71], 31, 0.88, 0.28),
        # Scene 7: Notifications, Security & V2 Suite Fan (58-66s) — Peak Am9 -> Fmaj7/G
        (58.0, 4.3, [45, 52, 57, 60, 64, 71], 33, 0.90, 0.27),
        (62.0, 4.3, [41, 48, 53, 57, 64, 67], 29, 0.92, 0.27),
        # Scene 8: Cinematic Obsidian Outro (66-74s) — Warm spacious resolution Am9 -> silence
        (66.0, 7.6, [45, 52, 57, 60, 64, 71], 33, 0.44, 0.25),
    ]

    pad_l = np.zeros(N, dtype=np.float64)
    pad_r = np.zeros(N, dtype=np.float64)
    sub_l = np.zeros(N, dtype=np.float64)
    sub_r = np.zeros(N, dtype=np.float64)

    for start, dur, notes, bass_m, bright, gain in chords:
        pl, pr = synth_warm_pad_chord(notes, dur, brightness=bright, fade_in=0.45, fade_out=0.95)
        add_stereo(pad_l, pad_r, start, pl, pr, gain=gain)

        bln = int(SR * dur)
        bt = np.arange(bln, dtype=np.float64) / SR
        bf = midi_to_hz(bass_m)
        b_sig = np.sin(2.0 * np.pi * bf * bt) + 0.18 * np.sin(4.0 * np.pi * bf * bt)
        b_env = np.minimum(1.0, bt / 0.12) * np.minimum(1.0, (dur - bt) / 0.35)
        b_sig *= b_env
        add_stereo(sub_l, sub_r, start, b_sig, b_sig, gain=0.22 if start < 66 else 0.18)

    # 2. 120 BPM RHYTHM SECTION (kick, minimal hats, soft clap, sidechain ducking)
    kick_l, kick_r = synth_kick()
    hat_c_l, hat_c_r = synth_hat(closed=True)
    hat_o_l, hat_o_r = synth_hat(closed=False)
    clap_l, clap_r = synth_soft_clap()

    sidechain = np.ones(N, dtype=np.float64)
    total_beats = int(DURATION / BEAT_SEC)  # 148 beats

    for b in range(total_beats):
        t_sec = b * BEAT_SEC
        # Kick enters gently at 6.0s (beat 12), takes a dramatic 1-bar breath at 44.0s (beats 88..91)
        # when the AI modal opens, then drives through beat 131 (66.0s Outro drop)
        kick_active = (12 <= b < 132) and not (88 <= b < 92)
        if kick_active:
            kg = 0.24 if b < 16 else (0.35 if b < 112 else 0.40)
            add_stereo(out_l, out_r, t_sec, kick_l, kick_r, gain=kg)
            i0 = int(t_sec * SR)
            duck_len = min(int(0.24 * SR), N - i0)
            if duck_len > 0:
                u = np.linspace(0, 1, duck_len)
                duck_curve = 1.0 - 0.36 * np.exp(-u * 6.5)
                sidechain[i0 : i0 + duck_len] *= duck_curve

        # Crisp 8th / 16th minimal hi-hats from 8.0s (beat 16) to 66.0s (beat 132)
        if 16 <= b < 132 and not (88 <= b < 90):
            add_stereo(
                out_l,
                out_r,
                t_sec + 0.25,
                hat_o_l if b % 2 == 1 else hat_c_l,
                hat_o_r if b % 2 == 1 else hat_c_r,
                gain=0.055,
            )
            if b >= 44:
                add_stereo(out_l, out_r, t_sec + 0.125, hat_c_l, hat_c_r, gain=0.028)
                add_stereo(out_l, out_r, t_sec + 0.375, hat_c_l, hat_c_r, gain=0.032)

        # Soft muted clap on beats 2 & 4 during Board, BYOK peak, Hero Diff/Apply & Montage
        if ((44 <= b < 84) or (96 <= b < 132)) and (b % 2 == 1):
            add_stereo(out_l, out_r, t_sec, clap_l, clap_r, gain=0.092)

    out_l += (pad_l + sub_l) * sidechain
    out_r += (pad_r + sub_r) * sidechain

    # 3. INDIGO SYNTH ARPEGGIO (sleek Linear/Apple forward momentum)
    arp_patterns = [
        (8.0, 16.0, [64, 67, 71, 72, 71, 67, 64, 62], 0.085),
        (16.0, 22.0, [64, 69, 71, 72, 71, 69, 64, 60], 0.092),
        (22.0, 34.0, [64, 69, 71, 76, 71, 69, 64, 60], 0.105),
        (34.0, 44.0, [62, 65, 69, 72, 74, 72, 69, 65], 0.102),
        (48.0, 58.0, [65, 69, 72, 76, 79, 76, 72, 69], 0.118),
        (58.0, 66.0, [69, 72, 76, 81, 79, 76, 72, 69], 0.126),
    ]
    step_sec = BEAT_SEC / 2.0  # 8th notes (0.25s)
    for start_s, end_s, seq, gain in arp_patterns:
        t_cur = start_s
        step = 0
        while t_cur < end_s - 0.01:
            note = seq[step % len(seq)]
            pan = 0.25 if step % 2 == 0 else 0.75
            pl, pr = synth_indigo_pluck(note, dur_sec=0.38, pan=pan)
            add_stereo(out_l, out_r, t_cur, pl, pr, gain=gain)
            add_stereo(out_l, out_r, t_cur + 0.375, pr, pl, gain=gain * 0.32)
            t_cur += step_sec
            step += 1

    # 4. FRAME-LOCKED TACTILE UI SFX & CINEMATIC TRANSITIONS
    cl, cr = synth_ui_click(1420.0)
    c1l, c1r = synth_ui_click(1220.0)
    th_l, th_r = synth_ui_thock()
    wl_up, wr_up = synth_whoosh(0.42, rising=True)
    wl_dn, wr_dn = synth_whoosh(0.36, rising=False)

    # --- Scene 1: Kinetic Intro (0-480) ---
    add_stereo(out_l, out_r, 10 / FPS, wl_up, wr_up, gain=0.11)
    add_stereo(out_l, out_r, 48 / FPS, th_l, th_r, gain=0.28)
    p0l, p0r = synth_indigo_pluck(76, dur_sec=0.55, pan=0.5)
    add_stereo(out_l, out_r, 48 / FPS, p0l, p0r, gain=0.18)
    add_stereo(out_l, out_r, 114 / FPS, wl_up, wr_up, gain=0.14)
    sh_l, sh_r = synth_chime_chord([69, 76, 83, 88], dur_sec=2.3)
    add_stereo(out_l, out_r, 218 / FPS, sh_l, sh_r, gain=0.24)
    add_stereo(out_l, out_r, 250 / FPS, th_l, th_r, gain=0.24)
    add_stereo(out_l, out_r, 462 / FPS, wl_up, wr_up, gain=0.14)

    # --- Scene 2: Public Landing Page (480-960) ---
    add_stereo(out_l, out_r, (480 + 102) / FPS, wl_dn, wr_dn, gain=0.12)
    add_stereo(out_l, out_r, (480 + 244) / FPS, cl, cr, gain=0.26)
    land_l, land_r = synth_chime_chord([64, 71, 76], dur_sec=1.1)
    add_stereo(out_l, out_r, (480 + 250) / FPS, land_l, land_r, gain=0.22)
    add_stereo(out_l, out_r, (480 + 345) / FPS, wl_up, wr_up, gain=0.12)
    add_stereo(out_l, out_r, 942 / FPS, wl_up, wr_up, gain=0.13)

    # --- Scene 3: Projects Dashboard (960-1320) ---
    add_stereo(out_l, out_r, (960 + 278) / FPS, cl, cr, gain=0.26)
    add_stereo(out_l, out_r, 1302 / FPS, wl_up, wr_up, gain=0.12)

    # --- Scene 4: Board Workspace + Inspector (1320-2040) ---
    add_stereo(out_l, out_r, (1320 + 65) / FPS, wl_up, wr_up, gain=0.13)
    add_stereo(out_l, out_r, (1320 + 410) / FPS, c1l, c1r, gain=0.26)
    add_stereo(out_l, out_r, (1320 + 416) / FPS, wl_dn, wr_dn, gain=0.14)
    add_stereo(out_l, out_r, 2022 / FPS, wl_up, wr_up, gain=0.13)

    # --- Scene 5: BYOK AI Settings & Model Discovery (2040-2640) ---
    add_stereo(out_l, out_r, (2040 + 114) / FPS, c1l, c1r, gain=0.25)
    add_stereo(out_l, out_r, (2040 + 216) / FPS, cl, cr, gain=0.26)
    ml_l, ml_r = synth_indigo_pluck(81, dur_sec=0.45, pan=0.6)
    add_stereo(out_l, out_r, (2040 + 246) / FPS, ml_l, ml_r, gain=0.20)
    add_stereo(out_l, out_r, (2040 + 352) / FPS, c1l, c1r, gain=0.24)
    add_stereo(out_l, out_r, (2040 + 420) / FPS, cl, cr, gain=0.25)
    ok_l, ok_r = synth_chime_chord([72, 79], dur_sec=0.85)
    add_stereo(out_l, out_r, (2040 + 448) / FPS, ok_l, ok_r, gain=0.22)
    add_stereo(out_l, out_r, (2040 + 506) / FPS, th_l, th_r, gain=0.26)
    sv_l, sv_r = synth_chime_chord([64, 71, 76, 83], dur_sec=1.35)
    add_stereo(out_l, out_r, (2040 + 510) / FPS, sv_l, sv_r, gain=0.24)
    add_stereo(out_l, out_r, 2622 / FPS, wl_up, wr_up, gain=0.15)

    # --- Scene 6: Hero AI Task Assistant (2640-3480) ---
    add_stereo(out_l, out_r, (2640 + 78) / FPS, cl, cr, gain=0.28)
    ai_l, ai_r = synth_chime_chord([69, 72, 76, 83], dur_sec=1.45)
    add_stereo(out_l, out_r, (2640 + 92) / FPS, ai_l, ai_r, gain=0.24)
    # 3 live streaming reasoning step plucks (frames 170, 224, 280)
    for step_f, midi_note, pan in [(170, 74, 0.35), (224, 77, 0.5), (280, 81, 0.65)]:
        rl, rr = synth_indigo_pluck(midi_note, dur_sec=0.35, pan=pan)
        add_stereo(out_l, out_r, (2640 + step_f) / FPS, rl, rr, gain=0.18)
    # Reasoning complete ping + diff card reveal
    rd_l, rd_r = synth_chime_chord([76, 83], dur_sec=0.75)
    add_stereo(out_l, out_r, (2640 + 338) / FPS, rd_l, rd_r, gain=0.20)
    add_stereo(out_l, out_r, (2640 + 370) / FPS, wl_dn, wr_dn, gain=0.14)
    # Apply Selected click + heroic emerald confirmation chord
    add_stereo(out_l, out_r, (2640 + 674) / FPS, th_l, th_r, gain=0.28)
    app_l, app_r = synth_chime_chord([60, 67, 72, 76, 79], dur_sec=1.7)
    add_stereo(out_l, out_r, (2640 + 680) / FPS, app_l, app_r, gain=0.29)

    # --- Scene 7: Notifications, Security & V2 Suite Fan (3480-3960) ---
    bell_l, bell_r = synth_chime_chord([81, 88], dur_sec=0.75)
    add_stereo(out_l, out_r, (3480 + 16) / FPS, bell_l, bell_r, gain=0.22)
    add_stereo(out_l, out_r, (3480 + 168) / FPS, th_l, th_r, gain=0.26)
    add_stereo(out_l, out_r, (3480 + 168) / FPS, cl, cr, gain=0.20)
    add_stereo(out_l, out_r, (3480 + 322) / FPS, wl_up, wr_up, gain=0.18)
    s2l, s2r = synth_indigo_pluck(83, dur_sec=0.45, pan=0.5)
    add_stereo(out_l, out_r, (3480 + 328) / FPS, s2l, s2r, gain=0.22)

    # --- Scene 8: Cinematic Obsidian Outro (3960-4440) ---
    sd_l, sd_r = synth_sub_drop(3.2)
    add_stereo(out_l, out_r, 66.0, sd_l, sd_r, gain=0.32)
    fin_l, fin_r = synth_chime_chord([69, 76, 81, 88], dur_sec=3.8)
    add_stereo(out_l, out_r, (3960 + 50) / FPS, fin_l, fin_r, gain=0.25)
    sp_l, sp_r = synth_indigo_pluck(93, dur_sec=1.4, pan=0.5)
    add_stereo(out_l, out_r, (3960 + 124) / FPS, sp_l, sp_r, gain=0.14)

    # Master fade-in (0.2s) and smooth tail fade-out (71.2s -> 74.0s)
    fade_in_n = int(0.2 * SR)
    out_l[:fade_in_n] *= np.linspace(0, 1, fade_in_n)
    out_r[:fade_in_n] *= np.linspace(0, 1, fade_in_n)

    fade_out_n = int(2.8 * SR)
    curve = np.cos(np.linspace(0, np.pi / 2, fade_out_n)) ** 1.6
    out_l[-fade_out_n:] *= curve
    out_r[-fade_out_n:] *= curve

    # Soft mastering saturation & normalize to -1.2 dBFS (0.87 peak)
    out_l = np.tanh(out_l * 1.15)
    out_r = np.tanh(out_r * 1.15)
    peak = max(float(np.max(np.abs(out_l))), float(np.max(np.abs(out_r))), 1e-6)
    scale = 0.87 / peak
    out_l *= scale
    out_r *= scale

    interleaved = np.empty((N * 2,), dtype=np.int16)
    interleaved[0::2] = np.clip(out_l * 32767.0, -32768, 32767).astype(np.int16)
    interleaved[1::2] = np.clip(out_r * 32767.0, -32768, 32767).astype(np.int16)

    out_path = os.path.join("release-video", "public", "audio", "flowforge_v2_score.wav")
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    with wave.open(out_path, "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(interleaved.tobytes())

    print(f"Synthesized {out_path} ({DURATION}s stereo 44.1kHz, {os.path.getsize(out_path):,} bytes)")


if __name__ == "__main__":
    main()
