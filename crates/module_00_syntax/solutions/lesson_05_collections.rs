// Эталонное решение урока 5. Тесты ниже веб-версия добавляет к коду студента.

/// Считает сумму чисел в срезе.
pub fn sum_slice(values: &[i32]) -> i32 {
    let mut total = 0;
    for index in 0..values.len() {
        total += values[index];
    }
    total
}

/// Считает среднее арифметическое.
pub fn average(values: &[f64]) -> f64 {
    if values.is_empty() {
        return 0.0;
    }

    let mut total = 0.0;
    for index in 0..values.len() {
        total += values[index];
    }
    total / values.len() as f64
}

/// Делит `total` на `parts` и возвращает пару `(частное, остаток)`.
pub fn div_rem(total: u32, parts: u32) -> (u32, u32) {
    (total / parts, total % parts)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sum_slice_adds_values() {
        assert_eq!(sum_slice(&[]), 0, "Сумма пустого среза равна 0");
        assert_eq!(sum_slice(&[1, 2, 3]), 6, "1 + 2 + 3 = 6");
        assert_eq!(sum_slice(&[-5, 5]), 0, "Минус пять и пять в сумме дают 0");
    }

    #[test]
    fn average_computes_mean() {
        assert_eq!(
            average(&[10.0, 20.0, 30.0]),
            20.0,
            "Среднее 10, 20 и 30 равно 20"
        );
        assert_eq!(average(&[42.0]), 42.0, "Среднее одного числа — само число");
        assert_eq!(average(&[]), 0.0, "Для пустого среза среднее равно 0.0");
    }

    #[test]
    fn div_rem_returns_quotient_and_remainder() {
        assert_eq!(
            div_rem(17, 5),
            (3, 2),
            "17 при делении на 5 даёт частное 3 и остаток 2"
        );
        assert_eq!(div_rem(10, 2), (5, 0), "10 делится на 2 без остатка");
        assert_eq!(div_rem(0, 7), (0, 0), "Ноль, делённый на семь, — это ноль и остаток 0");
    }
}