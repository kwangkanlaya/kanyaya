"use client";

import {
  Suspense,
  useEffect,
  useMemo,
  useState,
  type KeyboardEvent,
} from "react";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient, isSupabaseConfigured } from "./client";
import type { PlaceRow } from "./database.types";

type Place = PlaceRow;

const categories = [
  { name: "ทั้งหมด", icon: "✦" },
  { name: "ประวัติศาสตร์", icon: "🏛️" },
  { name: "ธรรมชาติ", icon: "🌳" },
  { name: "กิจกรรม", icon: "🚲" },
  { name: "ที่พัก", icon: "🏨" },
  { name: "ร้านอาหาร", icon: "🍜" },
];

const navigation = [
  { name: "หน้าหลัก", icon: "⌂" },
  { name: "สำรวจ", icon: "⌕" },
  { name: "รายการโปรด", icon: "♡" },
  { name: "บัญชี", icon: "♙" },
];

type PlaceCardProps = {
  place: Place;
  saved: boolean;
  pending: boolean;
  disabled: boolean;
  onToggleFavorite: (id: number) => void;
  onSelect: (place: Place) => void;
};

function PlaceCard({
  place,
  saved,
  pending,
  disabled,
  onToggleFavorite,
  onSelect,
}: PlaceCardProps) {
  function openOnKeyboard(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onSelect(place);
    }
  }

  return (
    <article className="place-card">
      <div
        className="place-image"
        role="button"
        tabIndex={0}
        aria-label={`ดูรายละเอียด ${place.name}`}
        onClick={() => onSelect(place)}
        onKeyDown={openOnKeyboard}
      >
        <Image
          src={place.image}
          alt={place.name}
          fill
          sizes="(max-width: 600px) 100vw, (max-width: 1100px) 50vw, 33vw"
          unoptimized
        />
        <span className="category-label">{place.category}</span>
      </div>

      <button
        className={`heart ${saved ? "liked" : ""}`}
        onClick={() => onToggleFavorite(place.id)}
        aria-label={saved ? "นำออกจากรายการโปรด" : "เพิ่มรายการโปรด"}
        aria-pressed={saved}
        disabled={disabled || pending}
      >
        {saved ? "♥" : "♡"}
      </button>

      <div
        className="place-info"
        role="button"
        tabIndex={0}
        aria-label={`ดูรายละเอียด ${place.name}`}
        onClick={() => onSelect(place)}
        onKeyDown={openOnKeyboard}
      >
        <h3>{place.name}</h3>
        <p>📍 {place.location}</p>
        <div className="rating">
          ★ {place.rating.toFixed(1)}
          <span>แนะนำ</span>
        </div>
      </div>
    </article>
  );
}

function HomeContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const supabase = useMemo(() => {
    if (typeof window === "undefined" || !isSupabaseConfigured) {
      return null;
    }
    return createClient();
  }, []);
  const pageParam = searchParams.get("page");
  const page = navigation.some((item) => item.name === pageParam)
    ? pageParam
    : "หน้าหลัก";
  const categoryParam = searchParams.get("category");
  const category = categories.some((item) => item.name === categoryParam)
    ? categoryParam ?? "ทั้งหมด"
    : "ทั้งหมด";
  const [search, setSearch] = useState("");
  const [places, setPlaces] = useState<Place[]>([]);
  const [favorites, setFavorites] = useState<number[]>([]);
  const [pendingFavorites, setPendingFavorites] = useState<number[]>([]);
  const [selected, setSelected] = useState<Place | null>(null);
  const [userId, setUserId] = useState("");
  const [userContact, setUserContact] = useState("");
  const [accountError, setAccountError] = useState("");
  const [dataError, setDataError] = useState("");
  const [favoriteError, setFavoriteError] = useState("");
  const [dataLoading, setDataLoading] = useState(true);
  const [loadAttempt, setLoadAttempt] = useState(0);

  function navigate(nextPage: string, nextCategory = "ทั้งหมด") {
    const params = new URLSearchParams();
    if (nextPage !== "หน้าหลัก") {
      params.set("page", nextPage);
    }
    if (nextPage === "สำรวจ" && nextCategory !== "ทั้งหมด") {
      params.set("category", nextCategory);
    }
    const query = params.toString();
    router.push(query ? `/?${query}` : "/");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function updateExploreCategory(nextCategory: string) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("page", "สำรวจ");
    if (nextCategory === "ทั้งหมด") {
      params.delete("category");
    } else {
      params.set("category", nextCategory);
    }

    router.push(`/?${params.toString()}`, { scroll: false });
  }

  useEffect(() => {
    const client = supabase;
    if (!client) {
      setDataError(
        "ไม่พบการตั้งค่า Supabase กรุณาตรวจสอบ NEXT_PUBLIC_SUPABASE_URL และ NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
      );
      setDataLoading(false);
      return;
    }

    let active = true;
    setDataLoading(true);
    setDataError("");

    async function loadData(client: NonNullable<typeof supabase>) {
      const { data: userData, error: userError } = await client.auth.getUser();
      if (!active) {
        return;
      }
      if (userError) {
        throw userError;
      }
      if (!userData.user) {
        router.replace("/login");
        return;
      }

      setUserId(userData.user.id);
      setUserContact(userData.user.phone ?? userData.user.email ?? "");

      const [placesResult, favoritesResult] = await Promise.all([
        client
          .from("places")
          .select("id, name, category, location, rating, image, description")
          .order("id"),
        client
          .from("favorites")
          .select("place_id")
          .eq("user_id", userData.user.id),
      ]);

      if (!active) {
        return;
      }
      if (placesResult.error) {
        throw placesResult.error;
      }
      if (favoritesResult.error) {
        throw favoritesResult.error;
      }

      setPlaces(placesResult.data);
      setFavorites(favoritesResult.data.map((favorite) => favorite.place_id));
    }

    void loadData(client)
      .catch((error: unknown) => {
        if (active) {
          setDataError(
            error instanceof Error ? error.message : "โหลดข้อมูลจาก Supabase ไม่สำเร็จ",
          );
        }
      })
      .finally(() => {
        if (active) {
          setDataLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [supabase, router, loadAttempt]);

  function retryDataLoad() {
    setDataError("");
    setDataLoading(true);
    setLoadAttempt((attempt) => attempt + 1);
  }

  async function toggleFavorite(id: number) {
    if (!supabase || !userId) {
      setFavoriteError("กรุณาเข้าสู่ระบบก่อนบันทึกรายการโปรด");
      return;
    }
    if (pendingFavorites.includes(id)) {
      return;
    }

    const wasSaved = favorites.includes(id);
    setFavoriteError("");
    setPendingFavorites((previous) => [...previous, id]);

    try {
      const result = wasSaved
        ? await supabase
            .from("favorites")
            .delete()
            .eq("user_id", userId)
            .eq("place_id", id)
        : await supabase
            .from("favorites")
            .insert({ user_id: userId, place_id: id });

      if (result.error) {
        setFavoriteError(result.error.message);
        return;
      }

      setFavorites((previous) =>
        wasSaved
          ? previous.filter((placeId) => placeId !== id)
          : [...previous, id],
      );
    } catch (error) {
      setFavoriteError(
        error instanceof Error ? error.message : "บันทึกรายการโปรดไม่สำเร็จ",
      );
    } finally {
      setPendingFavorites((previous) =>
        previous.filter((placeId) => placeId !== id),
      );
    }
  }

  const filteredPlaces = useMemo(() => {
    return places.filter((place) => {
      const matchCategory =
        category === "ทั้งหมด" ||
        place.category === category;

      const matchSearch =
        place.name.toLowerCase().includes(search.toLowerCase()) ||
        place.location.toLowerCase().includes(search.toLowerCase());

      return matchCategory && matchSearch;
    });
  }, [category, places, search]);

  const favoritePlaces = places.filter((place) =>
    favorites.includes(place.id)
  );

  function goExplore(cat = "ทั้งหมด") {
    setSearch("");
    navigate("สำรวจ", cat);
  }

  async function signOut() {
    setAccountError("");

    if (!supabase) {
      setAccountError("ระบบล็อกอินยังไม่ได้ตั้งค่า Supabase");
      return;
    }

    try {
      const { error } = await supabase.auth.signOut();
      if (error) {
        setAccountError(error.message);
        return;
      }
      router.replace("/login");
    } catch (error) {
      setAccountError(
        error instanceof Error ? error.message : "ออกจากระบบไม่สำเร็จ",
      );
    }
  }

  return (
    <main className="app">
      <div className="content">

        {/* HEADER */}
        <header className="header">
          <div className="logo">
            <div className="logo-icon">✦</div>
            <div>
              <h2>สุโขทัย</h2>
              <small>TRAVEL GUIDE</small>
            </div>
          </div>

          <button
            className="bell"
            onClick={() => alert("ไม่มีการแจ้งเตือน")}
          >
            ♧
          </button>
        </header>

        {dataError && (
          <>
            <p className="auth-error" role="alert">
              โหลดข้อมูลจาก Supabase ไม่สำเร็จ: {dataError}
            </p>
            {supabase && (
              <button
                className="retry-button"
                type="button"
                onClick={retryDataLoad}
                disabled={dataLoading}
              >
                {dataLoading ? "กำลังโหลด..." : "ลองโหลดอีกครั้ง"}
              </button>
            )}
          </>
        )}
        {favoriteError && (
          <p className="auth-error" role="alert">
            บันทึกรายการโปรดไม่สำเร็จ: {favoriteError}
          </p>
        )}

        {/* HOME */}
        {page === "หน้าหลัก" && (
          <>
            <section className="hero">
              <Image
                src="https://images.unsplash.com/photo-1548013146-72479768bada?w=1200"
                alt="สถานที่ท่องเที่ยว"
                fill
                sizes="(max-width: 600px) 100vw, 760px"
                unoptimized
                preload
              />

              <div className="hero-shade" />

              <div className="hero-text">
                <span>DISCOVER SUKHOTHAI</span>
                <p>ออกเดินทางไปค้นพบ</p>
                <h1>สุโขทัย</h1>
                <p className="hero-sub">
                  เมืองแห่งประวัติศาสตร์และอารยธรรมไทย
                </p>

                <button onClick={() => goExplore()}>
                  เริ่มต้นสำรวจ →
                </button>
              </div>
            </section>

            <section className="section">
              <div className="heading">
                <div>
                  <small>EXPLORE CATEGORY</small>
                  <h2>เลือกตามความสนใจ</h2>
                </div>
              </div>

              <div className="categories">
                {categories.map((item) => (
                  <button
                    key={item.name}
                    onClick={() => goExplore(item.name)}
                  >
                    <span>{item.icon}</span>
                    <small>{item.name}</small>
                  </button>
                ))}
              </div>
            </section>

            <section className="section">
              <div className="heading">
                <div>
                  <small>POPULAR PLACES</small>
                  <h2>สถานที่ยอดนิยม</h2>
                </div>

                <button onClick={() => goExplore()}>
                  ดูทั้งหมด →
                </button>
              </div>

              <div className="horizontal">
                {dataLoading ? (
                  <div className="empty">กำลังโหลดข้อมูลสถานที่...</div>
                ) : dataError ? null : (
                  places.slice(0, 4).map((place) => (
                    <PlaceCard
                      key={place.id}
                      place={place}
                      saved={favorites.includes(place.id)}
                      pending={pendingFavorites.includes(place.id)}
                      disabled={dataLoading || !userId}
                      onToggleFavorite={toggleFavorite}
                      onSelect={setSelected}
                    />
                  ))
                )}
              </div>
            </section>

            <section className="banner">
              <div>
                <small>TRAVEL WITH US</small>
                <h2>ทุกการเดินทาง</h2>
                <h2>มีเรื่องราวเสมอ</h2>
                <p>ค้นพบเสน่ห์ของสุโขทัยไปด้วยกัน</p>

                <button onClick={() => goExplore()}>
                  ค้นหาสถานที่ →
                </button>
              </div>

              <span>🧭</span>
            </section>
          </>
        )}

        {/* EXPLORE */}
        {page === "สำรวจ" && (
          <>
            <section className="page-title">
              <small>DISCOVER SUKHOTHAI</small>
              <h1>ออกไปค้นพบสิ่งใหม่</h1>
              <p>ค้นหาสถานที่ท่องเที่ยวที่คุณสนใจ</p>
            </section>

            <div className="search">
              <span>⌕</span>

              <input
                placeholder="ค้นหาสถานที่..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />

              <button onClick={() => setSearch("")}>×</button>
            </div>

            <div className="filters">
              {categories.map((item) => (
                <button
                  key={item.name}
                  className={
                    category === item.name ? "active" : ""
                  }
                  onClick={() => updateExploreCategory(item.name)}
                >
                  {item.name}
                </button>
              ))}
            </div>

            <div className="list-heading">
              <h2>สถานที่ท่องเที่ยว</h2>
              <span>{filteredPlaces.length} แห่ง</span>
            </div>

            <div className="place-list">
              {dataLoading ? (
                <div className="empty">กำลังโหลดข้อมูลสถานที่...</div>
              ) : dataError ? null : filteredPlaces.length > 0 ? (
                filteredPlaces.map((place) => (
                  <PlaceCard
                    key={place.id}
                    place={place}
                    saved={favorites.includes(place.id)}
                    pending={pendingFavorites.includes(place.id)}
                    disabled={dataLoading || !userId}
                    onToggleFavorite={toggleFavorite}
                    onSelect={setSelected}
                  />
                ))
              ) : (
                <div className="empty">
                  <span>🔎</span>
                  <h3>ไม่พบสถานที่</h3>
                  <p>ลองเปลี่ยนคำค้นหาอีกครั้ง</p>

                  <button
                    onClick={() => {
                      setSearch("");
                      updateExploreCategory("ทั้งหมด");
                    }}
                  >
                    ล้างการค้นหา
                  </button>
                </div>
              )}
            </div>
          </>
        )}

        {/* FAVORITES */}
        {page === "รายการโปรด" && (
          <>
            <section className="page-title">
              <small>YOUR FAVORITES</small>
              <h1>สถานที่โปรด ♡</h1>
              <p>รวมสถานที่ที่คุณชื่นชอบ</p>
            </section>

            <div className="list-heading">
              <h2>รายการที่บันทึกไว้</h2>
              <span>{favoritePlaces.length} แห่ง</span>
            </div>

            <div className="place-list">
              {dataLoading ? (
                <div className="empty">กำลังโหลดรายการโปรด...</div>
              ) : dataError ? null : favoritePlaces.length ? (
                favoritePlaces.map((place) => (
                  <PlaceCard
                    key={place.id}
                    place={place}
                    saved={favorites.includes(place.id)}
                    pending={pendingFavorites.includes(place.id)}
                    disabled={dataLoading || !userId}
                    onToggleFavorite={toggleFavorite}
                    onSelect={setSelected}
                  />
                ))
              ) : (
                <div className="empty">
                  <span>♡</span>
                  <h3>ยังไม่มีรายการโปรด</h3>
                  <p>กดปุ่มหัวใจเพื่อบันทึกสถานที่ที่ชอบ</p>

                  <button onClick={() => goExplore()}>
                    สำรวจสถานที่
                  </button>
                </div>
              )}
            </div>
          </>
        )}

        {/* PROFILE */}
        {page === "บัญชี" && (
          <section className="profile">
            <div className="avatar">👤</div>

            <small>WELCOME TRAVELER</small>
            <h1>นักเดินทาง</h1>
            <p>
              ยินดีต้อนรับสู่ Sukhothai Travel Guide
            </p>
            <p>{userContact}</p>

            <div className="stats">
              <div>
                <strong>{dataLoading ? "…" : favorites.length}</strong>
                <span>รายการโปรด</span>
              </div>

              <div>
                <strong>{dataLoading ? "…" : places.length}</strong>
                <span>สถานที่แนะนำ</span>
              </div>
            </div>

            <div className="profile-menu">
              <button onClick={() => navigate("รายการโปรด")}>
                ♡ รายการโปรด <span>›</span>
              </button>

              <button onClick={() => navigate("สำรวจ")}>
                ⌕ สำรวจสถานที่ <span>›</span>
              </button>

              <button onClick={() => navigate("หน้าหลัก")}>
                ⌂ กลับหน้าหลัก <span>›</span>
              </button>
              {accountError && (
                <p className="auth-error" role="alert">
                  {accountError}
                </p>
              )}
              <button onClick={() => void signOut()}>
                ออกจากระบบ
              </button>
            </div>
          </section>
        )}
      </div>

      {/* BOTTOM NAVIGATION */}
      <nav className="bottom-nav">
        {navigation.map((item) => (
          <button
            key={item.name}
            className={
              page === item.name ? "selected" : ""
            }
            onClick={() => navigate(item.name)}
          >
            <span>{item.icon}</span>
            <small>{item.name}</small>
          </button>
        ))}
      </nav>

      {/* DETAIL MODAL */}
      {selected && (
        <div
          className="modal"
          onClick={() => setSelected(null)}
        >
          <section
            className="detail"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="detail-image">
              <Image
                src={selected.image}
                alt={selected.name}
                fill
                sizes="(max-width: 600px) 100vw, 460px"
                unoptimized
              />

              <button onClick={() => setSelected(null)}>
                ✕
              </button>
            </div>

            <div className="detail-content">
              <small>{selected.category}</small>
              <h2>{selected.name}</h2>
              <p>📍 {selected.location}</p>

              <div className="rating">
                ★ {selected.rating}
              </div>

              <h3>เกี่ยวกับสถานที่</h3>
              <p className="description">
                {selected.description}
              </p>

              <button
                className="save-button"
                onClick={() => void toggleFavorite(selected.id)}
                disabled={
                  dataLoading ||
                  !userId ||
                  pendingFavorites.includes(selected.id)
                }
              >
                {favorites.includes(selected.id)
                  ? "♥ บันทึกรายการโปรดแล้ว"
                  : "♡ เพิ่มในรายการโปรด"}
              </button>
            </div>
          </section>
        </div>
      )}

      {/* MODERN SAGE GREEN THEME */}
      <style jsx global>{`
        * {
          box-sizing: border-box;
        }

        body {
          margin: 0;
          background: #f4f5ef;
          color: #30483f;
          font-family: Arial, "Noto Sans Thai", sans-serif;
        }

        button {
          font-family: inherit;
          cursor: pointer;
          -webkit-tap-highlight-color: transparent;
          transition: all 0.2s ease;
        }

        button:hover {
          filter: brightness(0.96);
        }

        .app {
          width: 100%;
          max-width: 480px;
          min-height: 100vh;
          margin: auto;
          background: #fbfcf8;
          position: relative;
          overflow: hidden;
          color: #30483f;
        }

        .content {
          padding: 0 18px 110px;
          min-height: 100vh;
        }

        /* HEADER */

        .header {
          height: 76px;
          display: flex;
          align-items: center;
          justify-content: space-between;
        }

        .logo {
          display: flex;
          gap: 10px;
          align-items: center;
        }

        .logo-icon {
          width: 43px;
          height: 43px;
          background: #e5eee8;
          border-radius: 15px;
          display: grid;
          place-items: center;
          font-size: 24px;
          color: #315c50;
        }

        .logo h2 {
          font-size: 19px;
          margin: 0;
          color: #315c50;
        }

        .logo small {
          font-size: 9px;
          letter-spacing: 2px;
          color: #8ba398;
        }

        .bell {
          border: 0;
          background: #eaf1eb;
          width: 42px;
          height: 42px;
          border-radius: 14px;
          color: #315c50;
          font-size: 22px;
        }

        /* HERO */

        .hero {
          height: 355px;
          border-radius: 25px;
          position: relative;
          overflow: hidden;
          color: white;
        }

        .hero > img {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          object-fit: cover;
        }

        .hero-shade {
          position: absolute;
          inset: 0;
          background: linear-gradient(
            0deg,
            #172f29e8,
            #172f2960 55%,
            transparent
          );
        }

        .hero-text {
          position: absolute;
          left: 23px;
          right: 20px;
          bottom: 35px;
        }

        .hero-text > span {
          color: #d9e8d9;
          font-size: 10px;
          letter-spacing: 2px;
        }

        .hero-text p {
          font-size: 14px;
          margin: 12px 0 3px;
        }

        .hero-text h1 {
          font-size: 43px;
          margin: 0;
          font-weight: 900;
        }

        .hero-text .hero-sub {
          font-size: 12px;
          margin: 8px 0 18px;
        }

        .hero-text button,
        .banner button {
          background: #315c50;
          color: #ffffff;
          border: 0;
          border-radius: 30px;
          padding: 12px 20px;
          font-size: 12px;
          font-weight: bold;
        }

        .hero-text button:hover,
        .banner button:hover {
          background: #24483e;
        }

        /* SECTIONS */

        .section {
          margin-top: 29px;
        }

        .heading {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 15px;
        }

        .heading small,
        .page-title small {
          color: #67917c;
          font-size: 9px;
          letter-spacing: 1.5px;
          font-weight: bold;
        }

        .heading h2 {
          font-size: 18px;
          margin: 5px 0;
          color: #30483f;
        }

        .heading > button {
          border: 0;
          background: none;
          color: #51816a;
          font-size: 11px;
        }

        /* CATEGORIES */

        .categories {
          display: flex;
          overflow-x: auto;
          gap: 13px;
          scrollbar-width: none;
          padding-bottom: 8px;
        }

        .categories button {
          flex: 0 0 72px;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 8px;
          border: 0;
          background: none;
          color: #45675a;
        }

        .categories button span {
          width: 60px;
          height: 60px;
          border-radius: 20px;
          background: #eaf1eb;
          display: grid;
          place-items: center;
          font-size: 24px;
        }

        .categories button small {
          font-size: 10px;
        }

        /* PLACE CARDS */

        .horizontal {
          display: flex;
          overflow-x: auto;
          gap: 13px;
          scrollbar-width: none;
        }

        .place-card {
          width: 100%;
          flex-shrink: 0;
          position: relative;
          background: #ffffff;
          border: 1px solid #e8eee7;
          box-shadow: 0 5px 18px #315c500a;
          border-radius: 19px;
          overflow: hidden;
          margin-bottom: 14px;
          transition: transform 0.25s, box-shadow 0.25s;
        }

        .place-card:hover {
          transform: translateY(-3px);
          box-shadow: 0 10px 24px #315c5018;
        }

        .horizontal .place-card {
          width: 235px;
        }

        .place-image {
          height: 165px;
          position: relative;
          cursor: pointer;
          background: #e8eee7;
        }

        .place-image:focus-visible,
        .place-info:focus-visible {
          outline: 2px solid #315c50;
          outline-offset: -2px;
        }

        .place-image img {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }

        .category-label {
          position: absolute;
          top: 12px;
          left: 12px;
          padding: 6px 10px;
          border-radius: 20px;
          background: #f3f7f1ed;
          color: #315c50;
          font-size: 9px;
        }

        .heart {
          position: absolute;
          right: 11px;
          top: 11px;
          width: 35px;
          height: 35px;
          border: 0;
          background: white;
          border-radius: 50%;
          font-size: 20px;
          color: #a4b3a8;
          z-index: 2;
        }

        .heart.liked {
          color: #df746d;
        }

        .place-info {
          padding: 12px 13px 15px;
          cursor: pointer;
        }

        .place-info h3 {
          font-size: 13px;
          margin: 0 0 8px;
          color: #30483f;
        }

        .place-info p {
          font-size: 10px;
          color: #879a8d;
          margin: 0 0 8px;
        }

        .rating {
          font-size: 11px;
          font-weight: bold;
          color: #c39a50;
        }

        .rating span {
          margin-left: 7px;
          background: #f2f5ed;
          color: #678474;
          border-radius: 12px;
          padding: 4px 8px;
          font-size: 9px;
        }

        /* BANNER */

        .banner {
          margin-top: 20px;
          padding: 22px;
          min-height: 160px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          border-radius: 22px;
          background: linear-gradient(
            120deg,
            #e7efe6,
            #f2f2e7
          );
        }

        .banner small {
          color: #678474;
          letter-spacing: 1px;
          font-size: 9px;
        }

        .banner h2 {
          color: #315c50;
          font-size: 17px;
          margin: 6px 0;
        }

        .banner p {
          font-size: 10px;
          color: #7c9385;
        }

        .banner > span {
          font-size: 42px;
        }

        /* PAGE TITLE */

        .page-title {
          padding: 25px 0 18px;
        }

        .page-title h1 {
          font-size: 24px;
          margin: 9px 0;
          color: #30483f;
        }

        .page-title p {
          font-size: 12px;
          color: #879a8d;
        }

        /* SEARCH */

        .search {
          height: 51px;
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 0 14px;
          border: 1px solid #e5ece5;
          border-radius: 15px;
          background: #ffffff;
        }

        .search span {
          font-size: 24px;
          color: #5d9079;
        }

        .search input {
          flex: 1;
          width: 0;
          border: 0;
          outline: none;
          font-size: 12px;
          background: transparent;
          color: #30483f;
        }

        .search input::placeholder {
          color: #a5b4a8;
        }

        .search button {
          border: 0;
          background: none;
          color: #879a8d;
        }

        /* FILTERS */

        .filters {
          display: flex;
          gap: 8px;
          overflow-x: auto;
          padding: 16px 0;
          scrollbar-width: none;
        }

        .filters button {
          flex-shrink: 0;
          border: 1px solid #e4ebe3;
          background: #ffffff;
          color: #6e8276;
          padding: 9px 14px;
          border-radius: 25px;
          font-size: 10px;
        }

        .filters button.active {
          background: #315c50;
          color: white;
          border-color: #315c50;
        }

        /* LIST */

        .list-heading {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin: 14px 0;
        }

        .list-heading h2 {
          font-size: 16px;
          color: #30483f;
        }

        .list-heading span {
          font-size: 10px;
          color: #67917c;
        }

        .place-list .place-image {
          height: 175px;
        }

        /* EMPTY */

        .empty {
          text-align: center;
          padding: 65px 10px;
        }

        .empty > span {
          font-size: 45px;
          color: #75a895;
        }

        .empty h3 {
          font-size: 17px;
          color: #315c50;
        }

        .empty p {
          font-size: 12px;
          color: #879a8d;
        }

        .empty button {
          border: 0;
          border-radius: 25px;
          padding: 12px 20px;
          background: #315c50;
          color: white;
        }

        .retry-button {
          margin: 10px 0 16px;
          padding: 9px 14px;
          border: 1px solid #dce5dc;
          border-radius: 12px;
          background: #ffffff;
          color: #315c50;
          font-size: 12px;
        }

        .retry-button:disabled {
          cursor: wait;
          opacity: 0.7;
        }

        /* PROFILE */

        .profile {
          text-align: center;
          padding-top: 45px;
        }

        .avatar {
          width: 100px;
          height: 100px;
          margin: auto auto 20px;
          background: #e8f0e8;
          border-radius: 35px;
          display: grid;
          place-items: center;
          font-size: 45px;
        }

        .profile > small {
          color: #67917c;
          letter-spacing: 2px;
        }

        .profile h1 {
          font-size: 25px;
          color: #315c50;
        }

        .profile > p {
          color: #879a8d;
          font-size: 12px;
        }

        .stats {
          display: flex;
          background: #edf3ec;
          border-radius: 20px;
          padding: 20px;
          margin: 30px 0;
        }

        .stats div {
          flex: 1;
          display: flex;
          flex-direction: column;
          gap: 6px;
        }

        .stats strong {
          font-size: 25px;
          color: #315c50;
        }

        .stats span {
          font-size: 11px;
          color: #718879;
        }

        .profile-menu {
          padding: 5px 15px;
          background: white;
          border: 1px solid #e8eee7;
          border-radius: 18px;
        }

        .profile-menu button {
          width: 100%;
          padding: 18px 5px;
          border: 0;
          border-bottom: 1px solid #edf0e9;
          background: white;
          text-align: left;
          font-size: 12px;
          color: #405c4e;
        }

        .profile-menu button:last-child {
          border-bottom: 0;
        }

        .profile-menu button span {
          float: right;
          color: #a5b4a8;
        }

        /* BOTTOM NAV */

        .bottom-nav {
          position: fixed;
          z-index: 20;
          bottom: 0;
          left: 50%;
          transform: translateX(-50%);
          width: 100%;
          max-width: 480px;
          height: calc(76px + env(safe-area-inset-bottom));
          padding: 8px 10px env(safe-area-inset-bottom);
          background: #fbfcf8ed;
          backdrop-filter: blur(16px);
          border-top: 1px solid #e8eee7;
          display: flex;
          align-items: center;
          justify-content: space-around;
        }

        .bottom-nav button {
          flex: 1;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 4px;
          border: 0;
          background: transparent;
          color: #9aaba0;
        }

        .bottom-nav button > span {
          font-size: 25px;
          line-height: 1.2;
        }

        .bottom-nav button small {
          font-size: 10px;
        }

        .bottom-nav button.selected {
          color: #315c50;
          font-weight: bold;
        }

        .bottom-nav button.selected > span {
          background: #e8f0e8;
          width: 48px;
          border-radius: 15px;
        }

        /* DETAIL MODAL */

        .modal {
          position: fixed;
          z-index: 50;
          inset: 0;
          background: #172f29b8;
          display: flex;
          align-items: flex-end;
          justify-content: center;
          padding: 12px;
        }

        .detail {
          width: 100%;
          max-width: 460px;
          max-height: 90vh;
          overflow-y: auto;
          background: #fbfcf8;
          border-radius: 25px;
        }

        .detail-image {
          height: 230px;
          position: relative;
        }

        .detail-image img {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }

        .detail-image button {
          position: absolute;
          top: 15px;
          right: 15px;
          border: 0;
          border-radius: 50%;
          width: 38px;
          height: 38px;
          background: white;
          color: #315c50;
        }

        .detail-content {
          padding: 22px;
        }

        .detail-content > small {
          color: #67917c;
        }

        .detail-content h2,
        .detail-content h3 {
          color: #315c50;
        }

        .detail-content h2 {
          font-size: 22px;
        }

        .detail-content p {
          font-size: 12px;
          color: #879a8d;
        }

        .detail-content h3 {
          font-size: 14px;
          margin-top: 25px;
        }

        .detail-content .description {
          line-height: 1.9;
          font-size: 13px;
        }

        .save-button {
          width: 100%;
          background: #315c50;
          color: white;
          border: 0;
          border-radius: 15px;
          padding: 15px;
          margin-top: 20px;
          font-weight: bold;
        }

        .save-button:hover {
          background: #24483e;
        }

        /* TABLET & DESKTOP */

        @media (min-width: 600px) {
          body {
            padding: 20px 0;
          }

          .app {
            border-radius: 28px;
            box-shadow: 0 0 40px #315c5015;
          }

          .bottom-nav {
            bottom: 20px;
            border-radius: 0 0 28px 28px;
          }
        }

        @media (max-width: 350px) {
          .content {
            padding-left: 12px;
            padding-right: 12px;
          }

          .hero {
            height: 320px;
          }
        }

        @media (min-width: 768px) {
          .app {
            max-width: 760px;
          }

          .bottom-nav {
            max-width: 760px;
          }

          .place-list {
            display: grid;
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 14px;
          }

          .place-list .place-card {
            margin-bottom: 0;
          }

          .horizontal .place-card {
            width: 260px;
          }
        }

        @media (min-width: 1100px) {
          .app {
            max-width: 960px;
          }

          .bottom-nav {
            max-width: 960px;
          }

          .content {
            padding-left: 30px;
            padding-right: 30px;
          }

          .place-list {
            grid-template-columns: repeat(3, minmax(0, 1fr));
          }
        }
      `}</style>
    </main>
  );
}

export default function Home() {
  return (
    <Suspense fallback={null}>
      <HomeContent />
    </Suspense>
  );
}