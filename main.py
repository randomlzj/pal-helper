# -*- coding: utf-8 -*-
"""帕鲁助手 —— 本地桌面版入口（pywebview 原生窗口 + Rust 只读解析内核）。
双击运行：自动定位幻兽帕鲁存档并显示帕鲁库、配种规划与图纸出处。
全程只读本地 .sav 文件，不修改存档、不联网、不上传任何数据。
"""
import json
import os
import subprocess
import sys
import time
from pathlib import Path

import webview

APP_TITLE = "帕鲁助手"
IS_WIN = os.name == "nt"

# 资源根目录：PyInstaller 解包目录 或 源码 app/ 目录
if getattr(sys, "frozen", False) and hasattr(sys, "_MEIPASS"):
    BASE_DIR = Path(sys._MEIPASS)
else:
    BASE_DIR = Path(__file__).resolve().parent

WEB_DIR = BASE_DIR / "web"  # 源码运行时为 app/web
if not WEB_DIR.is_dir():
    WEB_DIR = BASE_DIR
DUMP_EXE = BASE_DIR / "bin" / ("pal-dump.exe" if IS_WIN else "pal-dump")

CONFIG_DIR = Path(os.environ.get("APPDATA", Path.home())) / "PalHelper"
CONFIG_FILE = CONFIG_DIR / "config.json"


def load_window_pos():
    """读取上次关闭时的窗口左上角坐标；坐标明显无效或不在屏幕内时忽略。"""
    cfg = load_config()
    x, y = cfg.get("winX"), cfg.get("winY")
    if not isinstance(x, (int, float)) or not isinstance(y, (int, float)):
        return None
    if isinstance(x, bool) or isinstance(y, bool):
        return None
    x, y = int(x), int(y)
    if x <= -10000 or y <= -10000 or x > 30000 or y > 30000:
        return None
    if IS_WIN:
        try:
            import ctypes
            u = ctypes.windll.user32
            vx, vy = u.GetSystemMetrics(76), u.GetSystemMetrics(77)
            vw, vh = u.GetSystemMetrics(78), u.GetSystemMetrics(79)
            # 至少顶部标题栏有一小段落在当前虚拟桌面范围内，避免显示器变化后窗口“消失”
            if x + 140 < vx or x > vx + vw - 60 or y + 40 < vy or y > vy + vh - 40:
                return None
        except Exception:
            pass
    return (x, y)


def save_window_pos(win):
    try:
        x, y = int(win.x), int(win.y)
        if x <= -10000 or y <= -10000 or x > 30000 or y > 30000:
            return
        cfg = load_config()
        if cfg.get("winX") == x and cfg.get("winY") == y:
            return
        cfg["winX"] = x
        cfg["winY"] = y
        save_config(cfg)
    except Exception:
        pass


def default_save_root() -> Path:
    if IS_WIN:
        return Path(os.environ.get("LOCALAPPDATA", "")) / "Pal" / "Saved" / "SaveGames"
    return Path.home() / "Pal" / "Saved" / "SaveGames"


def load_config() -> dict:
    try:
        return json.loads(CONFIG_FILE.read_text(encoding="utf-8"))
    except Exception:
        return {}


def save_config(cfg: dict):
    try:
        CONFIG_DIR.mkdir(parents=True, exist_ok=True)
        CONFIG_FILE.write_text(json.dumps(cfg, ensure_ascii=False, indent=2), encoding="utf-8")
    except Exception:
        pass


def _signature(world_dir: Path) -> str:
    """用关键 .sav 的 mtime_ns + size 作为存档变化指纹"""
    bits = []
    targets = [world_dir / "Level.sav", world_dir / "LevelMeta.sav", world_dir.parent / "GlobalPalStorage.sav"]
    players = world_dir / "Players"
    if players.is_dir():
        try:
            targets.extend(sorted(p for p in players.iterdir() if p.suffix.lower() == ".sav" and not p.name.lower().endswith("_dps.sav")))
        except OSError:
            pass
    for p in targets:
        try:
            st = p.stat()
            bits.append(f"{p.name}:{st.st_mtime_ns}:{st.st_size}")
        except OSError:
            continue
    return "|".join(bits)


def detect_worlds() -> list:
    root = default_save_root()
    worlds = []
    if not root.is_dir():
        return worlds
    try:
        candidates = list(root.rglob("Level.sav"))
    except OSError:
        candidates = []
    for lvl in candidates:
        rel = lvl.relative_to(root)
        parts = [p.lower() for p in rel.parts[:-1]]
        if not parts or len(parts) > 2:
            continue
        if any(p in ("backup", "palworld-pal-editor-backup") for p in parts):
            continue
        d = lvl.parent
        try:
            st = lvl.stat()
        except OSError:
            continue
        worlds.append({
            "path": str(d),
            "label": " / ".join(rel.parts[:-1]) or d.name,
            "mtime": st.st_mtime,
            "mtimeText": time.strftime("%m-%d %H:%M", time.localtime(st.st_mtime)),
            "size": st.st_size,
        })
    worlds.sort(key=lambda w: w["mtime"], reverse=True)
    # 同一世界内容不同目录（如手动备份副本）都保留，让用户自己选
    return worlds


class Api:
    def __init__(self):
        self._static = None
        self.current_world = None
        self.cfg = load_config()

    # ---------- 静态数据 ----------
    def _load_static(self):
        if self._static is None:
            data = WEB_DIR / "data"
            def read_opt(name):
                try:
                    return json.loads((data / name).read_text(encoding="utf-8"))
                except Exception:
                    return None
            self._static = {
                "game": json.loads((data / "game.json").read_text(encoding="utf-8")),
                "blueprints": json.loads((data / "blueprints.json").read_text(encoding="utf-8")),
                "items": read_opt("items.json"),
                "manifest": json.loads((data / "manifest.json").read_text(encoding="utf-8")),
                "habitats": read_opt("habitats.json"),
                "mapMarkers": read_opt("map_markers.json"),
                "drops": read_opt("paldex_drops.json"),
            }
        return self._static

    def bootstrap(self):
        static = self._load_static()
        worlds = detect_worlds()
        last = self.cfg.get("lastWorld")
        current = None
        if last and any(w["path"] == last for w in worlds):
            current = last
        elif worlds:
            current = worlds[0]["path"]
        self.current_world = current
        return {"worlds": worlds, "current": current, "static": static}

    # ---------- 存档解析 ----------
    def load_save(self, world_path=None):
        path = Path(world_path or self.current_world or "")
        if not (path / "Level.sav").is_file():
            return {"ok": False, "error": f"该目录下没有 Level.sav：{path}"}
        t0 = time.time()
        try:
            kwargs = {}
            if IS_WIN:
                kwargs["creationflags"] = 0x08000000  # CREATE_NO_WINDOW
            cp = subprocess.run(
                [str(DUMP_EXE), str(path)],
                capture_output=True, timeout=120, **kwargs,
            )
        except Exception as e:
            return {"ok": False, "error": f"调用解析内核失败：{e}"}
        if cp.returncode != 0:
            err = cp.stderr.decode("utf-8", "replace").strip()
            return {"ok": False, "error": err or f"解析内核退出码 {cp.returncode}"}
        try:
            save = json.loads(cp.stdout.decode("utf-8"))
        except Exception as e:
            return {"ok": False, "error": f"解析结果不是合法 JSON：{e}"}
        self.current_world = str(path)
        self.cfg["lastWorld"] = str(path)
        save_config(self.cfg)
        return {
            "ok": True,
            "path": str(path),
            "save": save,
            "signature": _signature(path),
            "totalMs": int((time.time() - t0) * 1000),
        }

    def get_signature(self, world_path=None):
        path = Path(world_path or self.current_world or "")
        if not path.is_dir():
            return ""
        return _signature(path)

    def pick_world_folder(self):
        try:
            win = webview.windows[0]
            result = win.create_file_dialog(webview.FOLDER_DIALOG)
        except Exception as e:
            return None
        if not result:
            return None
        p = Path(result[0] if isinstance(result, (list, tuple)) else result)
        if (p / "Level.sav").is_file():
            return str(p)
        # 用户可能选了上一级 SaveGames 目录：找最新世界
        worlds = []
        for lvl in p.glob("*/Level.sav"):
            worlds.append(lvl.parent)
        for lvl in p.glob("Level.sav"):
            worlds.append(lvl.parent)
        if worlds:
            worlds.sort(key=lambda d: (d / "Level.sav").stat().st_mtime, reverse=True)
            return str(worlds[0])
        return None


def main():
    api = Api()
    index = WEB_DIR / "index.html"
    debug = "--debug" in sys.argv
    win_kwargs = dict(
        width=1480,
        height=940,
        min_size=(1180, 720),
        background_color="#0c0f14",
        text_select=False,
    )
    pos = load_window_pos()
    if pos:
        win_kwargs["x"], win_kwargs["y"] = pos
    window = webview.create_window(
        APP_TITLE,
        url=str(index),
        js_api=api,
        **win_kwargs,
    )
    # 关闭前记住窗口位置，下次启动直接回到上次所在的位置
    try:
        window.events.closing += lambda *a, **k: save_window_pos(window)
    except Exception:
        pass
    icon_file = WEB_DIR / "icons" / "ui" / "app_icon_chikipi.ico"
    webview.start(gui="edgechromium" if IS_WIN else None, debug=debug, http_server=True, private_mode=False,
                  icon=str(icon_file) if icon_file.is_file() else None)


if __name__ == "__main__":
    main()