import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';

export default function Communities() {
  const [communities, setCommunities] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/communities')
      .then((response) => {
        setCommunities(response.data);
        setLoading(false);
      })
      .catch((err) => {
        console.error(err);
        setLoading(false);
      });
  }, []);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange-600"></div>
        <p className="mt-4 text-gray-600">Загрузка сообществ...</p>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center gap-4 mb-6">
        <h1 className="text-2xl font-bold">Сообщества</h1>
        <Link
          to="/communities/create"
          className="px-4 py-2 text-sm bg-orange-600 text-white rounded hover:bg-orange-700 transition"
        >
          Создать сообщество
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {communities.map((community) => (
          <div
            key={community.id}
            className="bg-white rounded-xl shadow-sm border border-gray-200 p-5 hover:shadow-md transition"
          >
            <Link
              to={`/communities/${community.id}`}
              className="block"
            >
              <div className="flex items-center gap-3 mb-3">
                <span className="text-2xl">🔹</span>
                <h3 className="text-lg font-bold text-gray-900 hover:text-orange-600">
                  {community.title}
                </h3>
              </div>
              {community.description && (
                <p className="text-gray-600 text-sm mb-4 line-clamp-2">
                  {community.description}
                </p>
              )}
              <div className="flex items-center gap-2 text-xs text-gray-500">
                <span>owner: {community.owner?.username}</span>
                <span>•</span>
                <span>{community.subscribers?.length ?? 0} подписчиков</span>
              </div>
            </Link>
          </div>
        ))}

        {communities.length === 0 && (
          <div className="col-span-full text-center py-20 text-gray-500">
            Сообществ пока нет. Создайте первое!
          </div>
        )}
      </div>
    </div>
  );
}
