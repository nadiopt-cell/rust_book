"""Проверяет эталонные решения всех модулей через официальный Rust Playground API.

Код берётся ровно таким, каким его увидит веб-учебник: прелюдия с общей
структурой, эталонное решение и скрытые тесты. Запрос повторяет настройки
браузера: edition 2021, debug, tests: true.
"""

from __future__ import annotations

import json
import sys
import urllib.error
import urllib.request

from build_content import build_all

API = "https://play.rust-lang.org/execute"


def run_on_playground(code: str) -> dict:
    """Отправляет код на Playground и возвращает разобранный ответ."""
    payload = json.dumps(
        {
            "channel": "stable",
            "mode": "debug",
            "edition": "2021",
            "crateType": "bin",
            "tests": True,
            "code": code,
            "backtrace": False,
        }
    ).encode("utf-8")
    request = urllib.request.Request(
        API,
        data=payload,
        headers={
            "Content-Type": "application/json",
            "User-Agent": "rustgis-book-selftest",
        },
    )
    with urllib.request.urlopen(request, timeout=120) as response:
        return json.loads(response.read().decode("utf-8"))


def main() -> int:
    modules, _manifest, _glossary = build_all()
    lessons = [
        (module_id, lesson)
        for module_id, payload in modules.items()
        for lesson in payload["lessons"]
    ]
    failed = 0

    for module_id, lesson in lessons:
        label = f"{module_id} / {lesson['id']} ({lesson['title']})"
        code = lesson["task"]["solution"] + "\n\n" + lesson["task"]["tests"]
        print(f"→ {label}: отправляю на Playground…")
        try:
            result = run_on_playground(code)
        except (urllib.error.URLError, TimeoutError) as error:
            print(f"  ОШИБКА СЕТИ: {error}")
            failed += 1
            continue

        stdout = result.get("stdout", "")
        stderr = result.get("stderr", "")
        passed = result.get("success") and "test result: ok" in stdout
        if passed:
            summary = next(
                (line for line in stdout.splitlines() if line.startswith("test result:")),
                "тесты пройдены",
            )
            print(f"  OK: {summary.strip()}")
        else:
            failed += 1
            print("  ПРОВАЛ:")
            for stream in (stdout, stderr):
                if stream.strip():
                    print("  " + stream.strip().replace("\n", "\n  "))

    print()
    if failed:
        print(f"Не прошли проверку: {failed} из {len(lessons)}.")
        return 1
    print(f"Все {len(lessons)} уроков успешно прошли тесты на Playground.")
    return 0


if __name__ == "__main__":
    sys.exit(main())