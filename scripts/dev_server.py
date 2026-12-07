"""Локальный сервер учебника: раздаёт web/ и проверяет код через rustc.

Запуск:
    python scripts/dev_server.py

Затем откройте http://127.0.0.1:8787/ — страница сама загрузит контент,
а проверку кода можно переключить на «Локальный сервер». Это офлайн-режим:
интернет не нужен, но должен быть установлен Rust (`rustc`).

Сервер слушает только 127.0.0.1 и выполняет присланный код на вашей машине.
Не выставляйте его в сеть.
"""

from __future__ import annotations

import argparse
import json
import mimetypes
import os
import shutil
import subprocess
import sys
import tempfile
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WEB_DIR = ROOT / "web"
WORK_DIR = ROOT / "tmp" / "local_runner"

MAX_REQUEST_BYTES = 200_000
COMPILE_TIMEOUT = 120
RUN_TIMEOUT = 30
COMPILE_LOCK = threading.Lock()

MIME_TYPES = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".ico": "image/x-icon",
}


def find_rustc() -> str | None:
    """Ищет rustc в PATH, затем в стандартном каталоге rustup."""
    found = shutil.which("rustc")
    if found:
        return found
    name = "rustc.exe" if os.name == "nt" else "rustc"
    candidate = Path.home() / ".cargo" / "bin" / name
    return str(candidate) if candidate.exists() else None


def run_code(code: str) -> dict:
    """Компилирует код как тестовый крейт и запускает тесты."""
    rustc = find_rustc()
    if not rustc:
        return {
            "success": False,
            "stdout": "",
            "stderr": (
                "rustc не найден. Установите Rust (https://rustup.rs) "
                "или вернитесь к проверке через Rust Playground."
            ),
        }

    WORK_DIR.mkdir(parents=True, exist_ok=True)
    creationflags = getattr(subprocess, "CREATE_NO_WINDOW", 0) if os.name == "nt" else 0

    with COMPILE_LOCK:
        workdir = Path(tempfile.mkdtemp(prefix="run_", dir=WORK_DIR))
        source = workdir / "main.rs"
        binary = workdir / ("tests.exe" if os.name == "nt" else "tests")
        source.write_text(code, encoding="utf-8")

        try:
            compiled = subprocess.run(
                [rustc, "--edition", "2021", "--test", str(source), "-o", str(binary)],
                capture_output=True,
                text=True,
                encoding="utf-8",
                errors="replace",
                timeout=COMPILE_TIMEOUT,
                creationflags=creationflags,
            )
            if compiled.returncode != 0:
                return {
                    "success": False,
                    "stdout": compiled.stdout,
                    "stderr": compiled.stderr or "Не удалось скомпилировать код.",
                }

            completed = subprocess.run(
                [str(binary)],
                capture_output=True,
                text=True,
                encoding="utf-8",
                errors="replace",
                timeout=RUN_TIMEOUT,
                cwd=str(workdir),
                creationflags=creationflags,
            )
            return {
                "success": completed.returncode == 0,
                "stdout": completed.stdout,
                "stderr": completed.stderr,
            }
        except subprocess.TimeoutExpired:
            return {
                "success": False,
                "stdout": "",
                "stderr": "Превышено время компиляции или выполнения (120 / 30 секунд).",
            }
        finally:
            shutil.rmtree(workdir, ignore_errors=True)


class Handler(BaseHTTPRequestHandler):
    server_version = "RustGISBook/1.0"

    def end_headers(self) -> None:
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def send_json(self, status: int, payload: dict) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def send_text(self, status: int, text: str) -> None:
        body = text.encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "text/plain; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def serve_file(self, path: Path) -> None:
        try:
            data = path.read_bytes()
        except OSError:
            self.send_text(404, "Файл не найден")
            return
        content_type = MIME_TYPES.get(path.suffix.lower()) or mimetypes.guess_type(path.name)[0] or "application/octet-stream"
        self.send_response(200)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_OPTIONS(self) -> None:  # noqa: N802
        self.send_response(204)
        self.send_header("Content-Length", "0")
        self.end_headers()

    def do_GET(self) -> None:  # noqa: N802
        if self.path == "/health":
            self.send_json(200, {"status": "ok", "rustc": bool(find_rustc())})
            return

        raw_path = self.path.split("?", 1)[0].split("#", 1)[0]
        if raw_path in ("", "/"):
            target = WEB_DIR / "index.html"
        else:
            target = (WEB_DIR / raw_path.lstrip("/")).resolve()
            try:
                target.relative_to(WEB_DIR.resolve())
            except ValueError:
                self.send_text(403, "Доступ запрещён")
                return
            if target.is_dir():
                target = target / "index.html"

        if not target.is_file():
            self.send_text(404, "Файл не найден")
            return
        self.serve_file(target)

    def do_POST(self) -> None:  # noqa: N802
        if self.path != "/execute":
            self.send_text(404, "Неизвестный маршрут")
            return

        try:
            length = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            length = 0
        if length <= 0 or length > MAX_REQUEST_BYTES:
            self.send_json(413, {"success": False, "stdout": "", "stderr": "Некорректный размер запроса."})
            return

        try:
            payload = json.loads(self.rfile.read(length).decode("utf-8"))
            code = payload.get("code")
            if not isinstance(code, str) or not code.strip():
                raise ValueError("поле code пустое")
        except (ValueError, UnicodeDecodeError) as error:
            self.send_json(400, {"success": False, "stdout": "", "stderr": f"Некорректный запрос: {error}"})
            return

        result = run_code(code)
        self.send_json(200, result)

    def log_message(self, format: str, *args) -> None:  # noqa: A002
        sys.stderr.write("  %s\n" % (format % args))


def main() -> int:
    parser = argparse.ArgumentParser(description="Локальный сервер учебника Rust и RustGIS.")
    parser.add_argument("--host", default="127.0.0.1", help="адрес прослушивания (по умолчанию 127.0.0.1)")
    parser.add_argument("--port", type=int, default=8787, help="порт (по умолчанию 8787)")
    args = parser.parse_args()

    rustc = find_rustc()
    server = ThreadingHTTPServer((args.host, args.port), Handler)

    print("Учебник «Rust и RustGIS с нуля»")
    print(f"  страница:  http://{args.host}:{args.port}/")
    print(f"  проверка:  http://{args.host}:{args.port}/execute")
    print(f"  rustc:     {rustc or 'не найден — локальная проверка недоступна'}")
    print("Остановить: Ctrl+C")

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nСервер остановлен.")
    finally:
        server.server_close()
    return 0


if __name__ == "__main__":
    sys.exit(main())