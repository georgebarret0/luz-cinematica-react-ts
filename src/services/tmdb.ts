import { directorApiNames, movementDirectors } from '../data/curation'
import type { CatalogFilm, CuratedFilm, DirectorCollection, Movement } from '../types'

const TMDB_BASE_URL = 'https://api.themoviedb.org/3'
const TMDB_IMAGE_URL = 'https://image.tmdb.org/t/p'

const proxyUrl = (import.meta.env.VITE_TMDB_PROXY_URL as string | undefined) || (import.meta.env.PROD ? '/.netlify/functions/tmdb' : undefined)
const token = import.meta.env.PROD ? undefined : (import.meta.env.VITE_TMDB_TOKEN as string | undefined)
const apiKey = import.meta.env.PROD ? undefined : (import.meta.env.VITE_TMDB_API_KEY as string | undefined)

type TmdbSearchResult = {
  id: number
  title?: string
  name?: string
  original_title?: string
  overview?: string
  poster_path?: string | null
  backdrop_path?: string | null
  release_date?: string
  vote_average?: number
  vote_count?: number
  genre_ids?: number[]
}

type TmdbPersonResult = {
  id: number
  name: string
  known_for_department?: string
  popularity?: number
}

type TmdbMovieCredit = {
  id: number
  title?: string
  original_title?: string
  overview?: string
  poster_path?: string | null
  backdrop_path?: string | null
  release_date?: string
  vote_average?: number
  vote_count?: number
  genre_ids?: number[]
  job?: string
}

type TmdbDetails = TmdbSearchResult & {
  runtime?: number
  genres?: Array<{ id: number; name: string }>
  credits?: {
    crew?: Array<{ job?: string; name?: string }>
    cast?: Array<{ name?: string; order?: number }>
  }
}

const hasCredentials = Boolean(proxyUrl || token || apiKey)

const genreMap: Record<number, string> = {
  12: 'Aventura',
  14: 'Fantasia',
  16: 'Animação',
  18: 'Drama',
  27: 'Terror',
  28: 'Ação',
  35: 'Comédia',
  36: 'História',
  37: 'Faroeste',
  53: 'Suspense',
  80: 'Crime',
  878: 'Ficção científica',
  9648: 'Mistério',
  10402: 'Música',
  10749: 'Romance',
  10752: 'Guerra',
}

function buildUrl(path: string, params: Record<string, string | number | undefined> = {}) {
  const searchParams = new URLSearchParams({
    language: 'pt-BR',
    include_adult: 'false',
  })

  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== '') {
      searchParams.set(key, String(value))
    }
  })

  if (!token && apiKey) {
    searchParams.set('api_key', apiKey)
  }

  return `${TMDB_BASE_URL}${path}?${searchParams.toString()}`
}

function buildProxyUrl(path: string, params: Record<string, string | number | undefined> = {}) {
  const url = new URL(proxyUrl ?? '', window.location.origin)
  url.searchParams.set('path', path)

  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== '') {
      url.searchParams.set(key, String(value))
    }
  })

  return url.toString()
}

async function tmdbFetch<T>(path: string, params?: Record<string, string | number | undefined>): Promise<T> {
  const response = await fetch(proxyUrl ? buildProxyUrl(path, params) : buildUrl(path, params), {
    headers: !proxyUrl && token ? { Authorization: `Bearer ${token}` } : undefined,
  })

  if (!response.ok) {
    throw new Error(`TMDb request failed: ${response.status}`)
  }

  return response.json() as Promise<T>
}

function imageUrl(path?: string | null, size = 'w500') {
  return path ? `${TMDB_IMAGE_URL}/${size}${path}` : undefined
}

function yearFromDate(date?: string) {
  return Number(date?.slice(0, 4)) || 0
}

function decadeFromYear(year: number) {
  if (!year) {
    return 'Sem data'
  }

  return `${Math.floor(year / 10) * 10}`
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

function dynamicPrice(movieId: number) {
  return 119.9 + (movieId % 8) * 5
}

function creditGenres(genreIds?: number[], fallback?: Movement) {
  const genres = genreIds?.map((genreId) => genreMap[genreId]).filter((item): item is string => Boolean(item)) ?? []

  return genres.length ? genres : fallback ? [fallback] : ['Cinema clássico']
}

function fallbackOverview(film: CuratedFilm) {
  return `${film.note} Esta peça faz parte da curadoria ${film.movement}, com foco em cinema clássico, autoral e colecionismo visual.`
}

function toFallbackFilm(film: CuratedFilm): CatalogFilm {
  return {
    ...film,
    overview: fallbackOverview(film),
    genres: [film.movement],
    director: film.collections[0],
    cast: [],
    apiStatus: 'fallback',
  }
}

async function enrichFilm(film: CuratedFilm): Promise<CatalogFilm> {
  if (!hasCredentials) {
    return toFallbackFilm(film)
  }

  try {
    const search = await tmdbFetch<{ results: TmdbSearchResult[] }>('/search/movie', {
      query: film.query,
      year: film.year,
    })

    const match = search.results[0]

    if (!match) {
      return toFallbackFilm(film)
    }

    const details = await tmdbFetch<TmdbDetails>(`/movie/${match.id}`, {
      append_to_response: 'credits',
    })

    const director = details.credits?.crew?.find((person) => person.job === 'Director')?.name
    const cast =
      details.credits?.cast
        ?.slice()
        .sort((a, b) => (a.order ?? 999) - (b.order ?? 999))
        .slice(0, 4)
        .map((person) => person.name)
        .filter((name): name is string => Boolean(name)) ?? []

    return {
      ...film,
      tmdbId: details.id,
      title: details.title || match.title || film.title,
      originalTitle: details.original_title || film.originalTitle,
      posterUrl: imageUrl(details.poster_path || match.poster_path),
      backdropUrl: imageUrl(details.backdrop_path || match.backdrop_path, 'w1280'),
      overview: details.overview || match.overview || fallbackOverview(film),
      genres: details.genres?.map((genre) => genre.name) ?? [film.movement],
      runtime: details.runtime,
      voteAverage: details.vote_average ?? match.vote_average,
      voteCount: details.vote_count ?? match.vote_count,
      director: director || film.collections[0],
      cast,
      apiStatus: 'tmdb',
    }
  } catch (error) {
    console.warn('Falling back to local curation for', film.slug, error)
    return toFallbackFilm(film)
  }
}

function toDynamicFilm(
  credit: TmdbMovieCredit,
  director: DirectorCollection,
  movement?: Movement,
): CatalogFilm | null {
  const year = yearFromDate(credit.release_date)
  const title = credit.title || credit.original_title

  if (!title || !year || !credit.poster_path) {
    return null
  }

  return {
    slug: `${slugify(director)}-${credit.id}-${slugify(title)}`,
    tmdbId: credit.id,
    title,
    originalTitle: credit.original_title,
    query: title,
    year,
    decade: decadeFromYear(year),
    country: 'TMDb',
    movement: movement ?? 'Cinema Europeu',
    collections: [director],
    price: dynamicPrice(credit.id),
    edition: movement ? `${movement} selection` : `${director} selection`,
    palette: 'catalogo dinamico',
    note: `Filme carregado dinamicamente da filmografia de ${directorApiNames[director]}.`,
    posterUrl: imageUrl(credit.poster_path),
    backdropUrl: imageUrl(credit.backdrop_path, 'w1280'),
    overview: credit.overview || `Título encontrado dinamicamente na TMDb para a coleção ${director}.`,
    genres: creditGenres(credit.genre_ids, movement),
    voteAverage: credit.vote_average,
    voteCount: credit.vote_count,
    director: directorApiNames[director],
    cast: [],
    apiStatus: 'tmdb',
  }
}

async function findPersonId(director: DirectorCollection) {
  const searchName = directorApiNames[director]
  const response = await tmdbFetch<{ results: TmdbPersonResult[] }>('/search/person', {
    query: searchName,
  })

  const exactMatch = response.results.find((person) => person.name.toLowerCase() === searchName.toLowerCase())
  const directorMatch = response.results.find((person) => person.known_for_department === 'Directing')
  const bestMatch = exactMatch ?? directorMatch ?? response.results[0]

  return bestMatch?.id
}

export async function getDirectorCatalog(director: DirectorCollection, movement?: Movement) {
  if (!hasCredentials) {
    return []
  }

  const personId = await findPersonId(director)

  if (!personId) {
    return []
  }

  const credits = await tmdbFetch<{ crew: TmdbMovieCredit[] }>(`/person/${personId}/movie_credits`, {
    language: 'pt-BR',
  })

  return credits.crew
    .filter((credit) => credit.job === 'Director')
    .map((credit) => toDynamicFilm(credit, director, movement))
    .filter((film): film is CatalogFilm => Boolean(film))
    .sort((a, b) => a.year - b.year)
    .slice(0, 60)
}

export async function getMovementCatalog(movement: Movement) {
  const directors = movementDirectors[movement] ?? []
  const groups = await Promise.all(directors.map((director) => getDirectorCatalog(director, movement)))
  const byTmdbId = new Map<number, CatalogFilm>()

  groups.flat().forEach((film) => {
    if (!film.tmdbId) {
      return
    }

    const existing = byTmdbId.get(film.tmdbId)

    if (existing) {
      const collections = Array.from(new Set([...existing.collections, ...film.collections]))
      byTmdbId.set(film.tmdbId, { ...existing, collections })
      return
    }

    byTmdbId.set(film.tmdbId, film)
  })

  return Array.from(byTmdbId.values())
    .sort((a, b) => a.year - b.year)
    .slice(0, 72)
}

export async function getFilmDetails(film: CatalogFilm): Promise<CatalogFilm> {
  if (!hasCredentials || !film.tmdbId) {
    return film
  }

  const details = await tmdbFetch<TmdbDetails>(`/movie/${film.tmdbId}`, {
    append_to_response: 'credits',
  })

  const director = details.credits?.crew?.find((person) => person.job === 'Director')?.name
  const cast =
    details.credits?.cast
      ?.slice()
      .sort((a, b) => (a.order ?? 999) - (b.order ?? 999))
      .slice(0, 4)
      .map((person) => person.name)
      .filter((name): name is string => Boolean(name)) ?? []

  return {
    ...film,
    title: details.title || film.title,
    originalTitle: details.original_title || film.originalTitle,
    posterUrl: imageUrl(details.poster_path) || film.posterUrl,
    backdropUrl: imageUrl(details.backdrop_path, 'w1280') || film.backdropUrl,
    overview: details.overview || film.overview,
    genres: details.genres?.map((genre) => genre.name) ?? film.genres,
    runtime: details.runtime ?? film.runtime,
    voteAverage: details.vote_average ?? film.voteAverage,
    voteCount: details.vote_count ?? film.voteCount,
    director: director || film.director,
    cast: cast.length ? cast : film.cast,
    apiStatus: 'tmdb',
  }
}

export async function getCatalog(films: CuratedFilm[]) {
  const enriched = await Promise.all(films.map((film) => enrichFilm(film)))
  return enriched
}
