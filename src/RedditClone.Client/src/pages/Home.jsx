import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';

export default function Home() {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [userVotes, setUserVotes] = useState({}); // postId -> 1, -1 или 0
  const [sort, setSort] = useState('new'); // 'new' или 'popular'
  const [feed, setFeed] = useState('all'); // 'all' или 'subscribed'

  useEffect(() => {
    loadPosts();
  }, [sort, feed]);

  const loadPosts = async () => {
    try {
      const response = await api.get('/posts', {
        params: { sort, feed }
      });
      setPosts(response.data);
      await fetchUserVotes(response.data.map((p) => p.id));
      setLoading(false);
    } catch (err) {
      setError('Не удалось загрузить публикации. Убедитесь, что бэкенд запущен.');
      setLoading(false);
      console.error(err);
    }
  };

  const fetchUserVotes = async (postIds) => {
    const token = localStorage.getItem('token');
    if (!token) return {};
    const votes = {};
    await Promise.all(
      postIds.map(async (pid) => {
        try {
          const res = await api.get(`/votes/post/${pid}/user`);
          votes[pid] = res.data.userVote;
        } catch (e) {
          votes[pid] = 0;
        }
      })
    );
    setUserVotes(votes);
  };

  const handleVote = async (postId, value) => {
    const token = localStorage.getItem('token');
    if (!token) return;

    try {
      const response = await api.post(`/votes/post/${postId}`, { value });
      setPosts((prev) =>
        prev.map((p) =>
          p.id === postId ? { ...p, score: response.data.score } : p
        )
      );
      setUserVotes((prev) => ({ ...prev, [postId]: response.data.userVote }));
    } catch (err) {
      console.error(err);
    }
  };

  const isLoggedIn = !!localStorage.getItem('token');

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange-600"></div>
        <p className="mt-4 text-gray-600">Загрузка ленты...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-20">
        <p className="text-red-600 font-medium">{error}</p>
        <button
          onClick={() => window.location.reload()}
          className="mt-4 px-4 py-2 text-sm bg-orange-600 text-white rounded hover:bg-orange-700"
        >
          Попробовать ещё раз
        </button>
      </div>
    );
  }

  return (
    <div>
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-4">
          <h1 className="text-2xl font-bold">Лента публикаций</h1>
          <div className="flex items-center gap-2 border border-gray-300 rounded-lg p-1">
            <button
              onClick={() => setSort('new')}
              className={`px-3 py-1 text-sm rounded-md transition ${
                sort === 'new'
                  ? 'bg-orange-600 text-white'
                  : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              Новые
            </button>
            <button
              onClick={() => setSort('popular')}
              className={`px-3 py-1 text-sm rounded-md transition ${
                sort === 'popular'
                  ? 'bg-orange-600 text-white'
                  : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              Популярные
            </button>
          </div>
          {isLoggedIn && (
            <button
              onClick={() => setFeed(feed === 'all' ? 'subscribed' : 'all')}
              className={`px-4 py-2 text-sm rounded-md transition ${
                feed === 'subscribed'
                  ? 'bg-orange-600 text-white'
                  : 'bg-gray-100 text-gray-800 hover:bg-gray-200'
              }`}
            >
              {feed === 'subscribed' ? 'Лента подписок' : 'Все публикации'}
            </button>
          )}
        </div>
        <Link
          to="/"
          className="px-4 py-2 text-sm bg-gray-200 text-gray-800 rounded hover:bg-gray-300 transition"
        >
          Обновить
        </Link>
      </div>

      <div className="grid gap-4">
        {posts.map((post) => (
          <div
            key={post.id}
            className="bg-white rounded-xl shadow-sm border border-gray-200 p-5 hover:shadow-md transition"
          >
            <div className="flex gap-4">
              {/* Голосование */}
              <div className="flex flex-col items-center gap-1">
                <button
                  onClick={() => isLoggedIn && handleVote(post.id, 1)}
                  disabled={!isLoggedIn || userVotes[post.id] === 1}
                  className={`w-8 h-8 rounded flex items-center justify-center transition ${
                    userVotes[post.id] === 1
                      ? 'bg-orange-600 text-white'
                      : 'bg-gray-100 text-gray-500 hover:bg-orange-200 disabled:opacity-50'
                  }`}
                >
                  ▲
                </button>
                <div className="text-lg font-bold text-gray-800">{post.score}</div>
                <button
                  onClick={() => isLoggedIn && handleVote(post.id, -1)}
                  disabled={!isLoggedIn || userVotes[post.id] === -1}
                  className={`w-8 h-8 rounded flex items-center justify-center transition ${
                    userVotes[post.id] === -1
                      ? 'bg-orange-600 text-white'
                      : 'bg-gray-100 text-gray-500 hover:bg-orange-200 disabled:opacity-50'
                  }`}
                >
                  ▼
                </button>
              </div>

              <div className="flex-1">
                <div className="flex justify-between items-start gap-3 mb-2">
                  <div className="flex-1">
                    <Link
                      to={`/posts/${post.id}`}
                      className="text-lg font-bold text-gray-900 hover:text-orange-600 hover:underline"
                    >
                      {post.title}
                    </Link>
                    <div className="flex items-center gap-3 text-xs text-gray-500 mt-1">
                      <span>{post.community?.title || 'Сообщество'}</span>
                      <span>•</span>
                      <span>{post.author?.username || 'Аноним'}</span>
                    </div>
                  </div>
                </div>

                {post.content && (
                  <div className="text-gray-700 mb-3 leading-relaxed">{post.content}</div>
                )}

                {post.imageUrl && (
                  <img
                    src={post.imageUrl}
                    alt="Пост"
                    className="w-full h-48 object-cover rounded-lg mb-3 bg-gray-100"
                  />
                )}

                {post.linkUrl && (
                  <a
                    href={post.linkUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm text-orange-600 hover:underline block mb-3"
                  >
                    🔗 {post.linkUrl}
                  </a>
                )}

                <div className="flex items-center gap-4 text-xs text-gray-500 pt-3 border-t border-gray-100">
                  <span>
                    {new Date(post.createdAt).toLocaleDateString('ru-RU', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric'
                    })}
                  </span>
                  <span>•</span>
                  <span>{post.comments?.length ?? 0} комментариев</span>
                </div>
              </div>
            </div>
          </div>
        ))}

        {posts.length === 0 && (
          <div className="text-center py-20 text-gray-500">
            {feed === 'subscribed'
              ? 'Вы еще не подписаны ни на одно сообщество.'
              : 'Пока здесь пусто. Будьте первой публикацией!'}
          </div>
        )}
      </div>
    </div>
  );
}
