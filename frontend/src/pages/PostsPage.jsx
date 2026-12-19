import React, { useState, useEffect, useCallback } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import {
  Search, Clock, Calendar, User, ArrowRight, Lock,
  Play, Volume2, X, RefreshCw, ChevronRight
} from 'lucide-react';
import { CTAButton } from '../components';
import { resolveAdminAssetUrl } from '../services/api';

const API_BASE = import.meta.env.VITE_API_URL || '/api';

export default function PostsPage({ filterType = null }) {
  const { slug: routeSlug } = useParams();
  const navigate = useNavigate();

  const [posts, setPosts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState(filterType === 'category' && routeSlug ? routeSlug : 'all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPosts, setTotalPosts] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (filterType === 'category' && routeSlug) setSelectedCategory(routeSlug);
    else if (!filterType) setSelectedCategory('all');
    setPage(1);
  }, [filterType, routeSlug]);

  useEffect(() => {
    fetch(`${API_BASE}/categories`)
      .then((r) => r.json())
      .then((j) => {
        if (j.success && Array.isArray(j.data)) setCategories(j.data);
      })
      .catch(() => { });
  }, []);

  const loadPosts = useCallback(async (pageNum = 1, append = false) => {
    if (append) setLoadingMore(true);
    else setLoading(true);
    setError('');

    try {
      const token = localStorage.getItem('fem_token') || localStorage.getItem('adminToken');
      const perPage = pageNum === 1 && !append ? 10 : 9; // 1 featured + 9 grid on initial load
      const qs = new URLSearchParams({
        page: String(pageNum),
        per_page: String(perPage),
        category: filterType === 'category' && routeSlug ? routeSlug : selectedCategory,
        tag: filterType === 'tag' && routeSlug ? routeSlug : '',
        author: filterType === 'author' && routeSlug ? routeSlug : '',
        search: search.trim(),
      });

      const res = await fetch(`${API_BASE}/posts?${qs.toString()}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      const j = await res.json();
      if (!j.success) throw new Error(j.message || 'Unable to load posts');

      const incoming = j.data || [];
      setPosts((prev) => (append ? [...prev, ...incoming] : incoming));
      const total = Number(j.pagination?.total || incoming.length);
      setTotalPosts(total);
      setHasMore(pageNum < Number(j.pagination?.totalPages || 1));
    } catch (err) {
      setError(err.message || 'Unable to load posts right now.');
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [filterType, routeSlug, selectedCategory, search]);

  useEffect(() => {
    loadPosts(1, false);
    document.title = 'Posts & Editorial Insights | Fempreneur Club';
  }, [loadPosts]);

  // Restore scroll position when returning from a post
  useEffect(() => {
    if (!loading && posts.length > 0) {
      const savedY = sessionStorage.getItem('fem_posts_scroll_y');
      if (savedY) {
        window.scrollTo(0, Number(savedY));
        sessionStorage.removeItem('fem_posts_scroll_y');
      }
    }
  }, [loading, posts.length]);

  const handleCardClick = () => {
    sessionStorage.setItem('fem_posts_scroll_y', String(window.scrollY));
  };

  const hasActiveFilter = selectedCategory !== 'all' || Boolean(search.trim()) || Boolean(filterType);
  const featuredPost = !hasActiveFilter && posts.length > 0 ? posts[0] : null;
  const gridPosts = featuredPost ? posts.slice(1) : posts;

  const clearFilters = () => {
    setSelectedCategory('all');
    setSearch('');
    setPage(1);
    if (filterType) navigate('/posts');
  };

  return (
    <div style={{ background: '#FAFAFC', minHeight: '100vh' }}>
      <style>{`
        .fem-posts-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 1.5rem;
        }
        @media (max-width: 1024px) {
          .fem-posts-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        }
        @media (max-width: 640px) {
          .fem-posts-grid { grid-template-columns: 1fr; }
        }
        .fem-post-card {
          background: #FFFFFF;
          border-radius: 16px;
          border: 1px solid #E5E7EB;
          overflow: hidden;
          text-decoration: none;
          display: flex;
          flex-direction: column;
          height: 100%;
          transition: transform 0.25s ease, box-shadow 0.25s ease, border-color 0.25s ease;
        }
        .fem-post-card:hover {
          transform: translateY(-4px);
          box-shadow: 0 16px 36px rgba(106, 27, 154, 0.12);
          border-color: #D8B4FE;
        }
        .fem-post-card-img-wrap {
          position: relative;
          aspect-ratio: 16 / 9;
          background: linear-gradient(135deg, #F3E8FF 0%, #FCE7F3 100%);
          overflow: hidden;
        }
        .fem-post-card-img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          display: block;
          transition: transform 0.4s ease;
        }
        .fem-post-card:hover .fem-post-card-img {
          transform: scale(1.05);
        }
        .fem-clamp-2 {
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          overflow: hidden;
        }
      `}</style>

      {/* 1. Breadcrumb & 2. Premium Centered Hero */}
      <section style={{ background: '#FFFFFF', borderBottom: '1px solid #F3F4F6', padding: '2.25rem 1.25rem 3.25rem' }}>
        <div className="container" style={{ maxWidth: '1200px', margin: '0 auto' }}>
          <nav aria-label="Breadcrumb" style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.84rem', color: '#6B7280', marginBottom: '2rem', flexWrap: 'wrap' }}>
            <Link to="/" style={{ color: '#6B7280', textDecoration: 'none' }}>Home</Link>
            <ChevronRight size={14} />
            <Link to="/community-hub" style={{ color: '#6B7280', textDecoration: 'none' }}>Community</Link>
            <ChevronRight size={14} />
            <Link to="/posts" style={{ color: filterType ? '#6B7280' : '#6A1B9A', fontWeight: filterType ? 500 : 700, textDecoration: 'none' }}>Posts</Link>
            {filterType && routeSlug && (
              <>
                <ChevronRight size={14} />
                <span style={{ color: '#6A1B9A', fontWeight: 700, textTransform: 'capitalize' }}>{filterType}: {routeSlug.replace(/-/g, ' ')}</span>
              </>
            )}
          </nav>

          <div style={{ textAlign: 'center', maxWidth: '760px', margin: '0 auto' }}>
            <div style={{ fontSize: '0.78rem', fontWeight: 800, letterSpacing: '0.12em', color: '#6A1B9A', textTransform: 'uppercase', marginBottom: '0.75rem' }}>
              INSIGHTS FROM OUR COMMUNITY
            </div>
            <h1 style={{ fontSize: 'clamp(2.2rem, 4.5vw, 3.4rem)', fontWeight: 800, lineHeight: 1.15, margin: '0 0 1rem', color: '#111827' }}>
              Ideas worth sharing.<br />
              <span style={{ background: 'linear-gradient(135deg, #6A1B9A 0%, #E91E63 100%)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
                Stories worth reading.
              </span>
            </h1>
            <p style={{ fontSize: '1.05rem', color: '#4B5563', lineHeight: 1.65, margin: 0 }}>
              Knowledge, founder experiences, and inspiring stories from women entrepreneurs across the Fempreneur Club community.
            </p>
          </div>
        </div>
      </section>

      <div className="container" style={{ maxWidth: '1200px', margin: '2.25rem auto 0', padding: '0 1.25rem 4rem' }}>
        {/* 3. Sticky Category Filter & Search Bar */}
        <div
          style={{
            position: 'sticky',
            top: '76px',
            zIndex: 15,
            background: 'rgba(255, 255, 255, 0.96)',
            backdropFilter: 'blur(8px)',
            border: '1px solid #E5E7EB',
            borderRadius: '16px',
            padding: '14px 18px',
            marginBottom: '2rem',
            boxShadow: '0 8px 24px rgba(17, 24, 39, 0.05)',
            display: 'grid',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ position: 'relative', flex: '1 1 260px', maxWidth: '420px' }}>
              <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#6A1B9A' }} />
              <input
                type="text"
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                placeholder="Search articles, stories, authors..."
                style={{ width: '100%', padding: '9px 12px 9px 36px', borderRadius: '999px', border: '1px solid #D1D5DB', fontSize: '0.88rem', color: '#111827' }}
              />
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '0.82rem', color: '#6B7280', fontWeight: 600 }}>
              <span>{totalPosts} {totalPosts === 1 ? 'Article' : 'Articles'}</span>
              {hasActiveFilter && (
                <button
                  type="button"
                  onClick={clearFilters}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '5px 12px', borderRadius: '999px', border: '1px solid #DDD6FE', background: '#FAF5FF', color: '#6A1B9A', fontSize: '0.78rem', fontWeight: 700, cursor: 'pointer' }}
                >
                  <X size={13} /> Clear Filter
                </button>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            <button
              type="button"
              onClick={() => { setSelectedCategory('all'); if (filterType) navigate('/posts'); }}
              style={{
                padding: '6px 14px',
                borderRadius: '999px',
                border: selectedCategory === 'all' && !filterType ? 'none' : '1px solid #E5E7EB',
                background: selectedCategory === 'all' && !filterType ? 'linear-gradient(135deg, #6A1B9A 0%, #9333EA 100%)' : '#FFFFFF',
                color: selectedCategory === 'all' && !filterType ? '#FFFFFF' : '#374151',
                fontWeight: 600,
                fontSize: '0.8rem',
                cursor: 'pointer',
              }}
            >
              All
            </button>
            {categories.map((cat) => {
              const active = selectedCategory === cat.slug;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(cat.slug);
                    if (filterType && filterType !== 'category') navigate('/posts');
                  }}
                  style={{
                    padding: '6px 14px',
                    borderRadius: '999px',
                    border: active ? 'none' : '1px solid #E5E7EB',
                    background: active ? 'linear-gradient(135deg, #6A1B9A 0%, #9333EA 100%)' : '#FFFFFF',
                    color: active ? '#FFFFFF' : '#374151',
                    fontWeight: 600,
                    fontSize: '0.8rem',
                    cursor: 'pointer',
                  }}
                >
                  {cat.name}
                </button>
              );
            })}
          </div>
        </div>

        {/* 4. Featured Latest Post */}
        {!loading && featuredPost && (
          <Link
            to={`/posts/${featuredPost.slug}`}
            onClick={handleCardClick}
            className="fem-post-card"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))',
              marginBottom: '2.25rem',
              borderRadius: '20px',
            }}
          >
            <div className="fem-post-card-img-wrap" style={{ aspectRatio: '16 / 10', minHeight: '280px' }}>
              {featuredPost.featured_image_url ? (
                <img
                  src={resolveAdminAssetUrl(featuredPost.featured_webp_url || featuredPost.featured_image_url)}
                  alt={featuredPost.featured_image_alt || featuredPost.title}
                  className="fem-post-card-img"
                />
              ) : (
                <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#6A1B9A', fontWeight: 800, fontSize: '1.4rem' }}>FEMPRENEUR</div>
              )}
            </div>
            <div style={{ padding: '2rem 2.25rem', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: '0.8rem' }}>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                <span style={{ padding: '4px 12px', borderRadius: '999px', background: '#F3E8FF', color: '#6A1B9A', fontSize: '0.76rem', fontWeight: 700 }}>
                  {featuredPost.primary_category_name || 'Featured'}
                </span>
                {featuredPost.locked && (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '4px 10px', borderRadius: '999px', background: '#FEF3C7', color: '#92400E', fontSize: '0.74rem', fontWeight: 700 }}>
                    <Lock size={12} /> Members Only
                  </span>
                )}
              </div>
              <h2 style={{ margin: 0, fontSize: 'clamp(1.45rem, 2.5vw, 1.95rem)', fontWeight: 800, color: '#111827', lineHeight: 1.25 }}>
                {featuredPost.title}
              </h2>
              {featuredPost.excerpt && <p style={{ margin: 0, color: '#4B5563', lineHeight: 1.65 }}>{featuredPost.excerpt}</p>}
              <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', fontSize: '0.82rem', color: '#6B7280' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}><User size={14} /> {featuredPost.author_name}</span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}><Calendar size={14} /> {new Date(featuredPost.published_at || featuredPost.created_at).toLocaleDateString()}</span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}><Clock size={14} /> {featuredPost.reading_time} min read</span>
              </div>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: '#6A1B9A', fontWeight: 700, marginTop: '6px' }}>
                Read Article <ArrowRight size={16} />
              </span>
            </div>
          </Link>
        )}

        {/* 5. Skeleton Loading / Error / Empty / 3-Column Grid */}
        {loading ? (
          <div className="fem-posts-grid">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} style={{ background: '#FFFFFF', borderRadius: '16px', border: '1px solid #E5E7EB', overflow: 'hidden', height: '360px' }}>
                <div style={{ aspectRatio: '16 / 9', background: '#F3F4F6' }} />
                <div style={{ padding: '1.25rem', display: 'grid', gap: '10px' }}>
                  <div style={{ height: '14px', width: '40%', background: '#F3F4F6', borderRadius: '6px' }} />
                  <div style={{ height: '20px', width: '90%', background: '#E5E7EB', borderRadius: '6px' }} />
                  <div style={{ height: '14px', width: '75%', background: '#F3F4F6', borderRadius: '6px' }} />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div style={{ padding: '3.5rem 1.5rem', textAlign: 'center', background: '#FFFFFF', borderRadius: '16px', border: '1px solid #FECACA' }}>
            <h3 style={{ margin: '0 0 8px', color: '#991B1B' }}>Unable to Load Posts</h3>
            <p style={{ margin: '0 0 1rem', color: '#6B7280' }}>{error}</p>
            <button type="button" onClick={() => loadPosts(1, false)} className="btn btn-primary" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <RefreshCw size={15} /> Retry
            </button>
          </div>
        ) : gridPosts.length === 0 && !featuredPost ? (
          <div style={{ padding: '4rem 1.5rem', textAlign: 'center', background: '#FFFFFF', borderRadius: '16px', border: '1px solid #E5E7EB' }}>
            <h3 style={{ margin: '0 0 8px', color: '#111827' }}>
              {hasActiveFilter ? 'No Matching Articles Found' : 'No Published Posts Yet'}
            </h3>
            <p style={{ margin: '0 0 1.25rem', color: '#6B7280' }}>
              {hasActiveFilter ? 'Try a different keyword or clear your active filters.' : 'New stories from our women entrepreneur community will appear here soon.'}
            </p>
            {hasActiveFilter && (
              <button type="button" onClick={clearFilters} className="btn btn-primary">
                Clear Filters
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="fem-posts-grid">
              {gridPosts.map((post) => (
                <Link key={post.id} to={`/posts/${post.slug}`} onClick={handleCardClick} className="fem-post-card">
                  <div className="fem-post-card-img-wrap">
                    {post.featured_image_url ? (
                      <img
                        src={resolveAdminAssetUrl(post.featured_thumbnail_url || post.featured_image_url)}
                        alt={post.featured_image_alt || post.title}
                        loading="lazy"
                        className="fem-post-card-img"
                      />
                    ) : (
                      <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#6A1B9A', fontWeight: 800 }}>FEMPRENEUR</div>
                    )}
                    {(post.format === 'video' || post.format === 'audio') && (
                      <span style={{ position: 'absolute', bottom: '10px', right: '10px', width: '36px', height: '36px', borderRadius: '50%', background: 'rgba(106, 27, 154, 0.9)', color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        {post.format === 'video' ? <Play size={16} fill="#FFFFFF" /> : <Volume2 size={16} />}
                      </span>
                    )}
                  </div>

                  <div style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.6rem', flex: 1 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                      <span style={{ padding: '3px 10px', borderRadius: '999px', background: '#F3E8FF', color: '#6A1B9A', fontSize: '0.73rem', fontWeight: 700 }}>
                        {post.primary_category_name || 'Editorial'}
                      </span>
                      {post.locked && <Lock size={14} color="#92400E" />}
                    </div>
                    <div style={{ fontSize: '0.76rem', color: '#6B7280' }}>
                      {new Date(post.published_at || post.created_at).toLocaleDateString()} • {post.reading_time} min read
                    </div>
                    <h3 className="fem-clamp-2" style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700, color: '#111827', lineHeight: 1.35 }}>
                      {post.title}
                    </h3>
                    {post.excerpt && (
                      <p className="fem-clamp-2" style={{ margin: 0, fontSize: '0.88rem', color: '#4B5563', lineHeight: 1.55, flex: 1 }}>
                        {post.excerpt}
                      </p>
                    )}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid #F3F4F6', paddingTop: '10px', marginTop: 'auto', fontSize: '0.8rem' }}>
                      <span style={{ color: '#4B5563', fontWeight: 600 }}>{post.author_name}</span>
                      <span style={{ color: '#6A1B9A', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        Read Article <ArrowRight size={13} />
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>

            {/* 6. Load More Button (9 posts per batch) */}
            {hasMore && (
              <div style={{ textAlign: 'center', marginTop: '2.5rem' }}>
                <button
                  type="button"
                  disabled={loadingMore}
                  onClick={() => {
                    const nextPage = page + 1;
                    setPage(nextPage);
                    loadPosts(nextPage, true);
                  }}
                  style={{
                    padding: '12px 28px',
                    borderRadius: '999px',
                    border: 'none',
                    background: 'linear-gradient(135deg, #6A1B9A 0%, #9333EA 100%)',
                    color: '#FFFFFF',
                    fontWeight: 700,
                    fontSize: '0.92rem',
                    cursor: 'pointer',
                    boxShadow: '0 8px 20px rgba(106, 27, 154, 0.25)',
                  }}
                >
                  {loadingMore ? 'Loading...' : 'Load More Articles'}
                </button>
              </div>
            )}
          </>
        )}

        {/* 7. Existing Fempreneur CTA Section */}
        <section
          style={{
            marginTop: '4rem',
            padding: '3rem 2rem',
            borderRadius: '20px',
            background: 'linear-gradient(135deg, #2D0438 0%, #6A1B9A 100%)',
            color: '#FFFFFF',
            textAlign: 'center',
          }}
        >
          <h2 style={{ margin: '0 0 0.75rem', fontSize: 'clamp(1.5rem, 3vw, 2.1rem)', fontWeight: 800, color: '#FFFFFF' }}>
            Have a Founder Story Worth Sharing?
          </h2>
          <p style={{ maxWidth: '580px', margin: '0 auto 1.5rem', color: 'rgba(255,255,255,0.86)' }}>
            Join Fempreneur Club or nominate an inspiring woman entrepreneur to be featured across our community.
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: '1rem', flexWrap: 'wrap' }}>
            <CTAButton to="/nominate" variant="primary" size="md">Nominate Now</CTAButton>
            <CTAButton to="/membership" variant="secondary" size="md">Join Community</CTAButton>
          </div>
        </section>
      </div>
    </div>
  );
}
