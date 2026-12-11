-- #10 Referencje / mood board
--
-- UWAGA: przenumeruj nazwę pliku, jeśli w supabase/migrations/ istnieje już
-- migracja o numerze 0022 lub wyższym.
--
-- Tablice i pozycje są PRYWATNE — RLS dopuszcza wyłącznie właściciela,
-- tak jak przy dzienniku praktyki (#5).
--
-- Plik jest IDEMPOTENTNY — można go uruchomić wielokrotnie:
--   • `CREATE TABLE IF NOT EXISTS` (schema nie wywala się na drugim Run),
--   • CHECK constraint dokładany OSOBNYM `ALTER TABLE … DROP CONSTRAINT
--     IF EXISTS … ADD CONSTRAINT …` — gdyby leżał w `CREATE TABLE
--     IF NOT EXISTS`, przy ponownym uruchomieniu na tabeli utworzonej
--     starszą wersją migracji (bez nazwanego constraintu) NIE zostałby
--     dołożony, bo całe `CREATE TABLE IF NOT EXISTS` jest wtedy noopem,
--   • `DROP POLICY IF EXISTS … ON …` przed każdym `CREATE POLICY`
--     (`CREATE POLICY` nie zna `IF NOT EXISTS` — to standardowy wzorzec
--     z `0001_init.sql`).

CREATE TABLE IF NOT EXISTS public.reference_boards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS reference_boards_user_created_idx
  ON public.reference_boards (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.reference_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  board_id UUID NOT NULL REFERENCES public.reference_boards (id) ON DELETE CASCADE,
  image_url TEXT NOT NULL,
  source_url TEXT,
  note TEXT,
  position INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Sortowanie w obrębie tablicy (position rosnąco).
CREATE INDEX IF NOT EXISTS reference_items_board_position_idx
  ON public.reference_items (board_id, position);

-- ---------------------------------------------------------------------------
-- CHECK constraint na `title` — dokładany osobnym `ALTER TABLE`, bo
-- `CREATE TABLE IF NOT EXISTS` nie zmodyfikuje tabeli, która już istnieje
-- (np. utworzonej wcześniejszą wersją tej migracji, bez named constraintu).
-- Wzorzec: DROP IF EXISTS → ADD — idempotentny i naprawia starsze schematy.
-- Nazwany constraint (`reference_boards_title_len`) zamiast nienazwanego —
-- nienazwane dostają losowe nazwy, trudne potem do usunięcia / audytu.
-- ---------------------------------------------------------------------------
ALTER TABLE public.reference_boards
  DROP CONSTRAINT IF EXISTS reference_boards_title_len;
ALTER TABLE public.reference_boards
  ADD CONSTRAINT reference_boards_title_len
  CHECK (char_length(btrim(title)) BETWEEN 1 AND 120);

-- ---------------------------------------------------------------------------
-- Granty — JAWNIE tylko dla `authenticated`; anon dostaje zero (nawet SELECT),
-- bo w tym module nie ma nic publicznego. `REVOKE ALL` na obu rolach
-- (idempotentnie, przed grantami) i selektywny GRANT potem — ten sam wzorzec
-- co w `0001_init.sql` dla `gallery_items` / `chat_messages`.
-- ---------------------------------------------------------------------------
REVOKE ALL ON public.reference_boards FROM anon;
REVOKE ALL ON public.reference_boards FROM authenticated;
REVOKE ALL ON public.reference_items FROM anon;
REVOKE ALL ON public.reference_items FROM authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE
  ON TABLE public.reference_boards TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE
  ON TABLE public.reference_items TO authenticated;

ALTER TABLE public.reference_boards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reference_items ENABLE ROW LEVEL SECURITY;

-- ---- reference_boards: tylko właściciel ----
DROP POLICY IF EXISTS "reference_boards select own" ON public.reference_boards;
CREATE POLICY "reference_boards select own"
  ON public.reference_boards FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "reference_boards insert own" ON public.reference_boards;
CREATE POLICY "reference_boards insert own"
  ON public.reference_boards FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "reference_boards update own" ON public.reference_boards;
CREATE POLICY "reference_boards update own"
  ON public.reference_boards FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "reference_boards delete own" ON public.reference_boards;
CREATE POLICY "reference_boards delete own"
  ON public.reference_boards FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());

-- ---- reference_items: przez właściciela tablicy ----
DROP POLICY IF EXISTS "reference_items select own" ON public.reference_items;
CREATE POLICY "reference_items select own"
  ON public.reference_items FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.reference_boards b
      WHERE b.id = reference_items.board_id AND b.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "reference_items insert own" ON public.reference_items;
CREATE POLICY "reference_items insert own"
  ON public.reference_items FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.reference_boards b
      WHERE b.id = reference_items.board_id AND b.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "reference_items update own" ON public.reference_items;
CREATE POLICY "reference_items update own"
  ON public.reference_items FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.reference_boards b
      WHERE b.id = reference_items.board_id AND b.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.reference_boards b
      WHERE b.id = reference_items.board_id AND b.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "reference_items delete own" ON public.reference_items;
CREATE POLICY "reference_items delete own"
  ON public.reference_items FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.reference_boards b
      WHERE b.id = reference_items.board_id AND b.user_id = auth.uid()
    )
  );
