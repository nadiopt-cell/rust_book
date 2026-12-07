// Эталонное решение урока 1. Тесты ниже веб-версия добавляет к коду студента.

use std::f64::consts::PI;

/// Переводит угол из градусов в радианы.
pub fn deg_to_rad(deg: f64) -> f64 {
    deg * PI / 180.0
}

/// Смещает точку `(lon, lat)` на `d_lon` и `d_lat` градусов.
pub fn shift_coords(coords: (f64, f64), d_lon: f64, d_lat: f64) -> (f64, f64) {
    (coords.0 + d_lon, coords.1 + d_lat)
}

/// Считает превышение вершины над базой в метрах.
pub fn calc_elevation_diff(base_m: i32, peak_m: f64) -> f64 {
    peak_m - base_m as f64
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::f64::consts::PI;

    #[test]
    fn deg_to_rad_converts_degrees() {
        let half_turn = deg_to_rad(180.0);
        assert!(
            (half_turn - PI).abs() < 1e-12,
            "180° должны давать π радиан, а получилось {half_turn}"
        );
        let right_angle = deg_to_rad(90.0);
        assert!(
            (right_angle - PI / 2.0).abs() < 1e-12,
            "90° — это π/2 радиан, а получилось {right_angle}"
        );
        assert_eq!(deg_to_rad(0.0), 0.0, "Нулевой угол должен остаться нулём");
    }

    #[test]
    fn shift_coords_offsets_point() {
        let moved = shift_coords((30.0, 60.0), 1.5, -0.5);
        assert_eq!(
            moved,
            (31.5, 59.5),
            "Точка (30, 60) должна сместиться в (31.5, 59.5)"
        );
        let unchanged = shift_coords((30.0, 60.0), 0.0, 0.0);
        assert_eq!(
            unchanged,
            (30.0, 60.0),
            "Смещение на ноль не должно менять координаты"
        );
    }

    #[test]
    fn calc_elevation_diff_subtracts_base() {
        assert_eq!(
            calc_elevation_diff(1200, 1450.5),
            250.5,
            "Превышение вершины 1450.5 м над базой 1200 м равно 250.5 м"
        );
        assert_eq!(
            calc_elevation_diff(-50, 100.0),
            150.0,
            "База ниже уровня моря на 50 м и вершина на 100 м дают превышение 150 м"
        );
    }
}