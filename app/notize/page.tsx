'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';

interface NewsPost {
  id: string;
  title: string;
  category: 'lockdown' | 'update' | string;
  summary?: string | null;
  content: string;
  published_at: string;
}

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || '',
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''
);

export default function NotiziePage() {
  const router = useRouter();
  const [posts, setPosts] = useState<NewsPost[]>([]);
  const [filterCategory, setFilterCategory] = useState<'all' | 'lockdown' | 'update'>('all');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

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

      const { data, error } = await supabase
        .from('news_posts')
        .select('*')
        .order('published_at', { ascending: false });

      if (!active) return;

      if (error) {
        setErrorMsg(`Errore nel caricamento delle notizie: ${error.message}`);
      } else {
        setPosts(data || []);
      }

      setLoading(false);
    }

    loadNews();
    return () => {
      active = false;
    };
  }, [router]);

  const filteredPosts = posts.filter((post) => {
    if (filterCategory === 'all') return true;
    return post.category === filterCategory;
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
        {/* Header della sezione Notizie */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <span
              className="w-11 h-11 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-400 flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              {/* Icona pagina di giornale */}
              <svg
                viewBox="0 0 24 24"
                className="w-6 h-6"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-2 2Zm0 0a2 2 0 0 1-2-2v-9c0-1.1.9-2 2-2h2" />
                <path d="M18 14h-8" />
                <path d="M15 18h-5" />
                <path d="M10 6h8v4h-8V6Z" />
              </svg>
            </span>
            <div>
              <h1 className="text-xl font-bold text-amber-400">Notizie & Comunicati</h1>
              <p className="text-xs text-slate-400 mt-1">
                Informazioni sul lockdown delle carte e annunci ufficiali sugli aggiornamenti di Ashkro's Vault.
              </p>
            </div>
          </div>

          <a
            href="/binder"
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold border border-slate-700 self-start sm:self-auto"
          >
            ← Torna al Binder
          </a>
        </div>

        {/* Filtri categoria */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setFilterCategory('all')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition ${
              filterCategory === 'all'
                ? 'bg-amber-500 text-slate-950 border-amber-400'
                : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-700'
            }`}
          >
            Tutte ({posts.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterCategory('lockdown')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition ${
              filterCategory === 'lockdown'
                ? 'bg-amber-500 text-slate-950 border-amber-400'
                : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-700'
            }`}
          >
            🔒 Lockdown Carte
          </button>
          <button
            type="button"
            onClick={() => setFilterCategory('update')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition ${
              filterCategory === 'update'
                ? 'bg-amber-500 text-slate-950 border-amber-400'
                : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-700'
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

        {/* Elenco articoli */}
        {filteredPosts.length === 0 ? (
          <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-12 text-center text-sm text-slate-400">
            Nessuna notizia pubblicata in questa categoria al momento.
          </div>
        ) : (
          <div className="space-y-4">
            {filteredPosts.map((post) => {
              const isLockdown = post.category === 'lockdown';
              const formattedDate = new Date(post.published_at).toLocaleDateString('it-IT', {
                day: '2-digit',
                month: 'long',
                year: 'numeric',
              });

              return (
                <article
                  key={post.id}
                  className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6 shadow-lg space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`text-[10px] font-bold px-2.5 py-1 rounded-lg border ${
                        isLockdown
                          ? 'bg-amber-500/15 text-amber-300 border-amber-500/40'
                          : 'bg-sky-500/15 text-sky-300 border-sky-500/40'
                      }`}
                    >
                      {isLockdown ? '🔒 Lockdown Carte' : '🚀 Aggiornamento Sito'}
                    </span>
                    <time className="text-[11px] text-slate-400">{formattedDate}</time>
                  </div>

                  <h2 className="text-base sm:text-lg font-extrabold text-slate-100">
                    {post.title}
                  </h2>

                  {post.summary && (
                    <p className="text-xs font-medium text-amber-300/90">{post.summary}</p>
                  )}

                  <p className="text-xs sm:text-sm text-slate-300 leading-relaxed whitespace-pre-line">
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