import socketio
import vlc
import time
import urllib.request
import tkinter as tk
from threading import Thread

# =========================
# CONFIG
# =========================
SERVER_URL = "https://solboard-1.onrender.com"  # ✅ NO :3000

# =========================
# LOADING SCREEN (Tkinter)
# =========================
class LoadingScreen:
    def __init__(self):
        self.root = tk.Tk()
        self.root.attributes("-fullscreen", True)
        self.root.configure(bg="#121212")
        self.root.overrideredirect(True)

        container = tk.Frame(self.root, bg="#121212")
        container.place(relx=0.5, rely=0.5, anchor="center")

        self.message_label = tk.Label(
            container,
            text="Starting...",
            font=("Arial", 32, "bold"),
            fg="#1DB954",
            bg="#121212"
        )
        self.message_label.pack(pady=20)

        self.dots_label = tk.Label(
            container,
            text="",
            font=("Arial", 48),
            fg="#ffffff",
            bg="#121212"
        )
        self.dots_label.pack()

        self.running = True
        self.animate_dots()

    def animate_dots(self):
        if not self.running:
            return
        dots = self.dots_label.cget("text")
        self.dots_label.config(text="" if len(dots) >= 3 else dots + "●")
        self.root.after(500, self.animate_dots)

    def update(self, text):
        self.root.after(0, lambda: self.message_label.config(text=text))

    def hide(self):
        self.running = False
        self.root.after(0, self.root.destroy)

# =========================
# INIT UI (MAIN THREAD)
# =========================
loader = LoadingScreen()

# =========================
# VLC PLAYER
# =========================
vlc_instance = vlc.Instance("--fullscreen", "--quiet")
player = vlc_instance.media_player_new()

def play_video(url):
    loader.update("Loading video")

    try:
        urllib.request.urlopen(url, timeout=10)
    except Exception:
        loader.update("Video unreachable")
        time.sleep(2)
        return

    media = vlc_instance.media_new(url)
    player.set_media(media)
    player.play()

    for _ in range(50):
        if player.get_state() == vlc.State.Playing:
            loader.hide()
            player.set_fullscreen(True)
            return
        time.sleep(0.1)

    loader.update("Playback failed")
    time.sleep(2)

# =========================
# SOCKET.IO CLIENT
# =========================
sio = socketio.Client(reconnection=True)

@sio.event
def connect():
    loader.update("Connected")

@sio.event
def disconnect():
    loader.update("Disconnected")

@sio.on("cast-video")
def cast_video(data):
    url = data.get("url")
    if url:
        play_video(url)

@sio.on("control")
def control(data):
    action = data.get("action")
    if action == "pause":
        player.pause()
    elif action == "play":
        player.play()
    elif action == "stop":
        player.stop()

# =========================
# CONNECT BACKGROUND THREAD
# =========================
def connect_socket():
    loader.update("Connecting to SolBoard")
    try:
        sio.connect(SERVER_URL)
        sio.wait()
    except Exception:
        loader.update("Connection failed")
        time.sleep(3)
        loader.hide()

Thread(target=connect_socket, daemon=True).start()

# =========================
# START TK LOOP (MAIN)
# =========================
loader.root.mainloop()
