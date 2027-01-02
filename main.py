# -*- coding: utf-8 -*-
"""帕鲁小助手 —— 本地桌面版入口（pywebview 原生窗口 + Rust 只读解析内核）。
双击运行：自动定位幻兽帕鲁存档并显示帕鲁库、配种规划与图纸出处。
除「检查版本更新 / 更新至最新版本」外全程离线，只读本地 .sav 文件，不修改存档、不上传任何数据。
"""
import ctypes
import hashlib
import json
import os
import re
import subprocess
import sys
import tempfile
import threading
import time
import urllib.error
import urllib.request
import webbrowser
from pathlib import Path

import webview

APP_TITLE = "帕鲁小助手"
APP_VERSION = "v2.26"
RELEASES_API = "https://api.github.com/repos/randomlzj/pal-helper/releases?per_page=10"
RELEASES_PAGE = "https://github.com/randomlzj/pal-helper/releases"
UPDATE_ASSET_NAME = "Pal-helper.exe"
IS_WIN = os.name == "nt"
UPDATE_NOTICE = ""

# 单实例与窗口激活：避免重复打开出多个同名窗口，也让窗口被遮挡/最小化时能被可靠唤起
SINGLE_INSTANCE_MUTEX = "Local\\PalHelper_SingleInstance_v1"
SINGLE_INSTANCE_PROP = "PalHelper.SingleInstance.v1"
_mutex_handle = None


def _acquire_single_instance() -> bool:
    """第一个实例返回 True；已有实例在运行时返回 False。"""
    global _mutex_handle
    if not IS_WIN:
        return True
    try:
        k32 = ctypes.WinDLL("kernel32", use_last_error=True)
        k32.CreateMutexW.argtypes = [ctypes.c_void_p, ctypes.c_bool, ctypes.c_wchar_p]
        k32.CreateMutexW.restype = ctypes.c_void_p
        k32.CloseHandle.argtypes = [ctypes.c_void_p]
        h = k32.CreateMutexW(None, False, SINGLE_INSTANCE_MUTEX)
        if not h:
            return True
        if ctypes.get_last_error() == 183:  # ERROR_ALREADY_EXISTS
            k32.CloseHandle(h)
            return False
        _mutex_handle = h
        return True
    except Exception:
        return True


def _win_window_info(hwnd):
    """返回 (pid, title, class_name, visible, marked)；marked 表示是本版本主窗口。"""
    from ctypes import wintypes
    try:
        u = ctypes.WinDLL("user32", use_last_error=True)
        u.GetWindowThreadProcessId.argtypes = [wintypes.HWND, ctypes.POINTER(wintypes.DWORD)]
        u.GetWindowThreadProcessId.restype = wintypes.DWORD
        u.GetWindowTextW.argtypes = [wintypes.HWND, wintypes.LPWSTR, ctypes.c_int]
        u.GetWindowTextW.restype = ctypes.c_int
        u.GetClassNameW.argtypes = [wintypes.HWND, wintypes.LPWSTR, ctypes.c_int]
        u.GetClassNameW.restype = ctypes.c_int
        u.IsWindowVisible.argtypes = [wintypes.HWND]
        u.IsWindowVisible.restype = wintypes.BOOL
        u.GetPropW.argtypes = [wintypes.HWND, wintypes.LPCWSTR]
        u.GetPropW.restype = wintypes.HANDLE
        pid = wintypes.DWORD(0)
        u.GetWindowThreadProcessId(hwnd, ctypes.byref(pid))
        tb = ctypes.create_unicode_buffer(512)
        u.GetWindowTextW(hwnd, tb, 512)
        cb = ctypes.create_unicode_buffer(256)
        u.GetClassNameW(hwnd, cb, 256)
        marked = bool(u.GetPropW(hwnd, SINGLE_INSTANCE_PROP))
        return int(pid.value), tb.value, cb.value, bool(u.IsWindowVisible(hwnd)), marked
    except Exception:
        return 0, "", "", False, False


def _find_app_window(own_pid=None, marked_only=False):
    """枚举顶层窗口，找到运行中的「帕鲁助手」主窗口句柄。"""
    if not IS_WIN:
        return None
    from ctypes import wintypes
    found = []
    try:
        u = ctypes.WinDLL("user32", use_last_error=True)
        proc_type = ctypes.WINFUNCTYPE(wintypes.BOOL, wintypes.HWND, wintypes.LPARAM)
        u.EnumWindows.argtypes = [proc_type, wintypes.LPARAM]
        u.EnumWindows.restype = wintypes.BOOL

        def _cb(hwnd, _):
            try:
                pid, title, cls, visible, marked = _win_window_info(hwnd)
                if not visible or title not in ("帕鲁小助手", "帕鲁助手") or not cls.startswith("WindowsForms10.Window"):
                    return True
                if own_pid is not None and pid != own_pid:
                    return True
                if marked_only and not marked:
                    return True
                found.append(int(hwnd))
                return False
            except Exception:
                return True

        u.EnumWindows(proc_type(_cb), 0)
    except Exception:
        pass
    return found[0] if found else None


def _force_foreground(hwnd):
    """恢复最小化/被遮挡的窗口并把它切到前台（用于启动和重复打开时唤起）。"""
    if not IS_WIN or not hwnd:
        return
    from ctypes import wintypes
    try:
        u = ctypes.WinDLL("user32", use_last_error=True)
        k32 = ctypes.WinDLL("kernel32", use_last_error=True)
        u.IsWindow.argtypes = [wintypes.HWND]
        u.IsWindow.restype = wintypes.BOOL
        if not u.IsWindow(hwnd):
            return
        u.IsIconic.argtypes = [wintypes.HWND]
        u.IsIconic.restype = wintypes.BOOL
        u.ShowWindow.argtypes = [wintypes.HWND, ctypes.c_int]
        u.ShowWindow.restype = wintypes.BOOL
        u.GetForegroundWindow.restype = wintypes.HWND
        u.SetForegroundWindow.argtypes = [wintypes.HWND]
        u.SetForegroundWindow.restype = wintypes.BOOL
        u.BringWindowToTop.argtypes = [wintypes.HWND]
        u.BringWindowToTop.restype = wintypes.BOOL
        u.SwitchToThisWindow.argtypes = [wintypes.HWND, wintypes.BOOL]
        u.SwitchToThisWindow.restype = None
        u.GetWindowThreadProcessId.argtypes = [wintypes.HWND, ctypes.POINTER(wintypes.DWORD)]
        u.GetWindowThreadProcessId.restype = wintypes.DWORD
        u.AttachThreadInput.argtypes = [wintypes.DWORD, wintypes.DWORD, wintypes.BOOL]
        u.AttachThreadInput.restype = wintypes.BOOL
        k32.GetCurrentThreadId.restype = wintypes.DWORD

        u.ShowWindow(hwnd, 9 if u.IsIconic(hwnd) else 5)  # SW_RESTORE / SW_SHOW
        if u.GetForegroundWindow() != hwnd:
            # 先让系统切换；部分情况下前一个窗口抢焦点，再短暂附加输入线程重试
            u.SwitchToThisWindow(hwnd, True)
            if u.GetForegroundWindow() != hwnd:
                fg = u.GetForegroundWindow()
                cur = k32.GetCurrentThreadId()
                fg_tid = u.GetWindowThreadProcessId(fg, None) if fg else 0
                attached = False
                if fg_tid and fg_tid != cur:
                    attached = bool(u.AttachThreadInput(fg_tid, cur, True))
                try:
                    u.BringWindowToTop(hwnd)
                    u.SetForegroundWindow(hwnd)
                finally:
                    if attached:
                        u.AttachThreadInput(fg_tid, cur, False)
    except Exception:
        pass


def _mark_own_window(hwnd):
    if not IS_WIN or not hwnd:
        return
    from ctypes import wintypes
    try:
        u = ctypes.WinDLL("user32", use_last_error=True)
        u.SetPropW.argtypes = [wintypes.HWND, wintypes.LPCWSTR, wintypes.HANDLE]
        u.SetPropW.restype = wintypes.BOOL
        u.SetPropW(hwnd, SINGLE_INSTANCE_PROP, 1)
    except Exception:
        pass


def _activate_own_window_soon(delay=0.08):
    """在后台线程里把本进程主窗口设为本版本标记并切到前台。"""
    if not IS_WIN:
        return

    def _run():
        time.sleep(delay)
        hwnd = _find_app_window(own_pid=os.getpid())
        if hwnd:
            _mark_own_window(hwnd)
            _force_foreground(hwnd)

    threading.Thread(target=_run, daemon=True).start()


def _activate_existing_instance():
    """已有实例运行时，不新建窗口，而是恢复并切到已有窗口。"""
    if not IS_WIN:
        return
    for _ in range(60):  # 旧实例可能刚启动，主窗口稍晚才创建
        hwnd = _find_app_window(marked_only=True)
        if hwnd:
            _force_foreground(hwnd)
            return
        time.sleep(0.1)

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


def _version_key(tag: str):
    """把 v2.26 / v2.26.1 转成可比较的数字元组。"""
    nums = [int(x) for x in re.findall(r"\d+", str(tag or ""))[:4]]
    return tuple(nums + [0] * (4 - len(nums)))


def _http_json(url: str, timeout: int = 15):
    req = urllib.request.Request(url, headers={
        "User-Agent": f"PalHelper/{APP_VERSION}",
        "Accept": "application/vnd.github+json",
    })
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


def current_exe_path():
    """当前运行的程序文件路径；源码模式下返回 None（不执行自替换）。"""
    if getattr(sys, "frozen", False):
        try:
            return Path(sys.executable).resolve()
        except Exception:
            return Path(sys.executable)
    return None


UPDATER_PS1 = r'''param(
    [int]$WaitPid,
    [string]$Target,
    [string]$Staged,
    [string]$Backup,
    [string]$Notice
)
$ErrorActionPreference = 'Stop'
for ($i = 0; $i -lt 180; $i++) {
    if (-not (Get-Process -Id $WaitPid -ErrorAction SilentlyContinue)) { break }
    Start-Sleep -Milliseconds 250
}
$moved = $false
try {
    if (Test-Path -LiteralPath $Backup) { Remove-Item -LiteralPath $Backup -Force -ErrorAction SilentlyContinue }
    if (-not (Test-Path -LiteralPath $Staged)) { throw 'staged file missing' }
    if (Test-Path -LiteralPath $Target) {
        for ($j = 0; $j -lt 40; $j++) {
            try {
                Move-Item -LiteralPath $Target -Destination $Backup -Force -ErrorAction Stop
                $moved = $true
                break
            } catch {
                Start-Sleep -Milliseconds 250
            }
        }
        if (-not $moved) { throw 'target file is still locked' }
    }
    Move-Item -LiteralPath $Staged -Destination $Target -Force
    if (-not (Test-Path -LiteralPath $Target)) { throw 'replace failed' }
    if ($Notice) {
        Start-Process -FilePath $Target -ArgumentList @('--updated-to', $Notice) | Out-Null
    } else {
        Start-Process -FilePath $Target | Out-Null
    }
    if ($moved -and (Test-Path -LiteralPath $Backup)) { Remove-Item -LiteralPath $Backup -Force -ErrorAction SilentlyContinue }
} catch {
    try {
        if ($moved -and (Test-Path -LiteralPath $Backup)) {
            if (Test-Path -LiteralPath $Target) { Remove-Item -LiteralPath $Target -Force -ErrorAction SilentlyContinue }
            Move-Item -LiteralPath $Backup -Destination $Target -Force
        }
        if (Test-Path -LiteralPath $Target) { Start-Process -FilePath $Target | Out-Null }
    } catch {}
    exit 1
}
'''


class Api:
    def __init__(self):
        self._static = None
        self.current_world = None
        self.cfg = load_config()
        self.update_notice = UPDATE_NOTICE
        self._updates_cache = None
        self._upd_lock = threading.Lock()
        self._upd_state = {
            "state": "idle", "bytes": 0, "total": 0, "percent": 0,
            "version": "", "error": "",
        }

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
        return {
            "worlds": worlds,
            "current": current,
            "static": static,
            "appVersion": APP_VERSION,
            "updateNotice": self.update_notice,
        }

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

    # ---------- 版本检查与程序内更新 ----------
    def check_updates(self):
        try:
            data = _http_json(RELEASES_API)
        except urllib.error.HTTPError as e:
            msg = f"GitHub API 返回 {e.code}"
            try:
                detail = e.read().decode("utf-8", "replace")
                j = json.loads(detail)
                if j.get("message"):
                    msg += f"：{j['message']}"
            except Exception:
                pass
            return {"ok": False, "currentVersion": APP_VERSION, "error": msg}
        except Exception as e:
            return {"ok": False, "currentVersion": APP_VERSION, "error": f"无法连接 GitHub：{e}"}
        try:
            releases = []
            for r in (data or []):
                if r.get("draft"):
                    continue
                assets = r.get("assets") or []
                asset = next((a for a in assets if a.get("name") == UPDATE_ASSET_NAME), None)
                releases.append({
                    "tag": r.get("tag_name") or "",
                    "name": r.get("name") or r.get("tag_name") or "",
                    "date": str(r.get("published_at") or "")[:10],
                    "body": r.get("body") or "",
                    "url": r.get("html_url") or "",
                    "prerelease": bool(r.get("prerelease")),
                    "assetName": asset.get("name") if asset else "",
                    "assetSize": int(asset.get("size") or 0) if asset else 0,
                    "downloadUrl": asset.get("browser_download_url") if asset else "",
                    "digest": (asset.get("digest") or "") if asset else "",
                })
            releases = releases[:3]
            if not releases:
                return {"ok": False, "currentVersion": APP_VERSION, "error": "GitHub 暂无可用的正式版本"}
            latest = releases[0]
            latest_tag = latest.get("tag") or ""
            has_update = _version_key(latest_tag) > _version_key(APP_VERSION)
            self._updates_cache = {"latest": latest}
            return {
                "ok": True,
                "currentVersion": APP_VERSION,
                "latestVersion": latest_tag,
                "hasUpdate": has_update,
                "releases": releases,
            }
        except Exception as e:
            return {"ok": False, "currentVersion": APP_VERSION, "error": f"解析版本信息失败：{e}"}

    def start_update(self):
        if not getattr(sys, "frozen", False):
            return {"ok": False, "error": "当前是源码运行模式，自动替换只在打包后的程序中生效"}
        target = current_exe_path()
        if not target or not target.is_file():
            return {"ok": False, "error": "找不到当前程序文件，无法自动更新"}
        latest = (self._updates_cache or {}).get("latest") or {}
        if not latest:
            return {"ok": False, "error": "请先检查更新"}
        latest_tag = latest.get("tag") or ""
        if _version_key(latest_tag) <= _version_key(APP_VERSION):
            return {"ok": False, "error": "当前已是最新版本"}
        url = latest.get("downloadUrl") or ""
        if not url:
            return {"ok": False, "error": "最新版本没有可用的 Pal-helper.exe 附件"}
        with self._upd_lock:
            if self._upd_state.get("state") == "downloading":
                return {"ok": False, "error": "正在下载更新，请稍候"}
            staged = target.with_name(target.name + ".update")
            try:
                with open(staged, "wb"):
                    pass
            except Exception as e:
                return {"ok": False, "error": f"程序所在目录不可写，无法自动更新：{e}"}
            self._upd_state = {
                "state": "downloading", "bytes": 0,
                "total": int(latest.get("assetSize") or 0), "percent": 0,
                "version": latest_tag, "error": "",
            }
        threading.Thread(target=self._download_update_worker, args=(staged, latest), daemon=True).start()
        return {"ok": True}

    def _download_update_worker(self, staged: Path, latest: dict):
        url = latest.get("downloadUrl") or ""
        version = latest.get("tag") or ""
        try:
            req = urllib.request.Request(url, headers={
                "User-Agent": f"PalHelper/{APP_VERSION}",
                "Accept": "application/octet-stream",
            })
            with urllib.request.urlopen(req, timeout=60) as resp, open(staged, "wb") as f:
                total = int(resp.headers.get("Content-Length") or latest.get("assetSize") or 0)
                if total <= 0:
                    total = int(latest.get("assetSize") or 0)
                sha = hashlib.sha256()
                got = 0
                while True:
                    chunk = resp.read(65536)
                    if not chunk:
                        break
                    f.write(chunk)
                    sha.update(chunk)
                    got += len(chunk)
                    pct = int(got * 100 / total) if total > 0 else 0
                    with self._upd_lock:
                        self._upd_state.update({"bytes": got, "total": total, "percent": min(99, max(0, pct)) if total > 0 else 0})
            expected_size = int(latest.get("assetSize") or 0)
            if expected_size and got != expected_size:
                raise RuntimeError(f"文件大小不符（收到 {got} 字节，应为 {expected_size} 字节）")
            digest = str(latest.get("digest") or "").strip().lower()
            if digest.startswith("sha256:"):
                want = digest[7:]
                if sha.hexdigest().lower() != want:
                    raise RuntimeError("SHA-256 校验失败")
            with self._upd_lock:
                self._upd_state.update({"state": "done", "bytes": got, "total": got, "percent": 100, "error": ""})
        except Exception as e:
            try:
                staged.unlink(missing_ok=True)
            except Exception:
                pass
            with self._upd_lock:
                self._upd_state.update({"state": "error", "error": str(e)})

    def get_update_progress(self):
        with self._upd_lock:
            return dict(self._upd_state)

    def apply_update(self):
        target = current_exe_path()
        if not target or not target.is_file():
            return {"ok": False, "error": "找不到当前程序文件，无法自动更新"}
        with self._upd_lock:
            st = dict(self._upd_state)
        if st.get("state") != "done":
            return {"ok": False, "error": "更新文件尚未下载完成"}
        staged = target.with_name(target.name + ".update")
        if not staged.is_file():
            return {"ok": False, "error": "更新临时文件不存在，请重新下载"}
        backup = target.with_name(target.name + ".bak")
        try:
            tools_dir = Path(tempfile.gettempdir()) / "PalHelperUpdate"
            tools_dir.mkdir(parents=True, exist_ok=True)
            script = tools_dir / "apply_update.ps1"
            script.write_text(UPDATER_PS1, encoding="utf-8-sig")
            flags = 0x08000000 if IS_WIN else 0
            subprocess.Popen(
                [
                    "powershell.exe", "-NoLogo", "-NoProfile", "-ExecutionPolicy", "Bypass",
                    "-WindowStyle", "Hidden", "-File", str(script),
                    "-WaitPid", str(os.getpid()),
                    "-Target", str(target),
                    "-Staged", str(staged),
                    "-Backup", str(backup),
                    "-Notice", str(st.get("version") or APP_VERSION),
                ],
                creationflags=flags, close_fds=True,
            )
        except Exception as e:
            return {"ok": False, "error": f"启动更新程序失败：{e}"}
        with self._upd_lock:
            self._upd_state.update({"state": "applying", "percent": 100})
        threading.Timer(1.2, self._close_for_update).start()
        return {"ok": True}

    @staticmethod
    def _close_for_update():
        try:
            hwnd = _find_app_window(own_pid=os.getpid())
            if hwnd and IS_WIN:
                ctypes.windll.user32.PostMessageW(hwnd, 0x0010, 0, 0)  # WM_CLOSE
                time.sleep(0.3)
        except Exception:
            pass
        try:
            if webview.windows:
                webview.windows[0].destroy()
        except Exception:
            pass

    def open_external(self, url):
        url = str(url or "")
        if not url.startswith("https://github.com/randomlzj/pal-helper"):
            return False
        try:
            webbrowser.open(url)
            return True
        except Exception:
            return False

    def pick_world_folder(self):
        try:
            win = webview.windows[0]
            result = win.create_file_dialog(webview.FOLDER_DIALOG)
        except Exception as e:
            return None
        finally:
            # 文件夹选择框关闭后，确保主窗口回到可激活状态
            _activate_own_window_soon()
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
    global UPDATE_NOTICE
    if "--updated-to" in sys.argv:
        idx = sys.argv.index("--updated-to")
        if idx + 1 < len(sys.argv):
            UPDATE_NOTICE = sys.argv[idx + 1]
    # 只允许一个实例：重复双击时唤起已打开的窗口，避免 Alt+Tab 出现多个同名「帕鲁小助手」
    if not _acquire_single_instance():
        _activate_existing_instance()
        return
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
        window.events.shown += lambda *a, **k: _activate_own_window_soon()
    except Exception:
        pass
    icon_file = WEB_DIR / "icons" / "ui" / "app_icon_chikipi.ico"
    webview.start(gui="edgechromium" if IS_WIN else None, debug=debug, http_server=True, private_mode=False,
                  icon=str(icon_file) if icon_file.is_file() else None)


if __name__ == "__main__":
    main()