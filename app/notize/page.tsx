'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';

interface NewsPost {
  id: string;
  title: string;
  category: 'aggiornamento' | 'lockdown';
  summary?: string | null;
  content: string;
  card_name?: string | null;
  card_number?: string | null;
  set_name?: string | null;
  reported_by_name?: string | null;
  reported_by_id?: string | null;
  is_active_lockdown?: boolean;
  is_pinned?: boolean;
  created_at: string;
}

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || '',
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''
);

export default function NotiziePage() {
  const router = useRouter();
  const [isAdmin, setIsAdmin] = useState(false);
  const [posts, setPosts] = useState<NewsPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [activeFilter, setActiveFilter] = useState<'all' | 'aggiornamento' | 'lockdown'>('all');

  async function fetchNews(active = true) {
    const { data, error } = await supabase
      .from('news_posts')
      .select('*')
      .order('is_pinned', { ascending: false })
      .order('created_at', { ascending: false });

    if (!active) return;

    if (error) {
      setErrorMsg(`Errore nel caricamento delle notizie: ${error.message}`);
    } else {
      setPosts((data as NewsPost[]) || []);
    }
    setLoading(false);
  }

  useEffect(() => {
    let active = true;

    async function loadNews() {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!active) return;

      if (!user) {
        router.replace('/login');
        return;
      }

      const { data: profileData } = await supabase
        .from('profiles')
        .select('is_admin')
        .eq('id', user.id)
        .maybeSingle();

      if (active) {
        setIsAdmin(Boolean(profileData?.is_admin));
      }

      await fetchNews(active);
    }

    loadNews();
    return () => {
      active = false;
    };
  }, [router]);

  const handleCloseLockdown = async (postId: string) => {
    if (!isAdmin) return;

    const { error } = await supabase
      .from('news_posts')
      .update({
        is_active_lockdown: false,
        is_pinned: false,
      })
      .eq('id', postId);

    if (error) {
      setErrorMsg(`Errore chiusura lockdown: ${error.message}`);
      return;
    }

    await fetchNews(true);
  };

  const filteredPosts = posts.filter((post) => {
    if (activeFilter === 'all') return true;
    return post.category === activeFilter;
  });

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-400 flex items-center justify-center text-sm">
        Caricamento Notizie...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-4 sm:p-6 md:p-12 pb-24">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Header Sezione Notizie */}
        <header className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="text-2xl" aria-hidden="true">
                📰
              </span>
              <h1 className="text-xl font-extrabold text-amber-400">
                Notizie & Bollettino del Vault
              </h1>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Aggiornamenti ufficiali della piattaforma e comunicazioni sul lockdown delle carte.
            </p>
          </div>

          <a
            href="/binder"
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs border border-slate-700 self-start sm:self-auto"
          >
            📖 Torna al Binder
          </a>
        </header>

        {/* Filtri rapidi per categoria */}
        <div className="flex flex-wrap items-center gap-2 bg-slate-900 border border-slate-800 p-3 rounded-2xl text-xs">
          <button
            type="button"
            onClick={() => setActiveFilter('all')}
            className={`px-3.5 py-1.5 rounded-xl font-bold transition ${
              activeFilter === 'all'
                ? 'bg-amber-500 text-slate-950'
                : 'bg-slate-950 text-slate-300 hover:text-white border border-slate-800'
            }`}
          >
            📰 Tutte ({posts.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveFilter('lockdown')}
            className={`px-3.5 py-1.5 rounded-xl font-bold transition ${
              activeFilter === 'lockdown'
                ? 'bg-red-500 text-white'
                : 'bg-slate-950 text-slate-300 hover:text-white border border-slate-800'
            }`}
          >
            🔒 Lockdown Carte
          </button>

          <button
            type="button"
            onClick={() => setActiveFilter('aggiornamento')}
            className={`px-3.5 py-1.5 rounded-xl font-bold transition ${
              activeFilter === 'aggiornamento'
                ? 'bg-sky-500 text-slate-950'
                : 'bg-slate-950 text-slate-300 hover:text-white border border-slate-800'
            }`}
          >
            🚀 Aggiornamenti Sito
          </button>
        </div>

        {errorMsg && (
          <div className="bg-red-500/10 border border-red-500/30 text-red-400 text-xs p-4 rounded-xl">
            {errorMsg}
          </div>
        )}

        {/* Elenco Notizie */}
        {filteredPosts.length === 0 ? (
          <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-12 text-center text-sm text-slate-400">
            Nessuna notizia disponibile in questa categoria al momento.
          </div>
        ) : (
          <div className="space-y-4">
            {filteredPosts.map((post) => {
              const isLockdown = post.category === 'lockdown';
              const formattedDate = new Date(post.created_at).toLocaleDateString('it-IT', {
                day: '2-digit',
                month: 'long',
                year: 'numeric',
              });

              return (
                <article
                  key={post.id}
                  className={`bg-slate-900 border rounded-2xl p-5 sm:p-6 shadow-lg space-y-3 ${
                    post.is_pinned
                      ? 'border-amber-400/60'
                      : isLockdown
                        ? 'border-red-500/30'
                        : 'border-slate-800'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {isLockdown ? (
                        <span className="px-2.5 py-0.5 rounded-md bg-red-500/15 border border-red-500/40 text-red-300 text-[10px] font-extrabold uppercase tracking-wider">
                          🔒 Lockdown Carte
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 rounded-md bg-sky-500/15 border border-sky-500/40 text-sky-300 text-[10px] font-extrabold uppercase tracking-wider">
                          🚀 Aggiornamento Sito
                        </span>
                      )}

                      {isLockdown && (
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                            post.is_active_lockdown
                              ? 'bg-red-500/20 border-red-500/40 text-red-200'
                              : 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                          }`}
                        >
                          {post.is_active_lockdown ? 'Blocco attivo' : 'Blocco risolto'}
                        </span>
                      )}

                      {post.is_pinned && (
                        <span className="px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/40 text-amber-300 text-[10px] font-bold">
                          📌 In evidenza
                        </span>
                      )}
                    </div>

                    <time className="text-[11px] text-slate-400">{formattedDate}</time>
                  </div>

                  <div>
                    <h2 className="text-base sm:text-lg font-bold text-slate-100">
                      {post.title}
                    </h2>
                    {post.summary && (
                      <p className="text-xs text-amber-300/90 font-medium mt-1">
                        {post.summary}
                      </p>
                    )}
                  </div>

                  {/* Scheda dettagli carta + Nome utente che ha attivato il lockdown */}
                  {isLockdown && (post.card_name || post.reported_by_name) && (
                    <div className="bg-slate-950 border border-red-500/30 rounded-xl p-3.5 text-xs space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-slate-300">
                          👤 Utente che ha attivato il lockdown:{' '}
                          <strong className="text-amber-300">
                            {post.reported_by_name || 'Utente registrato'}
                          </strong>
                        </span>

                        {post.is_active_lockdown && isAdmin && (
                          <button
                            type="button"
                            onClick={() => handleCloseLockdown(post.id)}
                            className="px-3 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-[11px]"
                          >
                            🔓 Segna come risolto (Admin)
                          </button>
                        )}
                      </div>

                      {post.card_name && (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 text-[11px] text-slate-300">
                          <div className="bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5">
                            <span className="text-slate-400 block text-[10px]">Carta</span>
                            <strong className="text-slate-100">{post.card_name}</strong>
                          </div>
                          <div className="bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5">
                            <span className="text-slate-400 block text-[10px]">Numero</span>
                            <strong className="text-slate-100">{post.card_number || 'N/D'}</strong>
                          </div>
                          <div className="bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5">
                            <span className="text-slate-400 block text-[10px]">Edizione</span>
                            <strong className="text-slate-100">{post.set_name || 'N/D'}</strong>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  <p className="text-xs sm:text-sm text-slate-300 leading-relaxed whitespace-pre-line border-t border-slate-800/80 pt-3">
                    {post.content}
                  </p>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}