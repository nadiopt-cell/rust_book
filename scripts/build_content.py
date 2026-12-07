"""Собирает контент веб-учебника из TOML-источников и Rust-крейтов.

Для каждого content_source/module_*.toml создаётся
web/content/<module_id>.json, плюс общий манифест web/content/manifest.json
со списком модулей.

Теория, подсказки и разборы берутся из TOML. Стартовый код — из
crates/<crate>/src/, скрытые тесты и эталонные решения — из
crates/<crate>/solutions/. Поэтому код в браузере и код, который проверяет
`cargo test`, физически один и тот же.

Запуск:
    python scripts/build_content.py          # пересобрать всё
    python scripts/build_content.py --check  # проверить, что JSON актуален
"""

from __future__ import annotations

import json
import re
import sys
import tomllib
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CRATES = ROOT / "crates"
SOURCE_DIR = ROOT / "content_source"
TARGET_DIR = ROOT / "web" / "content"
MANIFEST = TARGET_DIR / "manifest.json"
GLOSSARY_SOURCE = SOURCE_DIR / "glossary.toml"
GLOSSARY_TARGET = TARGET_DIR / "glossary.json"
TESTS_MARKER = "#[cfg(test)]"
TEST_FN = re.compile(r"#\[test\]\s*fn\s+(\w+)")


def read_text(path: Path) -> str:
    return path.read_text(encoding="utf-8")


def strip_crate_imports(code: str) -> str:
    """Убирает `use crate::...` — в Playground нет модулей крейта."""
    lines = [line for line in code.splitlines() if not line.startswith("use crate::")]
    return "\n".join(lines).strip()


def comment_out_inner_docs(code: str) -> str:
    """`//!` допустим только в начале модуля, в Playground — нет."""
    return "\n".join("//" + line[3:] if line.startswith("//!") else line for line in code.splitlines())


def split_solution(code: str) -> tuple[str, str]:
    """Делит файл решения на сам код и модуль тестов."""
    lines = code.splitlines()
    for index, line in enumerate(lines):
        if line.startswith(TESTS_MARKER):
            return "\n".join(lines[:index]).strip(), "\n".join(lines[index:]).strip()
    raise ValueError("В файле решения не найден блок #[cfg(test)]")


def join_parts(*parts: str) -> str:
    return "\n\n".join(part.strip() for part in parts if part and part.strip())


def build_lesson(lesson: dict, crate_dir: Path) -> dict:
    source = lesson["source"]
    starter_path = crate_dir / "src" / f"{source}.rs"
    solution_path = crate_dir / "solutions" / f"{source}.rs"
    for path in (starter_path, solution_path):
        if not path.is_file():
            raise FileNotFoundError(f"Не найден файл урока: {path}")

    starter = comment_out_inner_docs(strip_crate_imports(read_text(starter_path)))
    solution_code, tests = split_solution(read_text(solution_path))
    solution_code = comment_out_inner_docs(strip_crate_imports(solution_code))
    prelude = lesson.get("prelude", "").strip()

    labels = lesson["task"].get("test_labels", {})
    test_names = set(TEST_FN.findall(tests))
    if test_names != set(labels):
        raise ValueError(
            f"{source}: набор тестов и test_labels расходятся. "
            f"Тесты: {sorted(test_names)}, подписи: {sorted(labels)}"
        )

    hints = [hint["text"] for hint in lesson["hint"]]
    if len(hints) != 3:
        raise ValueError(f"{source}: ожидалось ровно три подсказки")
    if len(lesson.get("comparison", [])) < 2:
        raise ValueError(f"{source}: нужно минимум два блока «Python vs Rust»")

    return {
        "id": lesson["id"],
        "source": source,
        "number": lesson["number"],
        "title": lesson["title"],
        "subtitle": lesson["subtitle"],
        "duration": lesson["duration"],
        "theory": lesson["theory"].strip(),
        "comparisons": [
            {
                "title": item["title"],
                "python": item["python"].strip(),
                "rust": item["rust"].strip(),
                "why": item["why"].strip(),
            }
            for item in lesson.get("comparison", [])
        ],
        "hints": [hint.strip() for hint in hints],
        "prelude": prelude,
        "task": {
            "summary": lesson["task"]["summary"].strip(),
            "starter": join_parts(prelude, starter),
            "tests": tests,
            "solution": join_parts(prelude, solution_code),
            "solution_note": lesson["task"]["solution_note"].strip(),
            "test_labels": labels,
        },
    }


def build_module(path: Path) -> dict:
    data = tomllib.loads(read_text(path))
    module = data["module"]
    crate_dir = CRATES / module["crate"]
    lessons = [build_lesson(lesson, crate_dir) for lesson in data["lesson"]]

    numbers = [lesson["number"] for lesson in lessons]
    if numbers != list(range(1, len(lessons) + 1)):
        raise ValueError(f"{path.name}: номера уроков идут не по порядку: {numbers}")

    return {
        "module": {
            "id": module["id"],
            "number": module["number"],
            "title": module["title"],
            "short_title": module.get("short_title", f"Модуль {module['number']}"),
            "crate": module["crate"],
            "description": module.get("description", ""),
        },
        "lessons": lessons,
    }


def build_glossary(modules: dict[str, dict]) -> dict:
    if not GLOSSARY_SOURCE.is_file():
        return {"title": "Словарь терминов", "subtitle": "", "categories": [], "terms": []}

    data = tomllib.loads(read_text(GLOSSARY_SOURCE))
    meta = data.get("glossary", {})
    categories = meta.get("categories", [])

    labels: dict[str, str] = {}
    for module_id, payload in modules.items():
        module = payload["module"]
        for lesson in payload["lessons"]:
            labels[f"{module_id}/{lesson['id']}"] = f"Модуль {module['number']} · {lesson['title']}"

    terms = []
    seen = set()
    for term in data.get("term", []):
        name = term["name"].strip()
        if name.casefold() in seen:
            raise ValueError(f"glossary: термин «{name}» повторяется")
        seen.add(name.casefold())

        category = term["category"]
        if categories and category not in categories:
            raise ValueError(f"glossary: неизвестная категория «{category}» у термина «{name}»")

        lesson = term.get("lesson", "").strip()
        if lesson and lesson not in labels:
            raise ValueError(f"glossary: у термина «{name}» неизвестный урок {lesson}")

        terms.append(
            {
                "name": name,
                "aliases": [alias.strip() for alias in term.get("aliases", [])],
                "category": category,
                "definition": term["definition"].strip(),
                "lesson": lesson,
                "lesson_label": labels.get(lesson, ""),
            }
        )

    order = {category: index for index, category in enumerate(categories)}
    terms.sort(key=lambda item: (order.get(item["category"], 999), item["name"].casefold()))

    return {
        "title": meta.get("title", "Словарь терминов"),
        "subtitle": meta.get("subtitle", ""),
        "categories": categories,
        "terms": terms,
    }


def build_all() -> tuple[dict[str, dict], dict, dict]:
    sources = sorted(SOURCE_DIR.glob("module_*.toml"))
    if not sources:
        raise FileNotFoundError(f"В {SOURCE_DIR} нет файлов module_*.toml")

    modules: dict[str, dict] = {}
    manifest: list[dict] = []

    for path in sources:
        payload = build_module(path)
        module_id = payload["module"]["id"]
        if module_id in modules:
            raise ValueError(f"Модуль {module_id} объявлен дважды")
        modules[module_id] = payload
        manifest.append(
            {
                "id": module_id,
                "number": payload["module"]["number"],
                "title": payload["module"]["title"],
                "short_title": payload["module"]["short_title"],
                "crate": payload["module"]["crate"],
                "file": f"{module_id}.json",
                "lesson_count": len(payload["lessons"]),
            }
        )

    manifest.sort(key=lambda item: item["number"])
    numbers = [item["number"] for item in manifest]
    if len(set(numbers)) != len(numbers):
        raise ValueError(f"Номера модулей повторяются: {numbers}")

    glossary = build_glossary(modules)
    return modules, {"modules": manifest}, glossary


def render(payload: dict) -> str:
    return json.dumps(payload, ensure_ascii=False, indent=2) + "\n"


def write_all(modules: dict[str, dict], manifest: dict, glossary: dict) -> None:
    TARGET_DIR.mkdir(parents=True, exist_ok=True)
    for module_id, payload in modules.items():
        (TARGET_DIR / f"{module_id}.json").write_text(render(payload), encoding="utf-8", newline="\n")
    MANIFEST.write_text(render(manifest), encoding="utf-8", newline="\n")
    GLOSSARY_TARGET.write_text(render(glossary), encoding="utf-8", newline="\n")


def main(argv: list[str]) -> int:
    modules, manifest, glossary = build_all()
    check_only = "--check" in argv

    if check_only:
        stale = []
        if not MANIFEST.exists() or MANIFEST.read_text(encoding="utf-8") != render(manifest):
            stale.append(MANIFEST.name)
        if not GLOSSARY_TARGET.exists() or GLOSSARY_TARGET.read_text(encoding="utf-8") != render(glossary):
            stale.append(GLOSSARY_TARGET.name)
        for module_id, payload in modules.items():
            target = TARGET_DIR / f"{module_id}.json"
            if not target.exists() or target.read_text(encoding="utf-8") != render(payload):
                stale.append(target.name)
        if stale:
            print("Устарели файлы: " + ", ".join(stale))
            print("Запустите python scripts/build_content.py")
            return 1
        print(f"Контент актуален: модулей {len(modules)}, терминов {len(glossary['terms'])}.")
        return 0

    write_all(modules, manifest, glossary)
    for module_id, payload in modules.items():
        tests = sum(len(lesson["task"]["test_labels"]) for lesson in payload["lessons"])
        print(f"{module_id}: уроков {len(payload['lessons'])}, тестов {tests}")
    print(f"Словарь: терминов {len(glossary['terms'])}")
    print(f"Записано: {TARGET_DIR.relative_to(ROOT)} (модули + manifest.json + glossary.json)")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))