INSERT INTO padel_profiles (id, public_name, declared_category, is_sample) VALUES
  ('sample-solano', 'Mariana Solano', 8, true),
  ('sample-rios', 'Valentina Ríos', 9, true),
  ('sample-salcedo', 'Felipe Salcedo', 2, true),
  ('sample-mora', 'Andrés Mora', 3, true),
  ('sample-duarte', 'Sara Duarte', 4, true),
  ('sample-velez', 'Mateo Vélez', 5, true),
  ('sample-pena', 'Laura Peña', 6, true),
  ('sample-castro', 'Santiago Castro', 7, true);

INSERT INTO padel_tournaments
  (id, sample_club_name, name, location, description, starts_at, category, modality, capacity, is_sample)
VALUES
  ('sample-copa-andina', 'Club Cancha Andina', 'Copa Andina', 'Bogotá', 'Torneo de ejemplo de quinta categoría.', now() + interval '14 days', 5, 'Masculino', 24, true),
  ('sample-circuito-norte', 'Pádel Norte', 'Circuito Norte', 'Medellín', 'Torneo de ejemplo Fem C.', now() + interval '21 days', 8, 'Femenino', 16, true),
  ('sample-abierto-sabana', 'Club Sabana Pádel', 'Abierto de la Sabana', 'Chía', 'Torneo de ejemplo de sexta categoría.', now() + interval '28 days', 6, 'Mixto', 32, true);
