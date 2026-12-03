create table if not exists public.places (
  id integer primary key,
  name text not null,
  category text not null,
  location text not null,
  rating numeric(2, 1) not null check (rating >= 0 and rating <= 5),
  image text not null,
  description text not null
);

grant usage on schema public to authenticated;

alter table public.places enable row level security;

drop policy if exists "Authenticated users can read places" on public.places;
create policy "Authenticated users can read places"
  on public.places for select to authenticated
  using (true);

grant select on public.places to authenticated;

insert into public.places (id, name, category, location, rating, image, description)
values
  (1, 'อุทยานประวัติศาสตร์สุโขทัย', 'ประวัติศาสตร์', 'อำเภอเมืองสุโขทัย', 4.9, 'https://images.unsplash.com/photo-1548013146-72479768bada?w=900', 'แหล่งมรดกโลกที่รวบรวมโบราณสถานและสถาปัตยกรรมอันงดงามของอาณาจักรสุโขทัย'),
  (2, 'วัดศรีชุม', 'ประวัติศาสตร์', 'อำเภอเมืองสุโขทัย', 4.8, 'https://images.unsplash.com/photo-1563492065599-3520f775eeed?w=900', 'สถานที่ประดิษฐานพระอจนะ พระพุทธรูปองค์ใหญ่ที่มีความสำคัญทางประวัติศาสตร์'),
  (3, 'วัดมหาธาตุ', 'ประวัติศาสตร์', 'อำเภอเมืองสุโขทัย', 4.9, 'https://commons.wikimedia.org/wiki/Special:FilePath/Central_temple_of_Wat_Mahathat.jpg?width=900', 'โบราณสถานสำคัญใจกลางเมืองเก่าสุโขทัย โดดเด่นด้วยเจดีย์และสถาปัตยกรรมโบราณ'),
  (4, 'อุทยานแห่งชาติรามคำแหง', 'ธรรมชาติ', 'อำเภอคีรีมาศ', 4.8, 'https://images.unsplash.com/photo-1470770841072-f978cf4d019e?w=900', 'แหล่งท่องเที่ยวธรรมชาติที่มีภูเขา ป่าไม้ และทิวทัศน์ที่สวยงาม'),
  (5, 'กิจกรรมปั่นจักรยานชมเมืองเก่า', 'กิจกรรม', 'อุทยานประวัติศาสตร์สุโขทัย', 4.7, 'https://images.unsplash.com/photo-1541625602330-2277a4c46182?w=900', 'เพลิดเพลินกับการปั่นจักรยานชมโบราณสถานและบรรยากาศเมืองเก่า'),
  (6, 'ที่พักบรรยากาศธรรมชาติ', 'ที่พัก', 'จังหวัดสุโขทัย', 4.6, 'https://images.unsplash.com/photo-1445019980597-93fa8acb246c?w=900', 'พักผ่อนในบรรยากาศสบาย ๆ พร้อมสัมผัสธรรมชาติระหว่างการเดินทาง'),
  (7, 'อาหารพื้นเมืองสุโขทัย', 'ร้านอาหาร', 'จังหวัดสุโขทัย', 4.7, 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=900', 'ค้นพบอาหารท้องถิ่นและรสชาติที่เป็นเอกลักษณ์ของจังหวัดสุโขทัย')
on conflict (id) do update set
  name = excluded.name,
  category = excluded.category,
  location = excluded.location,
  rating = excluded.rating,
  image = excluded.image,
  description = excluded.description;

create table if not exists public.favorites (
  user_id uuid not null references auth.users(id) on delete cascade,
  place_id integer not null references public.places(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, place_id)
);

alter table public.favorites enable row level security;

drop policy if exists "Users can read their own favorites" on public.favorites;
create policy "Users can read their own favorites"
  on public.favorites for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can add their own favorites" on public.favorites;
create policy "Users can add their own favorites"
  on public.favorites for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can remove their own favorites" on public.favorites;
create policy "Users can remove their own favorites"
  on public.favorites for delete to authenticated
  using ((select auth.uid()) = user_id);

grant select, insert, delete on public.favorites to authenticated;
