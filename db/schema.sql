-- Сбрасываем таблицы в обратном порядке зависимостей,
-- чтобы npm run db:setup работал повторно на уже существующей БД
DROP TABLE IF EXISTS playlist_tracks;
DROP TABLE IF EXISTS playlists;
DROP TABLE IF EXISTS tracks;

-- 1. Главная таблица: треки
CREATE TABLE tracks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title VARCHAR(200) NOT NULL,
  artist VARCHAR(150) NOT NULL,
  album VARCHAR(150) NOT NULL,
  duration_sec INTEGER NOT NULL
    CONSTRAINT chk_tracks_duration CHECK (duration_sec BETWEEN 1 AND 3600),
  genre VARCHAR(50) NOT NULL
    CONSTRAINT chk_tracks_genre CHECK (
      genre IN ('Pop', 'Rock', 'Electronic', 'Hip-Hop', 'Jazz', 'Classical', 'Indie', 'R&B')
    ),
  bpm DOUBLE PRECISION
    CONSTRAINT chk_tracks_bpm CHECK (bpm IS NULL OR (bpm >= 40 AND bpm <= 240)),
  release_year INTEGER NOT NULL
    CONSTRAINT chk_tracks_release_year CHECK (release_year BETWEEN 1900 AND 2027),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Запрещаем дубликаты (title + artist + album) без учёта регистра (как в A2)
CREATE UNIQUE INDEX uq_tracks_title_artist_album
  ON tracks (LOWER(title), LOWER(artist), LOWER(album));

-- Индексы на поля для поиска и фильтрации (требование R2)
CREATE INDEX idx_tracks_title ON tracks (LOWER(title));
CREATE INDEX idx_tracks_artist ON tracks (LOWER(artist));
CREATE INDEX idx_tracks_genre ON tracks (genre);

-- 2. Таблица плейлистов
CREATE TABLE playlists (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(150) NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  is_public BOOLEAN NOT NULL DEFAULT true,
  tracks_count INTEGER NOT NULL DEFAULT 0
    CONSTRAINT chk_playlists_tracks_count CHECK (tracks_count >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Таблица-связка M:N между playlists и tracks
CREATE TABLE playlist_tracks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  playlist_id UUID NOT NULL
    REFERENCES playlists(id) ON DELETE CASCADE,
  track_id UUID NOT NULL
    REFERENCES tracks(id) ON DELETE RESTRICT,
  position INTEGER NOT NULL
    CONSTRAINT chk_playlist_tracks_position CHECK (position >= 1),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- Из карточки Варианта 16: в одном плейлисте не может быть двух треков на одной позиции
  CONSTRAINT uq_playlist_position UNIQUE (playlist_id, position),
  -- Один и тот же трек нельзя добавить дважды в один плейлист
  CONSTRAINT uq_playlist_track UNIQUE (playlist_id, track_id)
);

-- Индексы на каждый внешний ключ (требование R2)
CREATE INDEX idx_playlist_tracks_playlist_id ON playlist_tracks (playlist_id);
CREATE INDEX idx_playlist_tracks_track_id ON playlist_tracks (track_id);