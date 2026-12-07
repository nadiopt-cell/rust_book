// Эталонное решение урока 4. Тесты ниже веб-версия добавляет к коду студента.

use crate::lesson_02_structs::Waypoint;

/// Ищет высоту метеостанции по её имени.
pub fn find_station_ele(stations: &[Waypoint], target_name: &str) -> Option<f64> {
    for station in stations {
        if station.name == target_name {
            return Some(station.ele);
        }
    }
    None
}

/// Разбирает упрощённую WKT-строку вида `POINT(30.31 59.93)`.
pub fn parse_wkt_point(wkt: &str) -> Result<(f64, f64), String> {
    let rest = wkt
        .trim()
        .strip_prefix("POINT")
        .ok_or_else(|| "Ожидалась строка вида POINT(lon lat)".to_string())?
        .trim();

    let inner = rest
        .strip_prefix('(')
        .and_then(|text| text.strip_suffix(')'))
        .ok_or_else(|| "Ожидались круглые скобки: POINT(lon lat)".to_string())?
        .trim();

    let mut parts = inner.split_whitespace();
    let lon_text = parts
        .next()
        .ok_or_else(|| "Внутри скобок нет долготы".to_string())?;
    let lat_text = parts
        .next()
        .ok_or_else(|| "Внутри скобок нет широты".to_string())?;
    if parts.next().is_some() {
        return Err("Ожидались ровно две координаты: POINT(lon lat)".to_string());
    }

    let lon: f64 = lon_text
        .parse()
        .map_err(|_| format!("Долгота `{lon_text}` не является числом"))?;
    let lat: f64 = lat_text
        .parse()
        .map_err(|_| format!("Широта `{lat_text}` не является числом"))?;

    if !(-180.0..=180.0).contains(&lon) {
        return Err(format!("Долгота {lon} выходит за диапазон [-180; 180]"));
    }
    if !(-90.0..=90.0).contains(&lat) {
        return Err(format!("Широта {lat} выходит за диапазон [-90; 90]"));
    }

    Ok((lon, lat))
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
    fn find_station_ele_returns_option() {
        let stations = vec![station("Мурманск", 50.0), station("Сочи", 25.0)];
        assert_eq!(
            find_station_ele(&stations, "Сочи"),
            Some(25.0),
            "Высота станции «Сочи» — 25 метров"
        );
        assert_eq!(
            find_station_ele(&stations, "Казань"),
            None,
            "Для отсутствующей станции нужно вернуть None"
        );
        assert_eq!(
            find_station_ele(&[], "Мурманск"),
            None,
            "В пустом срезе станций быть не может"
        );
    }

    #[test]
    fn parse_wkt_point_accepts_valid() {
        assert_eq!(
            parse_wkt_point("POINT(30.31 59.93)"),
            Ok((30.31, 59.93)),
            "Корректная строка должна разбираться в пару координат"
        );
        assert_eq!(
            parse_wkt_point("  POINT ( -74.0 40.7 ) "),
            Ok((-74.0, 40.7)),
            "Пробелы вокруг префикса и внутри скобок не должны мешать"
        );
        assert_eq!(
            parse_wkt_point("POINT(180 -90)"),
            Ok((180.0, -90.0)),
            "Границы диапазонов долготы и широты допустимы"
        );
    }

    #[test]
    fn parse_wkt_point_rejects_invalid() {
        let bad_inputs = [
            "LINESTRING(30.31 59.93)",
            "POINT(30.31)",
            "POINT(30.31 59.93 120)",
            "POINT(abc 59.93)",
            "POINT(200.0 59.93)",
            "POINT(30.31 95.0)",
            "POINT()",
        ];
        for bad in bad_inputs {
            assert!(
                parse_wkt_point(bad).is_err(),
                "Строка `{bad}` должна считаться некорректной"
            );
        }
    }
}