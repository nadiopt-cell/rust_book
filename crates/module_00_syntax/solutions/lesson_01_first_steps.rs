// Эталонное решение урока 1. Тесты ниже веб-версия добавляет к коду студента.

/// Удваивает число.
pub fn double(x: i32) -> i32 {
    x * 2
}

/// Возвращает приветствие вида `Привет, Аня!`.
pub fn greeting(name: &str) -> String {
    format!("Привет, {name}!")
}

/// Считает площадь прямоугольника.
pub fn rectangle_area(width: f64, height: f64) -> f64 {
    width * height
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn double_doubles_number() {
        assert_eq!(double(21), 42, "21 × 2 = 42");
        assert_eq!(double(-3), -6, "Удвоенное минус три — это минус шесть");
        assert_eq!(double(0), 0, "Удвоенный ноль остаётся нулём");
    }

    #[test]
    fn greeting_formats_name() {
        assert_eq!(
            greeting("Аня"),
            "Привет, Аня!",
            "Приветствие должно быть вида «Привет, Аня!»"
        );
        assert_eq!(
            greeting("ГИС"),
            "Привет, ГИС!",
            "Имя подставляется в строку без изменений"
        );
    }

    #[test]
    fn rectangle_area_multiplies_sides() {
        assert_eq!(
            rectangle_area(2.0, 3.5),
            7.0,
            "Площадь прямоугольника 2 × 3.5 равна 7"
        );
        assert_eq!(
            rectangle_area(0.0, 10.0),
            0.0,
            "Если одна сторона нулевая, площадь тоже нулевая"
        );
    }
}