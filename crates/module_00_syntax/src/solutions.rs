//! Эталонные решения уроков Модуля 0 вместе с модульными тестами.
//!
//! Файлы подключаются напрямую из каталога `solutions/`: их же читает
//! `scripts/build_content.py` для скрытых тестов в браузере.

#[path = "../solutions/lesson_01_first_steps.rs"]
pub mod lesson_01_first_steps;

#[path = "../solutions/lesson_02_variables.rs"]
pub mod lesson_02_variables;

#[path = "../solutions/lesson_03_conditions.rs"]
pub mod lesson_03_conditions;

#[path = "../solutions/lesson_04_loops.rs"]
pub mod lesson_04_loops;

#[path = "../solutions/lesson_05_collections.rs"]
pub mod lesson_05_collections;