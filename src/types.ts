export type Movement =
  | 'Expressionismo Alemao'
  | 'Nouvelle Vague'
  | 'Neorrealismo Italiano'
  | 'Cinema Noir'
  | 'Faroeste Classico'
  | 'Western Spaghetti'
  | 'Cinema Sovietico'
  | 'Cinema Japones Classico'
  | 'Horror Gotico'
  | 'Ficcao Cientifica Classica'
  | 'Cinema Brasileiro'
  | 'Nova Hollywood'
  | 'Cinema Europeu'

export type DirectorCollection =
  | 'Hitchcock'
  | 'Bergman'
  | 'Fellini'
  | 'Tarkovsky'
  | 'Kubrick'
  | 'Kurosawa'
  | 'Sergio Leone'
  | 'Godard'
  | 'Truffaut'
  | 'Antonioni'
  | 'Bunuel'
  | 'Fritz Lang'
  | 'Buster Keaton'
  | 'Murnau'
  | 'Vittorio De Sica'
  | 'Roberto Rossellini'
  | 'John Ford'
  | 'Howard Hawks'
  | 'Billy Wilder'
  | 'Orson Welles'
  | 'Glauber Rocha'
  | 'Nelson Pereira dos Santos'
  | 'Francis Ford Coppola'
  | 'Martin Scorsese'
  | 'Mario Bava'

export type PosterSize = '30x45' | '50x70' | '70x100'

export type FrameOption = 'Sem moldura' | 'Preta fosca' | 'Madeira escura' | 'Dourada fina'

export type CuratedFilm = {
  slug: string
  title: string
  originalTitle?: string
  query: string
  year: number
  decade: string
  country: string
  movement: Movement
  collections: DirectorCollection[]
  price: number
  edition: string
  palette: string
  note: string
}

export type CatalogFilm = CuratedFilm & {
  tmdbId?: number
  posterUrl?: string
  backdropUrl?: string
  overview: string
  genres: string[]
  runtime?: number
  voteAverage?: number
  voteCount?: number
  director?: string
  cast: string[]
  apiStatus: 'tmdb' | 'fallback'
}

export type CartItem = {
  slug: string
  title: string
  posterUrl?: string
  size: PosterSize
  frame: FrameOption
  unitPrice: number
  quantity: number
}
