// Эталонное решение урока 4. Тесты ниже веб-версия добавляет к коду студента.

/// Считает сумму чисел от 1 до `n` включительно.
pub fn sum_to(n: u32) -> u32 {
    let mut total = 0;
    for value in 1..=n {
        total += value;
    }
    total
}

/// Считает факториал.
pub fn factorial(n: u32) -> u64 {
    let mut result = 1u64;
    for value in 1..=n {
        result *= value as u64;
    }
    result
}

/// Находит наименьшее `n`, для которого `n * n > limit`.
pub fn first_square_above(limit: u32) -> u32 {
    let mut n = 1;
    loop {
        if n * n > limit {
            break;
        }
        n += 1;
    }
    n
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sum_to_adds_range() {
        assert_eq!(sum_to(0), 0, "Для нуля сумма пустая и равна 0");
        assert_eq!(sum_to(1), 1, "Сумма от 1 до 1 равна 1");
        assert_eq!(sum_to(10), 55, "1 + 2 + … + 10 = 55");
    }

    #[test]
    fn factorial_multiplies_range() {
        assert_eq!(factorial(0), 1, "Факториал нуля по определению равен 1");
        assert_eq!(factorial(5), 120, "5! = 120");
        assert_eq!(factorial(10), 3_628_800, "10! = 3 628 800");
    }

    #[test]
    fn first_square_above_finds_threshold() {
        assert_eq!(first_square_above(0), 1, "1 × 1 = 1 больше нуля");
        assert_eq!(first_square_above(49), 8, "7 × 7 = 49 не больше 49, а 8 × 8 = 64 больше");
        assert_eq!(first_square_above(64), 9, "8 × 8 = 64 не больше 64, а 9 × 9 = 81 больше");
    }
}