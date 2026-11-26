import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api';

export default function CreateCommunity() {
  const [form, setForm] = useState({
    name: '',
    title: '',
    description: '',
    rules: ''
  });
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage('');
    setLoading(true);
    try {
      const response = await api.post('/communities', form);
      setMessage('Сообщество создано!');
      setTimeout(() => navigate(`/communities/${response.data.id}`), 1000);
    } catch (err) {
      setMessage('Ошибка: ' + (err.response?.data?.message || err.message));
    } finally {
      setLoading(false);
    }
  };

  if (!localStorage.getItem('token')) {
    navigate('/login');
    return null;
  }

  return (
    <div className="max-w-2xl mx-auto py-12 px-4">
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8">
        <div className="flex items-center gap-3 mb-6">
          <span className="text-2xl">🔹</span>
          <h2 className="text-2xl font-bold">Создать сообщество</h2>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Имя (URL)
            </label>
            <input
              name="name"
              value={form.name}
              onChange={handleChange}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-orange-500"
              placeholder="it"
            />
            <p className="text-xs text-gray-500 mt-1">
              Используйте только латинские буквы, цифры и подчёркивание
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Название
            </label>
            <input
              name="title"
              value={form.title}
              onChange={handleChange}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-orange-500"
              placeholder="IT и технологии"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Описание
            </label>
            <textarea
              name="description"
              value={form.description}
              onChange={handleChange}
              rows={3}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-orange-500"
              placeholder="Расскажите о вашем сообществе..."
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Правила
            </label>
            <textarea
              name="rules"
              value={form.rules}
              onChange={handleChange}
              rows={4}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-orange-500"
              placeholder="1. Не спамьте.\n2. Будьте вежливы."
            />
          </div>

          {message && (
            <div
              className={`p-3 rounded-md text-sm ${
                message.includes('создан')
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
            {loading ? 'Создание...' : 'Создать сообщество'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-gray-600">
          Уже есть сообщество?{' '}
          <Link to="/communities" className="text-orange-600 hover:underline font-medium">
            К списку
          </Link>
        </p>
      </div>
    </div>
  );
}
