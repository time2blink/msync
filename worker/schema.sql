-- Общие ссылки: только шифр. Ключ к заметке сюда не попадает.
CREATE TABLE IF NOT EXISTS shares (
  id      TEXT PRIMARY KEY,
  env     TEXT NOT NULL,      -- зашифрованный конверт (JSON)
  exp     INTEGER NOT NULL,   -- срок, мс
  once    INTEGER NOT NULL DEFAULT 0,
  created INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS shares_exp ON shares (exp);
