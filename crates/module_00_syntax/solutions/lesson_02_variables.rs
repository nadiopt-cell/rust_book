// Эталонное решение урока 2. Тесты ниже веб-версия добавляет к коду студента.

/// Переводит температуру из градусов Фаренгейта в градусы Цельсия.
pub fn to_celsius(fahrenheit: f64) -> f64 {
    (fahrenheit - 32.0) * 5.0 / 9.0
}

/// Переводит часы и минуты в общее число минут.
pub fn total_minutes(hours: u32, minutes: u32) -> u32 {
    hours * 60 + minutes
}

/// Возвращает `true`, если возраст 18 лет или больше.
pub fn is_adult(age: u32) -> bool {
    age >= 18
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn to_celsius_converts_temperature() {
        assert_eq!(to_celsius(32.0), 0.0, "32 °F — это 0 °C");
        assert_eq!(to_celsius(212.0), 100.0, "212 °F — это 100 °C");
        assert_eq!(to_celsius(-40.0), -40.0, "−40 °F и −40 °C — одна и та же температура");
    }

    #[test]
    fn total_minutes_converts_time() {
        assert_eq!(total_minutes(2, 30), 150, "2 часа 30 минут — это 150 минут");
        assert_eq!(total_minutes(0, 45), 45, "45 минут без часов остаются 45 минутами");
        assert_eq!(total_minutes(1, 0), 60, "Один час — это 60 минут");
    }

    #[test]
    fn is_adult_checks_age() {
        assert!(is_adult(18), "18 лет — уже взрослый");
        assert!(is_adult(42), "42 года — взрослый");
        assert!(!is_adult(17), "17 лет — ещё не взрослый");
        assert!(!is_adult(0), "Для нулевого возраста ответ false");
    }
}