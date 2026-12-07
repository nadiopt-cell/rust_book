// Эталонное решение урока 5. Тесты ниже веб-версия добавляет к коду студента.

use crate::lesson_02_structs::Waypoint;

/// Возвращает имена точек, лежащих строго выше `min_ele` метров.
pub fn filter_high_waypoints(pts: &[Waypoint], min_ele: f64) -> Vec<String> {
    pts.iter()
        .filter(|pt| pt.ele > min_ele)
        .map(|pt| pt.name.clone())
        .collect()
}

/// Вычисляет охват `(min_lon, min_lat, max_lon, max_lat)` за один проход.
pub fn bounding_box(coords: &[(f64, f64)]) -> Option<(f64, f64, f64, f64)> {
    coords
        .iter()
        .fold(None, |acc: Option<(f64, f64, f64, f64)>, &(lon, lat)| {
            Some(match acc {
                None => (lon, lat, lon, lat),
                Some((min_lon, min_lat, max_lon, max_lat)) => (
                    min_lon.min(lon),
                    min_lat.min(lat),
                    max_lon.max(lon),
                    max_lat.max(lat),
                ),
            })
        })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn station(name: &str, ele: f64) -> Waypoint {
        Waypoint {
            name: name.to_string(),
            lon: 0.0,
            lat: 0.0,
            ele,
        }
    }

    #[test]
    fn filter_high_waypoints_selects_names() {
        let pts = vec![
            station("Пик Чегет", 600.0),
            station("Поляна Азау", 200.0),
            station("Приют 11", 500.0),
            station("Ледник", 700.0),
        ];
        assert_eq!(
            filter_high_waypoints(&pts, 500.0),
            vec!["Пик Чегет".to_string(), "Ледник".to_string()],
            "Точка ровно на пороге 500 м не входит, а более высокие точки идут в исходном порядке"
        );
        assert_eq!(
            filter_high_waypoints(&pts, 0.0).len(),
            4,
            "Порог 0 м пропускает все четыре точки"
        );
        assert!(
            filter_high_waypoints(&[], 0.0).is_empty(),
            "Из пустого набора точек нечего отбирать"
        );
    }

    #[test]
    fn bounding_box_computes_extent() {
        let coords = [(30.0, 60.0), (32.5, 58.25), (31.0, 61.5)];
        assert_eq!(
            bounding_box(&coords),
            Some((30.0, 58.25, 32.5, 61.5)),
            "Охват должен быть (min_lon, min_lat, max_lon, max_lat)"
        );
        assert_eq!(
            bounding_box(&[(10.0, 20.0)]),
            Some((10.0, 20.0, 10.0, 20.0)),
            "Для одной точки все границы совпадают с её координатами"
        );
        assert_eq!(
            bounding_box(&[]),
            None,
            "У пустого набора координат нет охвата"
        );
    }
}