import { useEffect, useMemo, useState } from 'react'
import {
  ArrowRight,
  BadgePercent,
  Bookmark,
  Film,
  Heart,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Star,
  Ticket,
  X,
} from 'lucide-react'
import { curatedFilms, directorCollections, frameOptions, movementDirectors, movements, posterSizes } from './data/curation'
import { useLocalStorage } from './hooks/useLocalStorage'
import { getCatalog, getDirectorCatalog, getFilmDetails, getMovementCatalog } from './services/tmdb'
import type { CartItem, CatalogFilm, DirectorCollection, FrameOption, Movement, PosterSize } from './types'

const allMovements = 'Todos os movimentos'
const allDirectors = 'Todas as colecoes'
const allDecades = 'Todas as decadas'

type SortOrder = 'smart' | 'rating' | 'year-asc' | 'year-desc' | 'title'

const sortOptions: Array<{ value: SortOrder; label: string }> = [
  { value: 'smart', label: 'Ordem inteligente' },
  { value: 'rating', label: 'Nota TMDb' },
  { value: 'year-asc', label: 'Ano crescente' },
  { value: 'year-desc', label: 'Ano recente' },
  { value: 'title', label: 'Título A-Z' },
]

const currency = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
})

function priceFor(film: CatalogFilm, size: PosterSize, frame: FrameOption) {
  const sizeMultiplier = posterSizes.find((item) => item.label === size)?.multiplier ?? 1
  const framePrice = frameOptions.find((item) => item.label === frame)?.price ?? 0

  return Math.round((film.price * sizeMultiplier + framePrice) * 100) / 100
}

function weightedRating(film: CatalogFilm) {
  const rating = film.voteAverage ?? 0
  const votes = film.voteCount ?? 0
  const minimumVotes = 250
  const catalogMean = 6.8

  return (votes / (votes + minimumVotes)) * rating + (minimumVotes / (votes + minimumVotes)) * catalogMean
}

function sortCatalog(
  films: CatalogFilm[],
  sortOrder: SortOrder,
  director: DirectorCollection | typeof allDirectors,
  movement: Movement | typeof allMovements,
) {
  const order = [...films]
  const byTitle = (a: CatalogFilm, b: CatalogFilm) => a.title.localeCompare(b.title, 'pt-BR')
  const byYearAsc = (a: CatalogFilm, b: CatalogFilm) => a.year - b.year || byTitle(a, b)
  const byYearDesc = (a: CatalogFilm, b: CatalogFilm) => b.year - a.year || byTitle(a, b)
  const byRating = (a: CatalogFilm, b: CatalogFilm) => weightedRating(b) - weightedRating(a) || byYearAsc(a, b)

  if (sortOrder === 'rating') {
    return order.sort(byRating)
  }

  if (sortOrder === 'year-asc') {
    return order.sort(byYearAsc)
  }

  if (sortOrder === 'year-desc') {
    return order.sort(byYearDesc)
  }

  if (sortOrder === 'title') {
    return order.sort(byTitle)
  }

  if (director !== allDirectors) {
    return order.sort(byYearAsc)
  }

  if (movement !== allMovements) {
    return order.sort(byRating)
  }

  return order
}

function App() {
  const [catalog, setCatalog] = useState<CatalogFilm[]>([])
  const [dynamicCatalog, setDynamicCatalog] = useState<CatalogFilm[] | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isDynamicLoading, setIsDynamicLoading] = useState(false)
  const [dynamicContext, setDynamicContext] = useState('Curadoria inicial')
  const [searchTerm, setSearchTerm] = useState('')
  const [movement, setMovement] = useState<Movement | typeof allMovements>(allMovements)
  const [director, setDirector] = useState<DirectorCollection | typeof allDirectors>(allDirectors)
  const [decade, setDecade] = useState(allDecades)
  const [sortOrder, setSortOrder] = useState<SortOrder>('smart')
  const [selectedFilm, setSelectedFilm] = useState<CatalogFilm | null>(null)
  const [posterSize, setPosterSize] = useState<PosterSize>('50x70')
  const [frame, setFrame] = useState<FrameOption>('Preta fosca')
  const [cart, setCart] = useLocalStorage<CartItem[]>('luz-cinematica-cart', [])
  const [favorites, setFavorites] = useLocalStorage<string[]>('luz-cinematica-favorites', [])
  const [isCartOpen, setIsCartOpen] = useState(false)
  const [coupon, setCoupon] = useState('')

  useEffect(() => {
    let active = true

    getCatalog(curatedFilms).then((items) => {
      if (!active) {
        return
      }

      setCatalog(items)
      setIsLoading(false)
    })

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    let active = true

    async function loadDynamicCatalog() {
      if (director !== allDirectors) {
        setIsDynamicLoading(true)
        setDynamicContext(`Leitura dinâmica da TMDb: filmografia dirigida por ${director}.`)

        const items = await getDirectorCatalog(director)

        if (active) {
          setDynamicCatalog(items)
          setIsDynamicLoading(false)
        }

        return
      }

      if (movement !== allMovements) {
        const directors = movementDirectors[movement] ?? []
        setIsDynamicLoading(true)
        setDynamicContext(`Leitura dinâmica da TMDb: ${movement} usando diretor IN (${directors.join(', ')}).`)

        const items = await getMovementCatalog(movement)

        if (active) {
          setDynamicCatalog(items)
          setIsDynamicLoading(false)
        }

        return
      }

      setDynamicCatalog(null)
      setDynamicContext('Curadoria inicial')
      setIsDynamicLoading(false)
    }

    loadDynamicCatalog()

    return () => {
      active = false
    }
  }, [director, movement])

  const activeCatalog = dynamicCatalog ?? catalog

  const decades = useMemo(() => {
    return Array.from(new Set(activeCatalog.map((film) => film.decade))).sort()
  }, [activeCatalog])

  const filteredFilms = useMemo(() => {
    const normalizedSearch = searchTerm.trim().toLowerCase()

    const filtered = activeCatalog.filter((film) => {
      const matchesMovement = movement === allMovements || film.movement === movement
      const matchesDirector = director === allDirectors || film.collections.includes(director)
      const matchesDecade = decade === allDecades || film.decade === decade
      const searchable = [
        film.title,
        film.originalTitle,
        film.director,
        film.country,
        film.movement,
        ...film.collections,
        ...film.cast,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()

      return matchesMovement && matchesDirector && matchesDecade && searchable.includes(normalizedSearch)
    })

    return sortCatalog(filtered, sortOrder, director, movement)
  }, [activeCatalog, decade, director, movement, searchTerm, sortOrder])

  const heroFilm = useMemo(() => {
    return catalog.find((film) => film.slug === '2001-space-odyssey') ?? catalog[0]
  }, [catalog])
  const cartCount = cart.reduce((total, item) => total + item.quantity, 0)
  const subtotal = cart.reduce((total, item) => total + item.unitPrice * item.quantity, 0)
  const discount = coupon.trim().toUpperCase() === 'CINEMA10' ? subtotal * 0.1 : 0
  const total = subtotal - discount

  function resetFilters() {
    setSearchTerm('')
    setMovement(allMovements)
    setDirector(allDirectors)
    setDecade(allDecades)
    setSortOrder('smart')
  }

  function selectMovement(value: Movement | typeof allMovements) {
    setMovement(value)
    setDirector(allDirectors)
    setDecade(allDecades)
  }

  function selectDirector(value: DirectorCollection | typeof allDirectors) {
    setDirector(value)
    setMovement(allMovements)
    setDecade(allDecades)
  }

  function openFilm(film: CatalogFilm) {
    setSelectedFilm(film)

    getFilmDetails(film)
      .then((details) => {
        setSelectedFilm((current) => (current?.slug === film.slug ? details : current))
      })
      .catch(() => {
        setSelectedFilm(film)
      })
  }

  function toggleFavorite(slug: string) {
    setFavorites((current) =>
      current.includes(slug) ? current.filter((item) => item !== slug) : [...current, slug],
    )
  }

  function addToCart(film: CatalogFilm) {
    const unitPrice = priceFor(film, posterSize, frame)
    const itemKey = `${film.slug}-${posterSize}-${frame}`

    setCart((current) => {
      const existing = current.find((item) => `${item.slug}-${item.size}-${item.frame}` === itemKey)

      if (existing) {
        return current.map((item) =>
          `${item.slug}-${item.size}-${item.frame}` === itemKey
            ? { ...item, quantity: item.quantity + 1 }
            : item,
        )
      }

      return [
        ...current,
        {
          slug: film.slug,
          title: film.title,
          posterUrl: film.posterUrl,
          size: posterSize,
          frame,
          unitPrice,
          quantity: 1,
        },
      ]
    })
    setIsCartOpen(true)
  }

  function updateQuantity(item: CartItem, quantity: number) {
    const itemKey = `${item.slug}-${item.size}-${item.frame}`

    if (quantity <= 0) {
      setCart((current) => current.filter((cartItem) => `${cartItem.slug}-${cartItem.size}-${cartItem.frame}` !== itemKey))
      return
    }

    setCart((current) =>
      current.map((cartItem) =>
        `${cartItem.slug}-${cartItem.size}-${cartItem.frame}` === itemKey ? { ...cartItem, quantity } : cartItem,
      ),
    )
  }

  return (
    <main className="cinema-shell text-[var(--paper)]">
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#080606]/82 backdrop-blur-xl">
        <nav className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 lg:px-8">
          <a href="#topo" className="flex items-center gap-3">
            <span className="brand-mark grid h-10 w-10 place-items-center text-sm font-black tracking-[0.12em] text-[var(--gold)]">
              LC
            </span>
            <span>
              <span className="block font-serif text-lg leading-none">Luz Cinemática</span>
              <span className="text-xs uppercase tracking-[0.22em] text-[var(--muted)]">Poster store demo</span>
            </span>
          </a>

          <div className="hidden items-center gap-6 text-sm text-[var(--paper-soft)] md:flex">
            <a className="transition hover:text-white" href="#catalogo">
              Catálogo
            </a>
            <a className="transition hover:text-white" href="#curadoria">
              Curadoria
            </a>
            <a className="transition hover:text-white" href="#checkout">
              Checkout
            </a>
          </div>

          <button
            type="button"
            className="secondary-button relative inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold"
            onClick={() => setIsCartOpen(true)}
          >
            <ShoppingBag size={17} />
            Carrinho
            {cartCount > 0 && (
              <span className="grid h-5 min-w-[1.25rem] place-items-center rounded-full bg-[var(--carmine)] px-1 text-xs text-white">
                {cartCount}
              </span>
            )}
          </button>
        </nav>
      </header>

      <section id="topo" className="relative mx-auto grid max-w-7xl gap-12 px-5 py-12 lg:grid-cols-[0.92fr_1.08fr] lg:px-8 lg:py-20">
        <div className="flex flex-col justify-center">
          <p className="catalogue-label">Cinemateca boutique | TMDb API | React + TypeScript</p>
          <h1 className="mt-5 max-w-3xl font-serif text-5xl leading-[0.95] tracking-tight text-white sm:text-6xl lg:text-7xl">
            Pôsteres para filmes que atravessaram o tempo.
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-8 text-[var(--paper-soft)]">
            Loja fictícia de cinema clássico, autoral e de culto. A curadoria é editorial; os dados de filmes são
            enriquecidos por API externa quando a chave local está configurada.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <a href="#catalogo" className="primary-button inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-bold text-white">
              Explorar catálogo
              <ArrowRight size={17} />
            </a>
            <button
              type="button"
              className="secondary-button inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-bold text-[var(--paper)]"
              onClick={() => {
                selectMovement('Cinema Brasileiro')
                document.getElementById('catalogo')?.scrollIntoView({ behavior: 'smooth' })
              }}
            >
              <Film size={17} />
              Ver cinema brasileiro
            </button>
          </div>

          <div className="mt-10 grid max-w-xl grid-cols-3 gap-3">
            {[
              [String(activeCatalog.length || 24), 'pôsteres carregados'],
              [String(directorCollections.length), 'diretores'],
              ['API', 'TMDb ready'],
            ].map(([value, label]) => (
              <div key={label} className="glass-panel rounded-2xl p-4">
                <strong className="block text-2xl text-white">{value}</strong>
                <span className="mt-1 block text-xs uppercase tracking-[0.16em] text-[var(--muted)]">{label}</span>
              </div>
            ))}
          </div>
        </div>

        <HeroFeature film={heroFilm} isFavorite={Boolean(heroFilm && favorites.includes(heroFilm.slug))} onFavorite={toggleFavorite} />
      </section>

      <section className="marquee-line">
        <div className="flex gap-10 py-3 text-xs uppercase tracking-[0.22em] text-[var(--paper-soft)]">
          {[...movements, ...directorCollections, ...movements, ...directorCollections].map((item, index) => (
            <span key={`${item}-${index}`}>{item}</span>
          ))}
        </div>
      </section>

      <section id="catalogo" className="mx-auto max-w-7xl px-5 py-14 lg:px-8 lg:py-20">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="catalogue-label">Catálogo curatorial</p>
            <h2 className="mt-3 font-serif text-4xl text-white sm:text-5xl">Movimentos, diretores e pôsteres.</h2>
          </div>
          <p className="max-w-xl text-sm leading-7 text-[var(--paper-soft)]">
            A loja simula preço, tamanho, moldura, favoritos, carrinho e checkout. A camada de curadoria local organiza
            os filmes por movimento e coleção; a API entra para enriquecer os dados.
          </p>
        </div>

        <div className="glass-panel mt-8 grid gap-3 rounded-3xl p-4 lg:grid-cols-[1.1fr_0.9fr_0.9fr_0.7fr_0.8fr_auto]">
          <label className="relative">
            <Search className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[var(--muted)]" size={17} />
            <input
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              className="filter-control h-12 w-full rounded-2xl pl-11 pr-4 text-sm"
              placeholder="Buscar filme, diretor, país..."
            />
          </label>

          <select value={movement} onChange={(event) => selectMovement(event.target.value as Movement | typeof allMovements)} className="filter-control h-12 rounded-2xl px-4 text-sm">
            <option>{allMovements}</option>
            {movements.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>

          <select value={director} onChange={(event) => selectDirector(event.target.value as DirectorCollection | typeof allDirectors)} className="filter-control h-12 rounded-2xl px-4 text-sm">
            <option>{allDirectors}</option>
            {directorCollections.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>

          <select value={decade} onChange={(event) => setDecade(event.target.value)} className="filter-control h-12 rounded-2xl px-4 text-sm">
            <option>{allDecades}</option>
            {decades.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>

          <select value={sortOrder} onChange={(event) => setSortOrder(event.target.value as SortOrder)} className="filter-control h-12 rounded-2xl px-4 text-sm">
            {sortOptions.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>

          <button type="button" onClick={resetFilters} className="secondary-button inline-flex h-12 items-center justify-center gap-2 rounded-2xl px-4 text-sm font-semibold">
            <SlidersHorizontal size={16} />
            Limpar
          </button>
        </div>

        <div className="mt-5 flex flex-col gap-2 text-sm text-[var(--paper-soft)] sm:flex-row sm:items-center sm:justify-between">
          <p>{dynamicContext}</p>
          <p>
            {isDynamicLoading
              ? 'Buscando na TMDb...'
              : `${filteredFilms.length} pôsteres em exibição | ${sortOptions.find((item) => item.value === sortOrder)?.label}`}
          </p>
        </div>

        {isLoading || isDynamicLoading ? (
          <LoadingGrid />
        ) : filteredFilms.length > 0 ? (
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filteredFilms.map((film) => (
              <PosterCard
                key={film.slug}
                film={film}
                isFavorite={favorites.includes(film.slug)}
                onOpen={openFilm}
                onFavorite={toggleFavorite}
              />
            ))}
          </div>
        ) : (
          <div className="glass-panel mt-8 rounded-3xl p-10 text-center">
            <Film className="mx-auto text-[var(--gold)]" size={42} />
            <h3 className="mt-4 font-serif text-3xl text-white">Nada nessa sessão.</h3>
            <p className="mx-auto mt-3 max-w-lg text-sm leading-7 text-[var(--paper-soft)]">
              Essa curadoria não encontrou filmes para o filtro atual. Limpa os filtros ou busca por outro diretor.
            </p>
          </div>
        )}
      </section>

      <section id="curadoria" className="mx-auto grid max-w-7xl gap-5 px-5 pb-16 lg:grid-cols-3 lg:px-8 lg:pb-24">
        {[
          ['Curadoria própria', 'Movimentos e diretores são definidos localmente, sem depender da classificação da API.'],
          ['API real', 'A TMDb entra para pôster, sinopse, elenco, duração e ficha técnica quando o token está configurado.'],
          ['E-commerce fake', 'Carrinho, cupom, tamanhos e molduras simulam um fluxo de compra sem transação real.'],
        ].map(([title, text]) => (
          <article key={title} className="glass-panel rounded-3xl p-6">
            <Sparkles className="text-[var(--gold)]" size={24} />
            <h3 className="mt-5 text-xl font-bold text-white">{title}</h3>
            <p className="mt-3 text-sm leading-7 text-[var(--paper-soft)]">{text}</p>
          </article>
        ))}
      </section>

      {selectedFilm && (
        <FilmDetail
          film={selectedFilm}
          isFavorite={favorites.includes(selectedFilm.slug)}
          posterSize={posterSize}
          frame={frame}
          onClose={() => setSelectedFilm(null)}
          onFavorite={toggleFavorite}
          onSizeChange={setPosterSize}
          onFrameChange={setFrame}
          onAddToCart={addToCart}
        />
      )}

      <CartDrawer
        cart={cart}
        isOpen={isCartOpen}
        coupon={coupon}
        subtotal={subtotal}
        discount={discount}
        total={total}
        onClose={() => setIsCartOpen(false)}
        onCouponChange={setCoupon}
        onQuantityChange={updateQuantity}
        onClear={() => setCart([])}
      />

      <footer id="checkout" className="border-t border-white/10 px-5 py-8 lg:px-8">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 text-sm text-[var(--muted)] lg:flex-row lg:items-center lg:justify-between">
          <p>Luz Cinemática é um projeto demonstrativo de portfólio. Não realiza vendas reais.</p>
          <p>Dados e imagens via TMDb quando configurado. Este projeto não é endossado pela TMDb.</p>
        </div>
      </footer>
    </main>
  )
}

function HeroFeature({
  film,
  isFavorite,
  onFavorite,
}: {
  film?: CatalogFilm
  isFavorite: boolean
  onFavorite: (slug: string) => void
}) {
  if (!film) {
    return <div className="glass-panel min-h-[34rem] rounded-[2rem]" />
  }

  return (
    <article className="glass-panel relative overflow-hidden rounded-[2rem] p-5">
      {film.backdropUrl && <img className="absolute inset-0 h-full w-full object-cover opacity-[0.24]" src={film.backdropUrl} alt="" />}
      <div className="absolute inset-0 bg-gradient-to-t from-[#080606] via-[#080606]/78 to-[#080606]/26" />
      <div className="relative grid gap-6 sm:grid-cols-[0.48fr_0.52fr] sm:items-end">
        <div className="poster-media aspect-[2/3] rounded-[1.4rem]">
          {film.posterUrl ? <img src={film.posterUrl} alt={`Pôster de ${film.title}`} /> : <PosterPlaceholder title={film.title} />}
        </div>
        <div className="pb-2">
          <p className="catalogue-label">{film.edition}</p>
          <h2 className="mt-3 font-serif text-4xl leading-none text-white">{film.title}</h2>
          <p className="mt-2 text-sm text-[var(--gold)]">
            {film.year} | {film.country} | {film.movement}
          </p>
          <p className="mt-5 line-clamp-5 text-sm leading-7 text-[var(--paper-soft)]">{film.overview}</p>
          <button
            type="button"
            className="secondary-button mt-6 inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold"
            onClick={() => onFavorite(film.slug)}
          >
            <Heart size={16} fill={isFavorite ? 'currentColor' : 'none'} />
            {isFavorite ? 'Favoritado' : 'Favoritar pôster'}
          </button>
        </div>
      </div>
    </article>
  )
}

function PosterCard({
  film,
  isFavorite,
  onOpen,
  onFavorite,
}: {
  film: CatalogFilm
  isFavorite: boolean
  onOpen: (film: CatalogFilm) => void
  onFavorite: (slug: string) => void
}) {
  return (
    <article className="poster-card overflow-hidden rounded-[1.4rem] border border-white/10 bg-white/[0.025]">
      <button type="button" className="poster-media block aspect-[2/3] w-full text-left" onClick={() => onOpen(film)}>
        {film.posterUrl ? <img src={film.posterUrl} alt={`Pôster de ${film.title}`} loading="lazy" /> : <PosterPlaceholder title={film.title} />}
      </button>
      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="catalogue-label">{film.collections[0] ?? film.movement}</p>
            <h3 className="mt-2 min-h-14 text-lg font-bold leading-tight text-white">{film.title}</h3>
          </div>
          <button
            type="button"
            className="secondary-button grid h-10 w-10 shrink-0 place-items-center rounded-full text-[var(--paper)]"
            aria-label={isFavorite ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
            onClick={() => onFavorite(film.slug)}
          >
            <Heart size={17} fill={isFavorite ? 'currentColor' : 'none'} />
          </button>
        </div>

        <p className="mt-3 text-sm text-[var(--muted)]">
          {film.year} | {film.country} | {film.decade}
        </p>
        <p className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[var(--gold)]">
          <Star size={13} fill="currentColor" />
          {film.voteAverage ? `TMDb ${film.voteAverage.toFixed(1)}${film.voteCount ? ` · ${film.voteCount}` : ''}` : 'Sem nota'}
        </p>
        <p className="mt-3 line-clamp-2 text-sm leading-6 text-[var(--paper-soft)]">{film.note}</p>

        <div className="mt-5 flex items-center justify-between">
          <strong className="text-lg text-white">{currency.format(film.price)}</strong>
          <button type="button" className="primary-button rounded-full px-4 py-2 text-sm font-bold text-white" onClick={() => onOpen(film)}>
            Ver edição
          </button>
        </div>
      </div>
    </article>
  )
}

function PosterPlaceholder({ title }: { title: string }) {
  return (
    <div className="film-placeholder">
      <span>{title}</span>
    </div>
  )
}

function FilmDetail({
  film,
  isFavorite,
  posterSize,
  frame,
  onClose,
  onFavorite,
  onSizeChange,
  onFrameChange,
  onAddToCart,
}: {
  film: CatalogFilm
  isFavorite: boolean
  posterSize: PosterSize
  frame: FrameOption
  onClose: () => void
  onFavorite: (slug: string) => void
  onSizeChange: (size: PosterSize) => void
  onFrameChange: (frame: FrameOption) => void
  onAddToCart: (film: CatalogFilm) => void
}) {
  const computedPrice = priceFor(film, posterSize, frame)

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/72 p-4 backdrop-blur-xl">
      <div className="mx-auto my-4 grid max-w-6xl gap-0 overflow-hidden rounded-[2rem] border border-white/10 bg-[#100c0c] shadow-2xl lg:grid-cols-[0.9fr_1.1fr]">
        <div className="poster-media min-h-[30rem]">
          {film.posterUrl ? <img src={film.posterUrl} alt={`Pôster de ${film.title}`} /> : <PosterPlaceholder title={film.title} />}
        </div>

        <div className="p-6 sm:p-8">
          <div className="flex items-center justify-between gap-4">
            <p className="catalogue-label">{film.apiStatus === 'tmdb' ? 'Dados via TMDb' : 'Fallback local'}</p>
            <button type="button" className="secondary-button grid h-10 w-10 place-items-center rounded-full" onClick={onClose}>
              <X size={18} />
            </button>
          </div>

          <h2 className="mt-5 font-serif text-4xl leading-none text-white sm:text-5xl">{film.title}</h2>
          <p className="mt-3 text-sm text-[var(--gold)]">
            {film.year} | {film.country} | {film.movement}
          </p>
          <p className="mt-6 text-sm leading-7 text-[var(--paper-soft)]">{film.overview}</p>

          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            <Info label="Direção" value={film.director ?? (film.collections.join(', ') || 'Curadoria editorial')} />
            <Info label="Duração" value={film.runtime ? `${film.runtime} min` : 'Nao informada'} />
            <Info
              label="Nota"
              value={film.voteAverage ? `TMDb ${film.voteAverage.toFixed(1)}${film.voteCount ? ` · ${film.voteCount} votos` : ''}` : 'Nao informada'}
            />
            <Info label="Gêneros" value={film.genres.slice(0, 3).join(', ')} />
            <Info label="Elenco" value={film.cast.length ? film.cast.join(', ') : 'Nao informado'} />
          </div>

          <div className="mt-7 grid gap-5 lg:grid-cols-2">
            <div>
              <p className="catalogue-label">Tamanho</p>
              <div className="mt-3 grid grid-cols-3 gap-2">
                {posterSizes.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    className={`secondary-button rounded-2xl px-3 py-3 text-sm font-bold ${posterSize === item.label ? 'border-[var(--gold)] text-white' : ''}`}
                    onClick={() => onSizeChange(item.label)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="catalogue-label">Moldura</p>
              <select value={frame} onChange={(event) => onFrameChange(event.target.value as FrameOption)} className="filter-control mt-3 h-12 w-full rounded-2xl px-4 text-sm">
                {frameOptions.map((item) => (
                  <option key={item.label}>{item.label}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <button type="button" className="primary-button inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-bold text-white" onClick={() => onAddToCart(film)}>
              <ShoppingBag size={17} />
              Adicionar | {currency.format(computedPrice)}
            </button>
            <button type="button" className="secondary-button inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-bold" onClick={() => onFavorite(film.slug)}>
              <Bookmark size={17} fill={isFavorite ? 'currentColor' : 'none'} />
              {isFavorite ? 'Na watchlist' : 'Salvar'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.035] p-4">
      <p className="catalogue-label">{label}</p>
      <p className="mt-2 text-sm leading-6 text-[var(--paper-soft)]">{value}</p>
    </div>
  )
}

function CartDrawer({
  cart,
  isOpen,
  coupon,
  subtotal,
  discount,
  total,
  onClose,
  onCouponChange,
  onQuantityChange,
  onClear,
}: {
  cart: CartItem[]
  isOpen: boolean
  coupon: string
  subtotal: number
  discount: number
  total: number
  onClose: () => void
  onCouponChange: (value: string) => void
  onQuantityChange: (item: CartItem, quantity: number) => void
  onClear: () => void
}) {
  if (!isOpen) {
    return null
  }

  return (
    <aside className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-xl">
      <div className="flex h-full w-full max-w-lg flex-col border-l border-white/10 bg-[#100c0c]">
        <div className="flex items-center justify-between border-b border-white/10 p-5">
          <div>
            <p className="catalogue-label">Checkout fake</p>
            <h2 className="mt-1 font-serif text-3xl text-white">Carrinho</h2>
          </div>
          <button type="button" className="secondary-button grid h-10 w-10 place-items-center rounded-full" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {cart.length === 0 ? (
            <div className="grid h-full place-items-center text-center">
              <div>
                <ShoppingBag className="mx-auto text-[var(--gold)]" size={42} />
                <h3 className="mt-4 text-xl font-bold text-white">Carrinho vazio.</h3>
                <p className="mt-2 text-sm text-[var(--muted)]">Escolha uma edição no catálogo para testar o fluxo.</p>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {cart.map((item) => (
                <div key={`${item.slug}-${item.size}-${item.frame}`} className="rounded-3xl border border-white/10 bg-white/[0.035] p-4">
                  <div className="flex gap-4">
                    <div className="h-24 w-16 shrink-0 overflow-hidden rounded-xl bg-white/5">
                      {item.posterUrl ? <img className="h-full w-full object-cover" src={item.posterUrl} alt="" /> : null}
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="font-bold text-white">{item.title}</h3>
                      <p className="mt-1 text-xs text-[var(--muted)]">
                        {item.size} | {item.frame}
                      </p>
                      <p className="mt-2 text-sm font-bold text-[var(--gold)]">{currency.format(item.unitPrice)}</p>
                    </div>
                  </div>
                  <div className="mt-4 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <button type="button" className="secondary-button grid h-9 w-9 place-items-center rounded-full" onClick={() => onQuantityChange(item, item.quantity - 1)}>
                        <Minus size={15} />
                      </button>
                      <span className="w-8 text-center font-bold">{item.quantity}</span>
                      <button type="button" className="secondary-button grid h-9 w-9 place-items-center rounded-full" onClick={() => onQuantityChange(item, item.quantity + 1)}>
                        <Plus size={15} />
                      </button>
                    </div>
                    <strong>{currency.format(item.unitPrice * item.quantity)}</strong>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="border-t border-white/10 p-5">
          <label className="block">
            <span className="catalogue-label inline-flex items-center gap-2">
              <BadgePercent size={15} />
              Cupom fake
            </span>
            <input value={coupon} onChange={(event) => onCouponChange(event.target.value)} className="filter-control mt-2 h-12 w-full rounded-2xl px-4 text-sm" placeholder="Teste CINEMA10" />
          </label>

          <div className="mt-5 space-y-2 text-sm">
            <Line label="Subtotal" value={currency.format(subtotal)} />
            <Line label="Desconto" value={`- ${currency.format(discount)}`} />
            <Line label="Total demonstrativo" value={currency.format(total)} strong />
          </div>

          <button type="button" className="primary-button mt-5 inline-flex w-full items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-bold text-white">
            <Ticket size={17} />
            Finalizar compra fake
          </button>
          {cart.length > 0 && (
            <button type="button" className="mt-3 w-full text-sm text-[var(--muted)] transition hover:text-white" onClick={onClear}>
              Limpar carrinho
            </button>
          )}
        </div>
      </div>
    </aside>
  )
}

function Line({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={`flex items-center justify-between ${strong ? 'text-lg font-bold text-white' : 'text-[var(--paper-soft)]'}`}>
      <span>{label}</span>
      <span>{value}</span>
    </div>
  )
}

function LoadingGrid() {
  return (
    <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {Array.from({ length: 8 }).map((_, index) => (
        <div key={index} className="overflow-hidden rounded-[1.4rem] border border-white/10 bg-white/[0.025]">
          <div className="skeleton aspect-[2/3]" />
          <div className="space-y-3 p-4">
            <div className="skeleton h-3 w-24 rounded-full" />
            <div className="skeleton h-6 w-4/5 rounded-full" />
            <div className="skeleton h-4 w-2/3 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  )
}

export default App
