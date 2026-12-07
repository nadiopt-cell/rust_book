// Эталонное решение урока 2. Тесты ниже веб-версия добавляет к коду студента.

/// Точка маршрута: имя, координаты и высота над уровнем моря.
#[derive(Debug, Clone, PartialEq)]
pub struct Waypoint {
    pub name: String,
    pub lon: f64,
    pub lat: f64,
    pub ele: f64,
}

impl Waypoint {
    /// Создаёт точку маршрута из строкового среза.
    pub fn new(name: &str, lon: f64, lat: f64, ele: f64) -> Self {
        Self {
            name: name.to_string(),
            lon,
            lat,
            ele,
        }
    }

    /// `true`, если точка лежит в Северном полушарии.
    pub fn is_northern_hemisphere(&self) -> bool {
        self.lat > 0.0
    }

    /// Сдвигает координаты точки на заданные смещения.
    pub fn apply_offset(&mut self, d_lon: f64, d_lat: f64) {
        self.lon += d_lon;
        self.lat += d_lat;
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn new_builds_waypoint() {
        let wp = Waypoint::new("Ключевская сопка", 160.64, 56.06, 4750.0);
        assert_eq!(
            wp.name, "Ключевская сопка",
            "Конструктор должен сохранить имя точки"
        );
        assert_eq!(wp.lon, 160.64, "Конструктор должен сохранить долготу");
        assert_eq!(wp.lat, 56.06, "Конструктор должен сохранить широту");
        assert_eq!(wp.ele, 4750.0, "Конструктор должен сохранить высоту");
    }

    #[test]
    fn is_northern_hemisphere_checks_lat() {
        let north = Waypoint::new("Мурманск", 33.08, 68.97, 50.0);
        assert!(
            north.is_northern_hemisphere(),
            "Мурманск с широтой 68.97° находится в Северном полушарии"
        );
        let south = Waypoint::new("Сидней", 151.21, -33.87, 58.0);
        assert!(
            !south.is_northern_hemisphere(),
            "Сидней с отрицательной широтой лежит в Южном полушарии"
        );
        let equator = Waypoint::new("Экватор", 0.0, 0.0, 0.0);
        assert!(
            !equator.is_northern_hemisphere(),
            "Точка на экваторе не относится к Северному полушарию"
        );
    }

    #[test]
    fn apply_offset_moves_point() {
        let mut wp = Waypoint::new("Мыс Челюскин", 104.5, 77.5, 0.0);
        wp.apply_offset(0.5, -0.25);
        assert_eq!(wp.lon, 105.0, "Долгота должна увеличиться на 0.5°");
        assert_eq!(wp.lat, 77.25, "Широта должна уменьшиться на 0.25°");
        assert_eq!(
            wp.name, "Мыс Челюскин",
            "Смещение координат не должно менять имя точки"
        );
        assert_eq!(
            wp.ele, 0.0,
            "Смещение координат не должно менять высоту точки"
        );
    }
}