-- 10 треков в главной таблице (первый содержит имя и Student ID)
INSERT INTO tracks (id, title, artist, album, duration_sec, genre, bpm, release_year, created_at, updated_at) VALUES
  ('a1b2c3d4-1111-4000-8000-000000000001', 'Midnight Coding Session', 'Nursayat Bashan (253646)', 'WT2 Variant 16 Sessions', 214, 'Electronic', 120, 2026, '2026-09-10T10:00:00Z', '2026-09-10T10:00:00Z'),
  ('a1b2c3d4-2222-4000-8000-000000000002', 'Strobe', 'deadmau5', 'For Lack of a Better Name', 637, 'Electronic', 128, 2009, '2026-09-11T12:15:00Z', '2026-09-11T12:15:00Z'),
  ('a1b2c3d4-3333-4000-8000-000000000003', 'Veridis Quo', 'Daft Punk', 'Discovery', 345, 'Electronic', 110, 2001, '2026-09-12T09:30:00Z', '2026-09-12T09:30:00Z'),
  ('a1b2c3d4-4444-4000-8000-000000000004', 'Time', 'Pink Floyd', 'The Dark Side of the Moon', 413, 'Rock', 120, 1973, '2026-09-13T14:20:00Z', '2026-09-13T14:20:00Z'),
  ('a1b2c3d4-5555-4000-8000-000000000005', 'Blinding Lights', 'The Weeknd', 'After Hours', 200, 'Pop', 171, 2019, '2026-09-14T16:45:00Z', '2026-09-14T16:45:00Z'),
  ('a1b2c3d4-6666-4000-8000-000000000006', 'N.Y. State of Mind', 'Nas', 'Illmatic', 294, 'Hip-Hop', 84, 1994, '2026-09-15T11:10:00Z', '2026-09-15T11:10:00Z'),
  ('a1b2c3d4-7777-4000-8000-000000000007', 'So What', 'Miles Davis', 'Kind of Blue', 562, 'Jazz', 136, 1959, '2026-09-16T18:05:00Z', '2026-09-16T18:05:00Z'),
  ('a1b2c3d4-8888-4000-8000-000000000008', 'Clair de Lune', 'Claude Debussy', 'Suite bergamasque', 304, 'Classical', NULL, 1905, '2026-09-17T08:40:00Z', '2026-09-17T08:40:00Z'),
  ('a1b2c3d4-9999-4000-8000-000000000009', 'Do I Wanna Know?', 'Arctic Monkeys', 'AM', 272, 'Indie', 85, 2013, '2026-09-18T19:00:00Z', '2026-09-18T19:00:00Z'),
  ('a1b2c3d4-aaaa-4000-8000-000000000010', 'Redbone', 'Childish Gambino', 'Awaken, My Love!', 327, 'R&B', NULL, 2016, '2026-09-19T20:30:00Z', '2026-09-19T20:30:00Z');

-- 5 плейлистов (последний специально пустой для проверки LEFT JOIN)
INSERT INTO playlists (id, name, description, is_public, tracks_count, created_at, updated_at) VALUES
  ('b1b2c3d4-1111-4000-8000-000000000001', 'Deep Focus Coding', 'Electronic tracks for late-night backend sessions by Nursayat Bashan', true, 3, '2026-09-20T10:00:00Z', '2026-09-20T10:00:00Z'),
  ('b1b2c3d4-2222-4000-8000-000000000002', 'Classic Legends', 'Timeless rock and jazz masterpieces', true, 2, '2026-09-21T12:00:00Z', '2026-09-21T12:00:00Z'),
  ('b1b2c3d4-3333-4000-8000-000000000003', 'Night Drive', 'Synthwave, pop and indie for evening rides', true, 3, '2026-09-22T18:30:00Z', '2026-09-22T18:30:00Z'),
  ('b1b2c3d4-4444-4000-8000-000000000004', 'Chill & Study', 'Calm instrumental and hip-hop vibes', false, 2, '2026-09-23T09:15:00Z', '2026-09-23T09:15:00Z'),
  ('b1b2c3d4-5555-4000-8000-000000000005', 'Empty Draft Playlist', 'New playlist waiting for tracks', false, 0, '2026-09-24T14:00:00Z', '2026-09-24T14:00:00Z');

-- 10 связей (playlist_tracks): один и тот же трек может быть в нескольких плейлистах (M:N)
INSERT INTO playlist_tracks (playlist_id, track_id, position) VALUES
  -- Deep Focus Coding (3 трека)
  ('b1b2c3d4-1111-4000-8000-000000000001', 'a1b2c3d4-1111-4000-8000-000000000001', 1),
  ('b1b2c3d4-1111-4000-8000-000000000001', 'a1b2c3d4-2222-4000-8000-000000000002', 2),
  ('b1b2c3d4-1111-4000-8000-000000000001', 'a1b2c3d4-3333-4000-8000-000000000003', 3),
  -- Classic Legends (2 трека)
  ('b1b2c3d4-2222-4000-8000-000000000002', 'a1b2c3d4-4444-4000-8000-000000000004', 1),
  ('b1b2c3d4-2222-4000-8000-000000000002', 'a1b2c3d4-7777-4000-8000-000000000007', 2),
  -- Night Drive (3 трека — включая повторное использование Midnight Coding Session!)
  ('b1b2c3d4-3333-4000-8000-000000000003', 'a1b2c3d4-5555-4000-8000-000000000005', 1),
  ('b1b2c3d4-3333-4000-8000-000000000003', 'a1b2c3d4-9999-4000-8000-000000000009', 2),
  ('b1b2c3d4-3333-4000-8000-000000000003', 'a1b2c3d4-1111-4000-8000-000000000001', 3),
  -- Chill & Study (2 трека)
  ('b1b2c3d4-4444-4000-8000-000000000004', 'a1b2c3d4-8888-4000-8000-000000000008', 1),
  ('b1b2c3d4-4444-4000-8000-000000000004', 'a1b2c3d4-6666-4000-8000-000000000006', 2);