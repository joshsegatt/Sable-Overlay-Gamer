"""Janelas do Framelode. Uso: hud [foto.png] | app PID | bandeja PID ITEM (1 abrir, 2 HUD, 3 sair)"""
import ctypes, json, sys, time
from ctypes import wintypes as w

u = ctypes.windll.user32
u.SetProcessDpiAwarenessContext(ctypes.c_void_p(-4))
for call in (u.PostMessageW, u.SendMessageW):
    call.argtypes = [w.HWND, w.UINT, w.WPARAM, w.LPARAM]
u.SendMessageW.restype = ctypes.c_ssize_t
u.GetMenuState.argtypes = [w.HMENU, w.UINT, w.UINT]
u.IsWindowVisible.argtypes = [w.HWND]
CALLBACK = ctypes.WINFUNCTYPE(ctypes.c_bool, w.HWND, w.LPARAM)
TRAY, RIGHT_DOWN, KEY_DOWN, DOWN, ENTER = 6002, 0x204, 0x100, 0x28, 0x0D
GET_MENU, BY_POSITION, HIGHLIGHTED = 0x1E1, 0x400, 0x80


def windows():
    found = []

    def each(h, _):
        pid, cls, title = w.DWORD(), ctypes.create_unicode_buffer(99), ctypes.create_unicode_buffer(99)
        u.GetWindowThreadProcessId(h, ctypes.byref(pid))
        u.GetClassNameW(h, cls, 99)
        u.GetWindowTextW(h, title, 99)
        found.append((h, pid.value, cls.value, title.value))
        return True

    u.EnumWindows(CALLBACK(each), 0)
    return found


what = sys.argv[1]
if what == "hud":
    h = next((x[0] for x in windows() if x[2] == "FramelodeOverlay"), None)
    rect = None
    if h:
        r = w.RECT()
        u.GetWindowRect(w.HWND(h), ctypes.byref(r))
        rect = [r.left, r.top, r.right, r.bottom]
        if len(sys.argv) > 2:
            from PIL import ImageGrab
            ImageGrab.grab(tuple(rect), all_screens=True).save(sys.argv[2])
    print(json.dumps(rect))
elif what == "app":
    print(json.dumps(any(p == int(sys.argv[2]) and t == "Framelode" and u.IsWindowVisible(h) for h, p, _, t in windows())))
else:
    pid, item = int(sys.argv[2]), int(sys.argv[3]) - 1
    h = next(x[0] for x in windows() if x[1] == pid and x[2] == "tray_icon_app")
    u.PostMessageW(h, TRAY, 1, RIGHT_DOWN)
    time.sleep(0.7)

    def highlighted():
        popup = next(x[0] for x in windows() if x[1] == pid and x[2] == "#32768" and u.IsWindowVisible(x[0]))
        return u.GetMenuState(u.SendMessageW(popup, GET_MENU, 0, 0), item, BY_POSITION) & HIGHLIGHTED

    # O mouse parado sobre o menu também destaca itens: só confirma com o certo marcado.
    for _ in range(12):
        if highlighted():
            break
        u.PostMessageW(h, KEY_DOWN, DOWN, 0)
        time.sleep(0.1)
    else:
        sys.exit("o item da bandeja nunca ficou marcado; o mouse está sobre o menu?")
    u.PostMessageW(h, KEY_DOWN, ENTER, 0)
    print("null")
