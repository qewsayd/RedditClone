import { Routes, Route, Link, useNavigate } from 'react-router-dom';
import Layout from './components/Layout';
import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';
import Communities from './pages/Communities';
import Community from './pages/Community';
import CreateCommunity from './pages/CreateCommunity';
import PostDetail from './pages/PostDetail';
import CreatePost from './pages/CreatePost';
import EditPost from './pages/EditPost';

export default function App() {
  const navigate = useNavigate();
  const isLoggedIn = !!localStorage.getItem('token');
  const username = localStorage.getItem('username') || '';

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('username');
    localStorage.removeItem('userId');
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">
      <Layout>
        <nav className="bg-white border-b border-gray-200 px-6 py-4">
          <div className="max-w-6xl mx-auto flex items-center justify-between">
            <Link to="/" className="flex items-center gap-2 font-bold text-xl text-orange-600">
              <span>🔹</span> RedditClone
            </Link>
            <div className="flex items-center gap-3">
              <Link
                to="/communities"
                className="px-4 py-2 text-sm bg-gray-100 text-gray-800 rounded hover:bg-gray-200 transition"
              >
                Сообщества
              </Link>
              {isLoggedIn ? (
                <>
                  <span className="text-sm text-gray-600">Привет, {username}</span>
                  <button
                    onClick={handleLogout}
                    className="px-4 py-2 text-sm bg-gray-100 text-gray-800 rounded hover:bg-gray-200 transition"
                  >
                    Выход
                  </button>
                </>
              ) : (
                <>
                  <Link to="/login" className="text-sm text-gray-600 hover:text-gray-900">Войти</Link>
                  <Link
                    to="/register"
                    className="px-4 py-2 text-sm bg-orange-600 text-white rounded hover:bg-orange-700 transition"
                  >
                    Регистрация
                  </Link>
                </>
              )}
            </div>
          </div>
        </nav>

        <main className="max-w-6xl mx-auto p-6">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/communities" element={<Communities />} />
            <Route path="/communities/create" element={<CreateCommunity />} />
            <Route path="/communities/:id" element={<Community />} />
            <Route path="/posts/:id" element={<PostDetail />} />
            <Route path="/posts/create" element={<CreatePost />} />
            <Route path="/posts/:id/edit" element={<EditPost />} />
          </Routes>
        </main>

        <footer className="border-t border-gray-200 bg-white px-6 py-4 mt-auto">
          <div className="max-w-6xl mx-auto text-sm text-gray-500">
            Клон Reddit · ASP.NET 8 + React
          </div>
        </footer>
      </Layout>
    </div>
  );
}
