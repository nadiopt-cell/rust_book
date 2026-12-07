//! # Модуль 1. Основы Rust на геопространственных примерах
//!
//! Учебный крейт интерактивного учебника «Rust и RustGIS с нуля».
//!
//! В модулях `lesson_*` лежат задания с `todo!()` — их выполняет студент.
//! В модуле [`solutions`] (каталог `solutions/`) — эталонные решения вместе
//! с модульными тестами. Именно эти тесты веб-версия добавляет к коду
//! студента, поэтому локальная и браузерная проверки совпадают.
//!
//! Все тесты: `cargo test --workspace`.
//! Тесты одного урока: `cargo test -p module_01_basics lesson_01_vars_types`.
//!
//! ```
//! use module_01_basics::solutions::lesson_01_vars_types::deg_to_rad;
//! let rad = deg_to_rad(180.0);
//! assert!((rad - std::f64::consts::PI).abs() < 1e-12);
//! ```

#![allow(unused_variables, unused_imports, unused_mut)]

pub mod lesson_01_vars_types;
pub mod lesson_02_structs;
pub mod lesson_03_ownership;
pub mod lesson_04_errors;
pub mod lesson_05_iterators;

pub mod solutions;