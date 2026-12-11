'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@supabase/supabase-js';
import { useRouter } from 'next/navigation';
import { QRCodeSVG } from 'qrcode.react';
import VirtualBinder, { BinderCardItem } from '../VirtualBinder/VirtualBinder';

interface CardItem {
  id: string;
  user_id?: string;
  game_title?: string | null;
  card_name: string;
  set_name?: string | null;
  card_number?: string | null;
  rarity?: string | null;
  image_url?: string | null;
  card_image?: string | null;
  is_graded?: string | null;
  grade?: string | number | null;
  grade_company?: string | null;
  grade_score?: number | null;
  purchase_price?: number | null;
  language?: string | null;
  public_qr_code_id?: string | null;
  binder_order?: number | null;
  is_favorite?: boolean;
  created_at: string;
}

interface ActiveLockdownPost {
  id: string;
  card_name?: string | null;
  card_number?: string | null;
  set_name?: string | null;
  reported_by_name?: string | null;
  reported_by_id?: string | null;
  is_active_lockdown?: boolean;
  created_at: string;
}

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || '',
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''
);

const PRESET_LANGUAGES = ['IT', 'EN', 'JP', 'FR', 'DE', 'ES'];

export default function BinderPage() {
  const [user, setUser] = useState<any>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [userDisplayName, setUserDisplayName] = useState('Collezionista');
  const [cards, setCards] = useState<CardItem[]>([]);
  const [activeLockdowns, setActiveLockdowns] = useState<ActiveLockdownPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'binder3d'>('grid');
  const [languageDrafts, setLanguageDrafts] = useState<Record<string, string>>({});

  // Stati per Ricerca e Filtri
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<
    'favorites-first' | 'custom' | 'latest' | 'oldest' | 'alphabetical'
  >('favorites-first');
  const [siteOrigin, setSiteOrigin] = useState('');

  const router = useRouter();

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setSiteOrigin(window.location.origin);
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function loadUserDataAndCards() {
      const {
        data: { user: authUser },
      } = await supabase.auth.getUser();

      if (!active) return;

      if (!authUser) {
        router.push('/login');
        return;
      }

      setUser(authUser);

      const { data: profileData } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', authUser.id)
        .maybeSingle();

      const resolvedName =
        profileData?.full_name ||
        profileData?.username ||
        profileData?.display_name ||
        profileData?.name ||
        authUser.user_metadata?.full_name ||
        authUser.user_metadata?.username ||
        authUser.user_metadata?.name ||
        authUser.email?.split('@')[0] ||
        'Collezionista';

      if (active) {
        setUserDisplayName(String(resolvedName));
        setIsAdmin(Boolean(profileData?.is_admin));
      }

      await Promise.all([
        fetchCards(authUser.id, active),
        fetchActiveLockdowns(active),
      ]);
    }

    loadUserDataAndCards();

    return () => {
      active = false;
    };
  }, [router]);

  async function fetchActiveLockdowns(active = true) {
    const { data, error } = await supabase
      .from('news_posts')
      .select('*')
      .eq('category', 'lockdown')
      .eq('is_active_lockdown', true)
      .order('created_at', { ascending: false });

    if (!active) return;

    if (!error && data) {
      setActiveLockdowns(data as ActiveLockdownPost[]);
    }
  }

  async function fetchCards(userId: string, active = true) {
    setErrorMsg('');
    const { data, error } = await supabase
      .from('user_cards')
      .select('*')
      .eq('user_id', userId)
      .order('binder_order', { ascending: true, nullsFirst: false })
      .order('created_at', { ascending: false });

    if (!active) return;

    if (error) {
      console.error('Errore nel caricamento delle carte:', error);
      setErrorMsg(`Errore lettura binder: ${error.message}`);
    } else if (data) {
      setCards(data);
      const nextDrafts: Record<string, string> = {};
      data.forEach((c) => {
        nextDrafts[c.id] = c.language || 'IT';
      });
      setLanguageDrafts(nextDrafts);
    }
    setLoading(false);
  }

  const findCardActiveLockdown = (card: CardItem) => {
    const cName = card.card_name.trim().toLowerCase();
    const cNum = (card.card_number || '').trim().toLowerCase();
    const cSet = (card.set_name || '').trim().toLowerCase();

    return activeLockdowns.find((lk) => {
      const lName = (lk.card_name || '').trim().toLowerCase();
      const lNum = (lk.card_number || '').trim().toLowerCase();
      const lSet = (lk.set_name || '').trim().toLowerCase();
      return lName === cName && lNum === cNum && lSet === cSet;
    });
  };

  const handleActivateCardLockdown = async (card: CardItem) => {
    if (!user) return;
    setErrorMsg('');
    setStatusMsg('');

    const existing = findCardActiveLockdown(card);
    if (existing) {
      setStatusMsg(`La carta "${card.card_name}" è già in lockdown attivo.`);
      return;
    }

    const cardNumberLabel = card.card_number || 'N/D';
    const setNameLabel = card.set_name || 'Edizione non specificata';

    const confirmed = confirm(
      `Vuoi attivare il LOCKDOWN per "${card.card_name}" (#${cardNumberLabel} - ${setNameLabel})? Verrà pubblicato un avviso nella sezione Notizie con il tuo nome utente e solo l'amministratore potrà rimuovere il blocco.`
    );
    if (!confirmed) return;

    const { error } = await supabase.from('news_posts').insert({
      title: `Lockdown Carta: ${card.card_name} (#${cardNumberLabel})`,
      category: 'lockdown',
      summary: `Segnalato da ${userDisplayName} • Edizione: ${setNameLabel}`,
      content: `ATTENZIONE! Lockdown attivo per la carta ${card.card_name}, ${cardNumberLabel}, dell'edizione ${setNameLabel}. Segnalazione aperta dall'utente ${userDisplayName}. Non sarà possibile aggiungere questa carta alla propria collezione fino alla fine del blocco.`,
      card_name: card.card_name,
      card_number: cardNumberLabel,
      set_name: setNameLabel,
      reported_by_name: userDisplayName,
      reported_by_id: user.id,
      is_active_lockdown: true,
      is_pinned: true,
    });

    if (error) {
      setErrorMsg(`Errore attivazione lockdown: ${error.message}`);
      return;
    }

    await fetchActiveLockdowns(true);
    setStatusMsg(
      `Lockdown attivato per "${card.card_name}" (#${cardNumberLabel}) e notificato in Notizie.`
    );
  };

  const handleReleaseCardLockdown = async (lockdownId: string, cardName: string) => {
    if (!user || !isAdmin) return;
    setErrorMsg('');
    setStatusMsg('');

    const { error } = await supabase
      .from('news_posts')
      .update({
        is_active_lockdown: false,
        is_pinned: false,
      })
      .eq('id', lockdownId);

    if (error) {
      setErrorMsg(`Errore chiusura lockdown: ${error.message}`);
      return;
    }

    await fetchActiveLockdowns(true);
    setStatusMsg(`Lockdown concluso dall'amministratore per "${cardName}".`);
  };

  const handleSaveCardLanguage = async (cardId: string, rawLang: string) => {
    if (!user) return;
    const cleaned = rawLang.trim().toUpperCase() || 'IT';
    setErrorMsg('');
    setStatusMsg('');

    setLanguageDrafts((prev) => ({ ...prev, [cardId]: cleaned }));
    setCards((prev) =>
      prev.map((c) => (c.id === cardId ? { ...c, language: cleaned } : c))
    );

    const { error } = await supabase
      .from('user_cards')
      .update({ language: cleaned })
      .eq('id', cardId)
      .eq('user_id', user.id);

    if (error) {
      setErrorMsg(`Errore salvataggio lingua: ${error.message}`);
    } else {
      setStatusMsg(`Lingua aggiornata a "${cleaned}".`);
    }
  };

  const handleToggleFavorite = async (card: CardItem) => {
    if (!user) return;
    const nextFav = !Boolean(card.is_favorite);

    setCards((prev) =>
      prev.map((item) => (item.id === card.id ? { ...item, is_favorite: nextFav } : item))
    );

    const { error } = await supabase
      .from('user_cards')
      .update({ is_favorite: nextFav })
      .eq('id', card.id)
      .eq('user_id', user.id);

    if (error) {
      setErrorMsg(`Errore aggiornamento preferiti: ${error.message}`);
      setCards((prev) =>
        prev.map((item) =>
          item.id === card.id ? { ...item, is_favorite: card.is_favorite } : item
        )
      );
    }
  };

  const handleSaveBinderOrder = async (orderedIds: string[]) => {
    if (!user) return;

    setCards((prev) => {
      const map = new Map(prev.map((c) => [c.id, c]));
      const reordered: CardItem[] = [];
      orderedIds.forEach((id, idx) => {
        const item = map.get(id);
        if (item) reordered.push({ ...item, binder_order: idx });
      });
      prev.forEach((item) => {
        if (!orderedIds.includes(item.id)) reordered.push(item);
      });
      return reordered;
    });

    for (let i = 0; i < orderedIds.length; i++) {
      await supabase
        .from('user_cards')
        .update({ binder_order: i })
        .eq('id', orderedIds[i])
        .eq('user_id', user.id);
    }
  };

  const handleDeleteCard = async (cardId: string) => {
    if (!confirm('Vuoi davvero rimuovere questa carta dal tuo Vault?')) return;

    const { error } = await supabase.from('user_cards').delete().eq('id', cardId);
    if (!error && user) {
      fetchCards(user.id);
    }
  };

  // --- FILTRAGGIO E ORDINAMENTO DELLE CARTE ---
  const filteredAndSortedCards = cards
    .filter(
      (card) =>
        card.card_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (card.set_name && card.set_name.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (card.game_title && card.game_title.toLowerCase().includes(searchQuery.toLowerCase()))
    )
    .sort((a, b) => {
      if (sortBy === 'favorites-first') {
        const favA = a.is_favorite ? 0 : 1;
        const favB = b.is_favorite ? 0 : 1;
        if (favA !== favB) return favA - favB;
        const orderA = a.binder_order ?? Number.MAX_SAFE_INTEGER;
        const orderB = b.binder_order ?? Number.MAX_SAFE_INTEGER;
        if (orderA !== orderB) return orderA - orderB;
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      }
      if (sortBy === 'custom') {
        const orderA = a.binder_order ?? Number.MAX_SAFE_INTEGER;
        const orderB = b.binder_order ?? Number.MAX_SAFE_INTEGER;
        if (orderA !== orderB) return orderA - orderB;
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      }
      if (sortBy === 'latest') {
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      }
      if (sortBy === 'oldest') {
        return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      }
      if (sortBy === 'alphabetical') {
        return a.card_name.localeCompare(b.card_name);
      }
      return 0;
    });

  const virtualBinderCards: BinderCardItem[] = filteredAndSortedCards.map((card, index) => ({
    id: card.id,
    name: card.card_name,
    setName: card.set_name || undefined,
    cardNumber: card.card_number || undefined,
    imageUrl: card.image_url || card.card_image || undefined,
    rarity: card.rarity || undefined,
    isFavorite: Boolean(card.is_favorite),
    customOrder: card.binder_order ?? index,
  }));

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-400 flex items-center justify-center text-sm">
        Caricamento Binder...
      </div>
    );
  }

  const publicProfilePath = user?.id ? `/binder/${user.id}` : '/binder';

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-4 sm:p-6 md:p-12 pb-24">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Header con Selettore Vista, Banner Lockdown vicino ad Aggiungi Carta e Tasto + Aggiungi Carta */}
        <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl shadow-xl space-y-4">
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
            <div>
              <h1 className="text-xl font-bold text-amber-400">🛡️ Ashkro's Vault - Il tuo Binder</h1>
              <p className="text-xs text-slate-400 mt-1">
                Gestisci la tua collezione TCG, modifica la lingua delle carte e condividi il QR del tuo profilo.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="inline-flex bg-slate-950 border border-slate-800 rounded-xl p-1 text-xs">
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  className={`px-3 py-1.5 rounded-lg font-bold transition ${
                    viewMode === 'grid'
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  🗂️ Griglia
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('binder3d')}
                  className={`px-3 py-1.5 rounded-lg font-bold transition ${
                    viewMode === 'binder3d'
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  📖 Binder 3D
                </button>
              </div>

              <a
                href={publicProfilePath}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-amber-300 font-bold rounded-xl text-xs border border-amber-500/30 transition-all"
              >
                🔗 Binder Pubblico QR
              </a>

              <a
                href="/add-card"
                className="px-5 py-2.5 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold rounded-xl text-xs transition-all shadow-lg flex items-center gap-2"
              >
                <span>➕</span> Aggiungi Carta
              </a>
            </div>
          </div>

          {/* Banner Lockdown Attivo vicino ad "Aggiungi Carta" */}
          {activeLockdowns.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-slate-800">
              {activeLockdowns.map((lk) => {
                const cName = lk.card_name || 'Carta non specificata';
                const cNum = lk.card_number || 'N/D';
                const cSet = lk.set_name || 'Edizione non specificata';

                return (
                  <div
                    key={lk.id}
                    className="bg-red-500/15 border border-red-500/50 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="text-xs text-red-200 leading-relaxed">
                      <span className="font-extrabold text-red-400">🔒 ATTENZIONE! </span>
                      Lockdown attivo per la carta{' '}
                      <strong className="text-white">{cName}</strong>,{' '}
                      <strong className="text-white">{cNum}</strong>, dell'edizione{' '}
                      <strong className="text-white">{cSet}</strong>. Non sarà possibile aggiungere
                      questa carta alla propria collezione fino alla fine del blocco.
                      {lk.reported_by_name && (
                        <span className="block text-[11px] text-red-300/90 mt-0.5">
                          Segnalato da: <strong>{lk.reported_by_name}</strong> •{' '}
                          <a href="/notizie" className="underline hover:text-white">
                            Vedi dettagli in Notizie ↗
                          </a>
                        </span>
                      )}
                    </div>

                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => handleReleaseCardLockdown(lk.id, cName)}
                        className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-[11px] shrink-0 self-start sm:self-center"
                      >
                        🔓 Termina Lockdown (Admin)
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Box QR Code Pubblico del Profilo (accessibile anche a utenti non registrati) */}
        {user?.id && siteOrigin && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="space-y-1 text-center sm:text-left">
              <p className="text-xs font-bold text-amber-400">
                📱 QR Code Profilo Pubblico (Accessibile senza registrazione)
              </p>
              <p className="text-xs text-slate-300">
                Chiunque inquadri questo QR apre il tuo binder con le immagini e i dettagli di ogni carta.
              </p>
              <p className="text-[11px] font-mono text-slate-400 break-all">
                {`${siteOrigin}/binder/${user.id}`}
              </p>
            </div>
            <div className="bg-white p-2.5 rounded-xl shadow-md shrink-0">
              <QRCodeSVG
                value={`${siteOrigin}/binder/${user.id}`}
                size={96}
                level="H"
                includeMargin={false}
              />
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="bg-red-500/10 border border-red-500/30 text-red-400 text-xs p-4 rounded-xl">
            {errorMsg}
          </div>
        )}

        {statusMsg && (
          <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs p-4 rounded-xl">
            {statusMsg}
          </div>
        )}

        {/* --- BARRA DI RICERCA E FILTRI --- */}
        <div className="flex flex-col sm:flex-row gap-4 justify-between items-center bg-slate-900 border border-slate-800 p-4 rounded-2xl shadow-xl">
          <div className="w-full sm:w-96">
            <input
              type="text"
              placeholder="🔍 Cerca carta per nome, set o gioco..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-slate-100 focus:outline-none focus:border-amber-500"
            />
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <span className="text-xs text-slate-400 whitespace-nowrap">Ordina binder:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="flex-1 sm:flex-none bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-amber-500"
            >
              <option value="favorites-first">⭐ Preferiti prima</option>
              <option value="custom">Ordine Binder salvato</option>
              <option value="latest">Ultimo inserito</option>
              <option value="oldest">Primo inserito</option>
              <option value="alphabetical">Ordine alfabetico (A-Z)</option>
            </select>
          </div>
        </div>

        {/* Contenuto: Griglia o Binder 3D */}
        {filteredAndSortedCards.length === 0 ? (
          <div className="text-center py-20 bg-slate-900/50 border border-slate-800/80 rounded-3xl space-y-4">
            <p className="text-slate-400 text-sm">
              Nessuna carta trovata nel tuo Vault con questi criteri.
            </p>
            <a
              href="/add-card"
              className="inline-block px-4 py-2 bg-amber-500 text-slate-950 font-bold text-xs rounded-xl"
            >
              Aggiungi la tua prima carta
            </a>
          </div>
        ) : viewMode === 'binder3d' ? (
          <VirtualBinder
            cards={virtualBinderCards}
            title="Il Mio Binder — Ashkro's Vault"
            onOrderChange={handleSaveBinderOrder}
            onCardClick={(clicked) => router.push(`/card/${clicked.id}`)}
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {filteredAndSortedCards.map((card) => {
              const displayImage = card.image_url || card.card_image || '';
              const qrTargetId = card.public_qr_code_id || card.id;
              const currentLang = languageDrafts[card.id] ?? (card.language || 'IT');
              const cardLockdown = findCardActiveLockdown(card);
              const isGradedCard =
                card.is_graded === 'graded' ||
                Boolean(card.grade_company) ||
                card.grade_score != null;
              const gradeLabel =
                card.grade ||
                (card.grade_company
                  ? `${card.grade_company} ${card.grade_score ?? ''}`.trim()
                  : 'N/D');

              return (
                <div
                  key={card.id}
                  className={`bg-slate-900 border rounded-2xl p-4 flex flex-col justify-between shadow-xl ${
                    cardLockdown
                      ? 'border-red-500/70'
                      : card.is_favorite
                        ? 'border-amber-400/70'
                        : 'border-slate-800'
                  }`}
                >
                  <div>
                    {/* Badge del Gioco TCG + Preferito */}
                    <div className="mb-3 flex items-center justify-between gap-1.5">
                      <span className="bg-amber-500/10 border border-amber-500/30 text-amber-400 text-[10px] font-bold px-2.5 py-1 rounded-md tracking-wider">
                        🎮 {card.game_title || 'Pokémon'}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleToggleFavorite(card)}
                          className={`text-[10px] font-bold px-2 py-1 rounded-lg border transition ${
                            card.is_favorite
                              ? 'bg-amber-500 text-slate-950 border-amber-400'
                              : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-amber-500/50'
                          }`}
                        >
                          {card.is_favorite ? '⭐ Preferito' : '☆ Preferito'}
                        </button>
                        <span className="bg-slate-950 border border-slate-800 text-amber-300 text-[10px] font-bold px-2 py-1 rounded-lg">
                          🌐 {currentLang}
                        </span>
                      </div>
                    </div>

                    {displayImage ? (
                      <div className="relative h-56 mb-4 flex items-center justify-center bg-slate-950/50 rounded-xl p-2 border border-slate-800/50">
                        <img
                          src={displayImage}
                          alt={card.card_name}
                          className="max-h-full object-contain drop-shadow-lg"
                        />
                      </div>
                    ) : (
                      <div className="h-56 mb-4 flex items-center justify-center bg-slate-950/50 rounded-xl p-2 border border-slate-800/50 text-xs text-slate-500">
                        Foto non trovata
                      </div>
                    )}

                    <div className="w-full mb-3">
                      {isGradedCard ? (
                        <div className="w-full bg-amber-500/20 border border-amber-500/40 text-amber-300 text-[10px] font-bold px-2.5 py-1 rounded-lg flex justify-between items-center">
                          <span>🛡️ GRADATA</span>
                          <span className="font-mono">{gradeLabel}</span>
                        </div>
                      ) : (
                        <div className="w-full bg-slate-950 border border-slate-800 text-slate-400 text-[10px] font-medium px-2 py-1 rounded-lg text-center">
                          RAW (Non gradata)
                        </div>
                      )}
                    </div>

                    <h3 className="font-bold text-slate-100 text-sm truncate">{card.card_name}</h3>
                    <p className="text-xs text-amber-400 font-medium truncate mt-0.5">
                      {card.set_name || 'Set non specificato'} • #{card.card_number || 'N/D'}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-1">
                      Rarità: {card.rarity || 'N/D'}
                    </p>
                    {card.purchase_price != null && (
                      <p className="text-[11px] text-emerald-400 mt-0.5">
                        Acquisto: € {card.purchase_price}
                      </p>
                    )}

                    {/* Modifica / Inserimento manuale lingua carta */}
                    <div className="mt-3 bg-slate-950/80 border border-slate-800 rounded-xl p-2.5 space-y-1.5">
                      <label className="block text-[10px] font-semibold text-slate-400">
                        Lingua carta (rapida o manuale)
                      </label>
                      <div className="flex items-center gap-1.5">
                        <select
                          value={
                            PRESET_LANGUAGES.includes(currentLang) ? currentLang : 'CUSTOM'
                          }
                          onChange={(e) => {
                            if (e.target.value !== 'CUSTOM') {
                              handleSaveCardLanguage(card.id, e.target.value);
                            }
                          }}
                          className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-[11px] text-slate-100"
                        >
                          {PRESET_LANGUAGES.map((lang) => (
                            <option key={lang} value={lang}>
                              {lang}
                            </option>
                          ))}
                          <option value="CUSTOM">Manuale...</option>
                        </select>

                        <input
                          type="text"
                          value={currentLang}
                          onChange={(e) =>
                            setLanguageDrafts((prev) => ({
                              ...prev,
                              [card.id]: e.target.value,
                            }))
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              handleSaveCardLanguage(card.id, currentLang);
                            }
                          }}
                          placeholder="Es. KO, ZH..."
                          className="flex-1 min-w-0 bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-[11px] text-slate-100 uppercase"
                        />

                        <button
                          type="button"
                          onClick={() => handleSaveCardLanguage(card.id, currentLang)}
                          className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500 hover:text-slate-950 text-amber-300 border border-amber-500/40 text-[10px] font-bold transition shrink-0"
                        >
                          Salva
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-800 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-[10px] space-y-1">
                        <span className="text-amber-400 font-semibold block">Passaporto QR</span>
                        <a
                          href={`/card/${qrTargetId}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-slate-300 underline hover:text-amber-400 transition-colors block"
                        >
                          Apri Scheda ↗
                        </a>
                        <button
                          type="button"
                          onClick={() => handleDeleteCard(card.id)}
                          className="mt-1 px-2.5 py-1.5 bg-red-500/10 hover:bg-red-500/20 text-red-400 rounded-lg border border-red-500/30 transition-colors text-[10px] font-bold"
                          title="Elimina carta"
                        >
                          🗑️ Elimina
                        </button>
                      </div>

                      <div className="bg-white p-2 rounded-xl shadow-md shrink-0">
                        {siteOrigin && (
                          <QRCodeSVG
                            value={`${siteOrigin}/card/${qrTargetId}`}
                            size={88}
                            level="H"
                            includeMargin={false}
                          />
                        )}
                      </div>
                    </div>

                    {cardLockdown ? (
                      isAdmin ? (
                        <button
                          type="button"
                          onClick={() =>
                            handleReleaseCardLockdown(cardLockdown.id, card.card_name)
                          }
                          className="w-full py-2 bg-emerald-500/15 hover:bg-emerald-500 hover:text-slate-950 text-emerald-300 text-xs font-bold rounded-xl border border-emerald-500/40 transition-all"
                        >
                          🔓 Termina Lockdown (Admin)
                        </button>
                      ) : (
                        <div className="w-full text-center py-2 bg-red-500/15 text-red-300 text-[11px] font-bold rounded-xl border border-red-500/40">
                          🔒 In Lockdown ({cardLockdown.reported_by_name || 'Utente'})
                        </div>
                      )
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleActivateCardLockdown(card)}
                        className="w-full py-2 bg-red-500/10 hover:bg-red-500/20 text-red-300 text-xs font-bold rounded-xl border border-red-500/30 transition-all"
                      >
                        🔒 Metti in Lockdown
                      </button>
                    )}

                    <a
                      href={`/edit-card/${card.id}`}
                      className="block w-full text-center py-2 bg-slate-800 hover:bg-amber-500 hover:text-slate-950 text-slate-200 text-xs font-bold rounded-xl border border-slate-700 transition-all"
                    >
                      ✏️ Modifica
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}