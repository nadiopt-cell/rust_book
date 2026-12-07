// Эталонное решение урока 3. Тесты ниже веб-версия добавляет к коду студента.

/// Определяет знак числа.
pub fn sign(x: i32) -> &'static str {
    if x < 0 {
        "отрицательное"
    } else if x == 0 {
        "ноль"
    } else {
        "положительное"
    }
}

/// Определяет, является ли год високосным.
pub fn is_leap_year(year: u32) -> bool {
    (year % 4 == 0 && year % 100 != 0) || year % 400 == 0
}

/// Называет тип рельефа по высоте над уровнем моря.
pub fn terrain_kind(ele: f64) -> &'static str {
    match ele {
        height if height < 200.0 => "равнина",
        height if height < 500.0 => "холмы",
        _ => "горы",
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sign_classifies_number() {
        assert_eq!(sign(-5), "отрицательное", "Минус пять — отрицательное число");
        assert_eq!(sign(0), "ноль", "Ноль — это ноль");
        assert_eq!(sign(7), "положительное", "Семь — положительное число");
    }

    #[test]
    fn is_leap_year_detects_leap_years() {
        assert!(is_leap_year(2024), "2024 делится на 4 и не делится на 100");
        assert!(is_leap_year(2000), "2000 делится на 400, значит високосный");
        assert!(!is_leap_year(1900), "1900 делится на 100, но не на 400");
        assert!(!is_leap_year(2023), "2023 не делится на 4");
    }

    #[test]
    fn terrain_kind_classifies_elevation() {
        assert_eq!(terrain_kind(150.0), "равнина", "150 метров — равнина");
        assert_eq!(terrain_kind(350.0), "холмы", "350 метров — холмы");
        assert_eq!(terrain_kind(500.0), "горы", "Ровно 500 метров — уже горы");
        assert_eq!(terrain_kind(8848.86), "горы", "Эверест — горы");
    }
}