//! # Модуль 0. Синтаксис Rust с нуля
//!
//! Вводный модуль для тех, кому Модуль 1 кажется слишком резким стартом.
//! Здесь только синтаксис: функции, переменные, числа, условия, циклы,
//! массивы и кортежи. Ни владения, ни структур, ни `Option` — они будут
//! позже.
//!
//! Тесты эталонных решений: `cargo test -p module_00_syntax`.
//!
//! ```
//! use module_00_syntax::solutions::lesson_01_first_steps::double;
//! assert_eq!(double(21), 42);
//! ```

#![allow(unused_variables, unused_imports, unused_mut)]

pub mod lesson_01_first_steps;
pub mod lesson_02_variables;
pub mod lesson_03_conditions;
pub mod lesson_04_loops;
pub mod lesson_05_collections;

pub mod solutions;