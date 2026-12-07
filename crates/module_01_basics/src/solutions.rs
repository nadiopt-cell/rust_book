//! Эталонные решения уроков вместе с модульными тестами.
//!
//! Файлы подключаются напрямую из каталога `solutions/`: их же читает
//! `scripts/build_content.py`, когда собирает скрытые тесты для браузера.
//! Имена модулей совпадают с именами файлов уроков, поэтому работают
//! фильтры вида `cargo test -p module_01_basics lesson_01_vars_types`.

#[path = "../solutions/lesson_01_vars_types.rs"]
pub mod lesson_01_vars_types;

#[path = "../solutions/lesson_02_structs.rs"]
pub mod lesson_02_structs;

#[path = "../solutions/lesson_03_ownership.rs"]
pub mod lesson_03_ownership;

#[path = "../solutions/lesson_04_errors.rs"]
pub mod lesson_04_errors;

#[path = "../solutions/lesson_05_iterators.rs"]
pub mod lesson_05_iterators;