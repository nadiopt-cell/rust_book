// Эталонное решение урока 3. Тесты ниже веб-версия добавляет к коду студента.

/// Возвращает число вершин трека, не забирая владение.
pub fn track_length_points(track: &[(f64, f64)]) -> usize {
    track.len()
}

/// Замыкает кольцо полигона, меняя его на месте.
pub fn close_polygon_ring(ring: &mut Vec<(f64, f64)>) {
    match (ring.first(), ring.last()) {
        (Some(&first), Some(&last)) if first != last => ring.push(first),
        _ => {}
    }
}

/// Замыкает кольцо и возвращает число вершин вместе с кольцом.
pub fn analyze_and_close(mut ring: Vec<(f64, f64)>) -> (usize, Vec<(f64, f64)>) {
    close_polygon_ring(&mut ring);
    let vertices = track_length_points(&ring);
    (vertices, ring)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn track_length_counts_vertices() {
        let track = [(30.0, 60.0), (30.5, 60.5), (31.0, 61.0)];
        assert_eq!(
            track_length_points(&track),
            3,
            "Трек из трёх точек должен содержать три вершины"
        );
        assert_eq!(
            track_length_points(&[]),
            0,
            "Пустой трек должен содержать ноль вершин"
        );
    }

    #[test]
    fn close_polygon_ring_closes_ring() {
        let mut open = vec![(30.0, 60.0), (31.0, 60.0), (31.0, 61.0)];
        close_polygon_ring(&mut open);
        assert_eq!(
            open.len(),
            4,
            "Незамкнутое кольцо из трёх точек должно вырасти до четырёх"
        );
        assert_eq!(
            open.first(),
            open.last(),
            "Первая и последняя точки должны совпасть после замыкания"
        );

        close_polygon_ring(&mut open);
        assert_eq!(
            open.len(),
            4,
            "Повторное замыкание не должно добавлять новую точку"
        );

        let mut already_closed = vec![(0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 0.0)];
        close_polygon_ring(&mut already_closed);
        assert_eq!(
            already_closed.len(),
            4,
            "Уже замкнутое кольцо менять не нужно"
        );

        let mut empty: Vec<(f64, f64)> = Vec::new();
        close_polygon_ring(&mut empty);
        assert!(empty.is_empty(), "Пустое кольцо должно остаться пустым");
    }

    #[test]
    fn analyze_and_close_returns_count_and_ring() {
        let (count, closed) = analyze_and_close(vec![(30.0, 60.0), (31.0, 60.0), (31.0, 61.0)]);
        assert_eq!(
            count, 4,
            "После замыкания кольцо из трёх точек содержит четыре вершины"
        );
        assert_eq!(closed.len(), 4, "Возвращённое кольцо должно быть замкнуто");
        assert_eq!(
            closed.first(),
            closed.last(),
            "Возвращённое кольцо должно начинаться и заканчиваться одной точкой"
        );

        let (empty_count, empty_ring) = analyze_and_close(Vec::new());
        assert_eq!(
            empty_count, 0,
            "Пустое кольцо содержит ноль вершин"
        );
        assert!(
            empty_ring.is_empty(),
            "Пустое кольцо должно остаться пустым и после анализа"
        );
    }
}