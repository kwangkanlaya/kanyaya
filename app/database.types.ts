export type PlaceRow = {
  id: number;
  name: string;
  category: string;
  location: string;
  rating: number;
  image: string;
  description: string;
};

export type FavoriteRow = {
  user_id: string;
  place_id: number;
  created_at: string;
};

export type Database = {
  public: {
    Tables: {
      places: {
        Row: PlaceRow;
        Insert: PlaceRow;
        Update: Partial<PlaceRow>;
        Relationships: [];
      };
      favorites: {
        Row: FavoriteRow;
        Insert: {
          user_id: string;
          place_id: number;
          created_at?: string;
        };
        Update: Partial<FavoriteRow>;
        Relationships: [
          {
            foreignKeyName: "favorites_place_id_fkey";
            columns: ["place_id"];
            isOneToOne: false;
            referencedRelation: "places";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
