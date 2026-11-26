import { useEffect, useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { api } from '../api';

export default function Community() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [community, setCommunity] = useState(null);
  const [posts, setPosts] = useState([]);
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [userVotes, setUserVotes] = useState({}); // postId -> 1, -1 или 0

  useEffect(() => {
    Promise.all([
      api.get(`/communities/${id}`),
      api.get(`/communities/${id}/posts`)
    ])
      .then(([commRes, postsRes]) => {
        setCommunity(commRes.data);
        setPosts(postsRes.data);
        setIsSubscribed(
          !!commRes.data.subscribers?.some(
            (s) => s.id === parseInt(localStorage.getItem('userId') || '0')
          )
        );
        return fetchUserVotes(postsRes.data.map((p) => p.id));
      })
      .then((votes) => {
        setUserVotes(votes);
        setLoading(false);
      })
      .catch((err) => {
        console.error(err);
        setLoading(false);
      });
  }, [id]);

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
    return votes;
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

  const handleSubscribe = async () => {
    try {
      const response = await api.post(`/communities/${id}/subscribe`);
      setIsSubscribed(response.data.subscribed);
    } catch (err) {
      console.error(err);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange-600"></div>
        <p className="mt-4 text-gray-600">Загрузка сообщества...</p>
      </div>
    );
  }

  if (!community) {
    return (
      <div className="text-center py-20">
        <p className="text-red-600">Сообщество не найдено</p>
        <Link to="/communities" className="text-orange-600 hover:underline">
          К списку сообществ
        </Link>
      </div>
    );
  }

  const isOwner = community.ownerId === parseInt(localStorage.getItem('userId') || '0');
  const isLoggedIn = !!localStorage.getItem('token');

  return (
    <div>
      <div className="flex items-center gap-4 mb-6">
        <Link to="/communities" className="text-sm text-gray-600 hover:text-gray-900">
          ← Назад к сообществам
        </Link>
        <h1 className="text-2xl font-bold">{community.title}</h1>
        <div className="ml-auto flex items-center gap-3">
          {isLoggedIn ? (
            <button
              onClick={handleSubscribe}
              className={`px-4 py-2 text-sm rounded transition ${
                isSubscribed
                  ? 'bg-gray-100 text-gray-800 hover:bg-gray-200'
                  : 'bg-orange-600 text-white hover:bg-orange-700'
              }`}
            >
              {isSubscribed ? 'Отписаться' : 'Подписаться'}
            </button>
          ) : (
            <Link
              to="/login"
              className="px-4 py-2 text-sm bg-orange-600 text-white rounded hover:bg-orange-700 transition"
            >
              Войти для подписки
            </Link>
          )}
          {isOwner && (
            <Link
              to={`/communities/${id}/edit`}
              className="px-4 py-2 text-sm bg-gray-100 text-gray-800 rounded hover:bg-gray-200 transition"
            >
              Редактировать
            </Link>
          )}
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6">
        <p className="text-gray-700 mb-4">{community.description || 'Описание не указано'}</p>
        {community.rules && (
          <div className="bg-orange-50 border border-orange-200 rounded-lg p-4 mb-4">
            <h4 className="text-sm font-bold text-orange-800 mb-2">Правила сообщества</h4>
            <p className="text-sm text-orange-700">{community.rules}</p>
          </div>
        )}
        <div className="flex items-center gap-3 text-xs text-gray-500">
          <span>Создатель: {community.owner?.username}</span>
          <span>•</span>
          <span>{community.subscribers?.length ?? 0} подписчиков</span>
          <span>•</span>
          <span>{new Date(community.createdAt).toLocaleDateString('ru-RU', {
            day: 'numeric',
            month: 'short',
            year: 'numeric'
          })}</span>
        </div>
      </div>

      <div className="flex items-center gap-4 mb-4">
        <h2 className="text-xl font-bold">Публикации ({posts.length})</h2>
        <Link
          to="/posts/create"
          className="ml-auto px-4 py-2 text-sm bg-orange-600 text-white rounded hover:bg-orange-700 transition"
        >
          Новая публикация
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
                <Link
                  to={`/posts/${post.id}`}
                  className="text-lg font-bold text-gray-900 hover:text-orange-600 hover:underline block mb-2"
                >
                  {post.title}
                </Link>
                <div className="flex items-center gap-3 text-xs text-gray-500 mb-3">
                  <span>{post.author?.username}</span>
                  <span>•</span>
                  <span>{new Date(post.createdAt).toLocaleDateString('ru-RU', {
                    day: 'numeric',
                    month: 'short'
                  })}</span>
                </div>
                {post.content && (
                  <p className="text-gray-700 mb-3">{post.content}</p>
                )}
                <div className="flex items-center gap-4 text-xs text-gray-500 pt-3 border-t border-gray-100">
                  <span>{post.score}</span>
                  <span>•</span>
                  <span>{post.comments?.length ?? 0} комментариев</span>
                </div>
              </div>
            </div>
          </div>
        ))}

        {posts.length === 0 && (
          <div className="text-center py-12 text-gray-500">
            Пока нет публикаций в этом сообществе.
          </div>
        )}
      </div>
    </div>
  );
}
