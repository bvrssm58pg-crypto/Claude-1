"""
Ark Survival Evolved - Auto "F" Clicker on Screen Shake
Detects screen shake by comparing consecutive frames and presses F.

Requirements:
    pip install mss numpy pynput Pillow

Usage:
    python ark_clicker.py

Controls:
    F9  - Toggle bot on/off
    F10 - Quit
"""

import time
import threading
import sys
import numpy as np

try:
    import mss
    import mss.tools
except ImportError:
    sys.exit("Missing dependency: pip install mss")

try:
    from PIL import Image
except ImportError:
    sys.exit("Missing dependency: pip install Pillow")

try:
    from pynput import keyboard
    from pynput.keyboard import Key, Controller
except ImportError:
    sys.exit("Missing dependency: pip install pynput")

# ── Configuration ─────────────────────────────────────────────────────────────
# Shake sensitivity: lower = more sensitive (try 4–12 to tune)
SHAKE_THRESHOLD = 6.0

# Seconds to wait before pressing F again after a trigger
COOLDOWN_SECONDS = 0.8

# Frames per second for screen capture (higher = more responsive, more CPU)
CAPTURE_FPS = 30

# Region to sample for shake detection (None = full screen).
# Set to (left, top, width, height) to target just the game window area.
# Example: REGION = (0, 0, 1920, 1080)
REGION = None
# ─────────────────────────────────────────────────────────────────────────────

kb = Controller()
running = True
bot_active = True
last_press = 0.0
lock = threading.Lock()


def press_f():
    global last_press
    now = time.monotonic()
    with lock:
        if now - last_press < COOLDOWN_SECONDS:
            return
        last_press = now
    kb.press("f")
    time.sleep(0.05)
    kb.release("f")
    print(f"[{time.strftime('%H:%M:%S')}] F pressed")


def capture_frame(sct, monitor):
    shot = sct.grab(monitor)
    img = np.frombuffer(shot.rgb, dtype=np.uint8).reshape(shot.height, shot.width, 3)
    # Downsample to reduce CPU: take every 4th pixel in both axes
    return img[::4, ::4].astype(np.float32)


def detection_loop():
    global bot_active, running
    delay = 1.0 / CAPTURE_FPS

    with mss.mss() as sct:
        # Pick monitor: use primary (index 1); index 0 is the virtual full-desktop
        monitors = sct.monitors
        if REGION:
            monitor = {"top": REGION[1], "left": REGION[0],
                       "width": REGION[2], "height": REGION[3]}
        else:
            monitor = monitors[1]  # primary monitor

        prev_frame = capture_frame(sct, monitor)

        print("Bot started. F9 = toggle on/off  |  F10 = quit")
        print(f"Monitoring: {monitor['width']}x{monitor['height']} "
              f"@ {CAPTURE_FPS} fps  |  threshold={SHAKE_THRESHOLD}")

        while running:
            time.sleep(delay)

            curr_frame = capture_frame(sct, monitor)
            if bot_active:
                diff = np.mean(np.abs(curr_frame - prev_frame))
                if diff > SHAKE_THRESHOLD:
                    press_f()

            prev_frame = curr_frame


def on_press(key):
    global bot_active, running

    if key == Key.f9:
        bot_active = not bot_active
        state = "ON" if bot_active else "OFF"
        print(f"Bot toggled: {state}")

    elif key == Key.f10:
        print("Quitting...")
        running = False
        # Stop the listener
        return False


def main():
    listener = keyboard.Listener(on_press=on_press)
    listener.start()

    try:
        detection_loop()
    except KeyboardInterrupt:
        pass
    finally:
        listener.stop()
        print("Bot stopped.")


if __name__ == "__main__":
    main()
