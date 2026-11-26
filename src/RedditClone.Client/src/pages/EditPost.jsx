import { useEffect, useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { api } from '../api';

export default function EditPost() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    title: '',
    content: '',
    imageUrl: '',
    linkUrl: ''
  });
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [post, setPost] = useState(null);

  if (!localStorage.getItem('token')) {
    navigate('/login');
    return null;
  }

  useEffect(() => {
    api
      .get(`/posts/${id}`)
      .then((response) => {
        const p = response.data;
        if (p.authorId !== parseInt(localStorage.getItem('userId') || '0')) {
          navigate('/');
          return;
        }
        setPost(p);
        setForm({
          title: p.title,
          content: p.content || '',
          imageUrl: p.imageUrl || '',
          linkUrl: p.linkUrl || ''
        });
      })
      .catch(() => {
        navigate('/');
      });
  }, [id]);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage('');
    setLoading(true);
    try {
      await api.put(`/posts/${id}`, {
        title: form.title,
        content: form.content || null,
        imageUrl: form.imageUrl || null,
        linkUrl: form.linkUrl || null,
        communityId: post?.communityId ?? 0
      });
      setMessage('Публикация обновлена!');
      setTimeout(() => navigate(`/posts/${id}`), 1000);
    } catch (err) {
      setMessage('Ошибка: ' + (err.response?.data?.message || err.message));
    } finally {
      setLoading(false);
    }
  };

  if (!post) {
    return (
      <div className="flex flex-col items-center justify-center py-20">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange-600"></div>
        <p className="mt-4 text-gray-600">Загрузка...</p>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto py-12 px-4">
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8">
        <div className="flex items-center gap-3 mb-6">
          <span className="text-2xl">✏️</span>
          <h2 className="text-2xl font-bold">Редактировать публикацию</h2>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Заголовок
            </label>
            <input
              name="title"
              value={form.title}
              onChange={handleChange}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-orange-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Текст
            </label>
            <textarea
              name="content"
              value={form.content}
              onChange={handleChange}
              rows={5}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-orange-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Ссылка на изображение
            </label>
            <input
              name="imageUrl"
              value={form.imageUrl}
              onChange={handleChange}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-orange-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Внешняя ссылка
            </label>
            <input
              name="linkUrl"
              value={form.linkUrl}
              onChange={handleChange}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-orange-500"
            />
          </div>

          {message && (
            <div
              className={`p-3 rounded-md text-sm ${
                message.includes('обновлен')
                  ? 'bg-green-50 text-green-800 border border-green-200'
                  : 'bg-red-50 text-red-800 border border-red-200'
              }`}
            >
              {message}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full px-4 py-2 bg-orange-600 text-white rounded-md hover:bg-orange-700 transition font-medium disabled:opacity-50"
          >
            {loading ? 'Сохранение...' : 'Сохранить'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-gray-600">
          Отмена?{' '}
          <Link to={`/posts/${id}`} className="text-orange-600 hover:underline font-medium">
            К публикации
          </Link>
        </p>
      </div>
    </div>
  );
}
